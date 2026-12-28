import { unzipSync } from 'fflate';
import { Decompress } from 'fzstd';
import {
  ANKI_DEFAULT_DECK,
  ANKI_MAX_CARDS,
  ANKI_MAX_NOTES,
  buildNormalContent,
  cleanAnkiHtml,
  finalizeResult,
  getClozeNumbers,
  hasClozeMarkup,
  humanizeDeckName,
  isClozeNoteTypeName,
  isImageOcclusionName,
  makeAnkiCardId,
  normalizeTags,
  renderCloze,
  type AnkiCardDraft,
  type AnkiParseResult,
  type AnkiSkipReason,
  type ResultInput,
} from './ankiCore.ts';

/* -------------------------------------------------------------------------- */
/* Minimal sql.js surface (avoids coupling the parser to WASM loading)        */
/* -------------------------------------------------------------------------- */

export interface SqlJsStatementLike {
  bind(params?: unknown[]): unknown;
  step(): boolean;
  getAsObject(): Record<string, unknown>;
  free(): unknown;
}

export interface SqlJsDatabaseLike {
  prepare(sql: string): SqlJsStatementLike;
  close(): unknown;
}

export interface SqlJsModuleLike {
  Database: new (data?: Uint8Array) => SqlJsDatabaseLike;
}

export type SqlJsProvider = () => Promise<SqlJsModuleLike>;

/* -------------------------------------------------------------------------- */
/* Limits                                                                     */
/* -------------------------------------------------------------------------- */

const MAX_COLLECTION_BYTES = 256 * 1024 * 1024;

const COLLECTION_ENTRIES = new Set([
  'meta',
  'collection.anki21b',
  'collection.anki21',
  'collection.anki2',
]);

function fail(message: string): never {
  const error = new Error(message);
  error.name = 'AnkiImportError';
  throw error;
}

/* -------------------------------------------------------------------------- */
/* Protobuf helpers (length-delimited strings / varints only)                 */
/* -------------------------------------------------------------------------- */

interface ProtoField {
  field: number;
  wire: number;
  varint?: number;
  bytes?: Uint8Array;
}

function readVarint(bytes: Uint8Array, start: number): { value: number; next: number } | null {
  let value = 0;
  let shift = 0;
  let pos = start;
  while (pos < bytes.length && shift <= 49) {
    const byte = bytes[pos];
    pos += 1;
    value += (byte & 0x7f) * 2 ** shift;
    if ((byte & 0x80) === 0) return { value, next: pos };
    shift += 7;
  }
  return null;
}

function readProtoFields(bytes: Uint8Array): ProtoField[] {
  const fields: ProtoField[] = [];
  let pos = 0;
  while (pos < bytes.length) {
    const tag = readVarint(bytes, pos);
    if (!tag) break;
    pos = tag.next;
    const fieldNumber = Math.floor(tag.value / 8);
    const wire = tag.value & 7;
    if (fieldNumber <= 0) break;
    if (wire === 0) {
      const value = readVarint(bytes, pos);
      if (!value) break;
      fields.push({ field: fieldNumber, wire, varint: value.value });
      pos = value.next;
    } else if (wire === 1) {
      if (pos + 8 > bytes.length) break;
      fields.push({ field: fieldNumber, wire });
      pos += 8;
    } else if (wire === 2) {
      const length = readVarint(bytes, pos);
      if (!length) break;
      pos = length.next;
      const end = pos + length.value;
      if (end > bytes.length) break;
      fields.push({ field: fieldNumber, wire, bytes: bytes.subarray(pos, end) });
      pos = end;
    } else if (wire === 5) {
      if (pos + 4 > bytes.length) break;
      fields.push({ field: fieldNumber, wire });
      pos += 4;
    } else {
      break;
    }
  }
  return fields;
}

const utf8 = new TextDecoder('utf-8');

function protoString(fields: readonly ProtoField[], fieldNumber: number): string {
  const entry = fields.find((item) => item.field === fieldNumber && item.wire === 2);
  return entry?.bytes ? utf8.decode(entry.bytes) : '';
}

function protoVarint(fields: readonly ProtoField[], fieldNumber: number): number | null {
  const entry = fields.find((item) => item.field === fieldNumber && item.wire === 0);
  return entry?.varint ?? null;
}

/* -------------------------------------------------------------------------- */
/* sql.js helpers                                                             */
/* -------------------------------------------------------------------------- */

function asString(value: unknown): string {
  if (typeof value === 'string') return value;
  if (value === null || value === undefined) return '';
  if (value instanceof Uint8Array) return utf8.decode(value);
  return String(value);
}

function asNumber(value: unknown): number {
  if (typeof value === 'number') return value;
  if (typeof value === 'string') return Number(value);
  if (typeof value === 'bigint') return Number(value);
  return 0;
}

function asBytes(value: unknown): Uint8Array {
  if (value instanceof Uint8Array) return value;
  if (value instanceof ArrayBuffer) return new Uint8Array(value);
  if (ArrayBuffer.isView(value)) {
    return new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
  }
  if (Array.isArray(value) && value.every((item) => typeof item === 'number')) {
    return Uint8Array.from(value as number[]);
  }
  return new Uint8Array(0);
}

function queryAll(
  db: SqlJsDatabaseLike,
  sql: string,
  params: unknown[] = []
): Record<string, unknown>[] {
  const stmt = db.prepare(sql);
  try {
    if (params.length) stmt.bind(params);
    const rows: Record<string, unknown>[] = [];
    while (stmt.step()) rows.push(stmt.getAsObject());
    return rows;
  } finally {
    stmt.free();
  }
}

/* -------------------------------------------------------------------------- */
/* Collection model                                                           */
/* -------------------------------------------------------------------------- */

interface ParsedTemplate {
  ord: number;
  qfmt: string;
  afmt: string;
}

interface ParsedNotetype {
  name: string;
  cloze: boolean;
  imageOcclusion: boolean;
  fieldNames: string[];
  templates: ParsedTemplate[];
}

interface ParsedNote {
  guid: string;
  mid: number;
  tags: string[];
  fields: string[];
}

function looksLikeImageOcclusion(name: string, fieldNames: readonly string[]): boolean {
  if (isImageOcclusionName(name)) return true;
  const normalized = fieldNames.map((field) => field.trim().toLowerCase());
  const hasOcclusions = normalized.some(
    (field) => field.includes('occlusion') || field.includes('oclu') || field.includes('oclus')
  );
  const hasImage = normalized.some((field) => field === 'image' || field === 'imagem');
  return hasOcclusions && hasImage;
}

function modernNotetypes(db: SqlJsDatabaseLike): Map<number, ParsedNotetype> {
  const notetypeRows = queryAll(db, 'SELECT id, name, config FROM notetypes');
  const fieldRows = queryAll(db, 'SELECT ntid, ord, name FROM fields ORDER BY ntid, ord');
  const templateRows = queryAll(
    db,
    'SELECT ntid, ord, name, config FROM templates ORDER BY ntid, ord'
  );

  const fieldsByNt = new Map<number, string[]>();
  for (const row of fieldRows) {
    const ntid = asNumber(row.ntid);
    const list = fieldsByNt.get(ntid) ?? [];
    list.push(asString(row.name));
    fieldsByNt.set(ntid, list);
  }
  const templatesByNt = new Map<number, ParsedTemplate[]>();
  for (const row of templateRows) {
    const ntid = asNumber(row.ntid);
    const config = readProtoFields(asBytes(row.config));
    const list = templatesByNt.get(ntid) ?? [];
    list.push({
      ord: asNumber(row.ord),
      qfmt: protoString(config, 1),
      afmt: protoString(config, 2),
    });
    templatesByNt.set(ntid, list);
  }

  const result = new Map<number, ParsedNotetype>();
  for (const row of notetypeRows) {
    const id = asNumber(row.id);
    const name = asString(row.name) || 'Anki';
    const fieldNames = fieldsByNt.get(id) ?? [];
    const rawConfig = asBytes(row.config);
    const config = readProtoFields(rawConfig);
    const kind = protoVarint(config, 1) ?? 0;
    const stockKind = protoVarint(config, 9);
    const templates = templatesByNt.get(id) ?? [];
    const imageOcclusion = stockKind === 6 || looksLikeImageOcclusion(name, fieldNames);
    const cloze =
      !imageOcclusion &&
      (kind === 1 || (rawConfig.length === 0 && isClozeNoteTypeName(name)));
    result.set(id, {
      name,
      cloze,
      imageOcclusion,
      fieldNames,
      templates,
    });
  }
  return result;
}

interface LegacyModel {
  id?: unknown;
  name?: unknown;
  type?: unknown;
  flds?: { name?: unknown; ord?: unknown }[];
  tmpls?: { ord?: unknown; qfmt?: unknown; afmt?: unknown }[];
  originalStockKind?: unknown;
}

function legacyNotetypes(rawModels: string): Map<number, ParsedNotetype> {
  let models: Record<string, LegacyModel>;
  try {
    const parsed: unknown = JSON.parse(rawModels);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      fail('O banco de dados do pacote Anki está em um formato não suportado.');
    }
    models = parsed as Record<string, LegacyModel>;
  } catch (error) {
    if (error instanceof Error && error.name === 'AnkiImportError') throw error;
    fail('Não foi possível ler os modelos de notas do pacote Anki.');
  }

  const result = new Map<number, ParsedNotetype>();
  for (const [key, model] of Object.entries(models)) {
    if (!model || typeof model !== 'object') continue;
    const id = asNumber(model.id ?? key);
    const name = typeof model.name === 'string' && model.name.trim() ? model.name : 'Anki';
    const rawFields = Array.isArray(model.flds) ? [...model.flds] : [];
    rawFields.sort((a, b) => asNumber(a?.ord) - asNumber(b?.ord));
    const fieldNames = rawFields.map((field, index) =>
      typeof field?.name === 'string' && field.name.trim() ? field.name : `Campo ${index + 1}`
    );
    const rawTemplates = Array.isArray(model.tmpls) ? [...model.tmpls] : [];
    rawTemplates.sort((a, b) => asNumber(a?.ord) - asNumber(b?.ord));
    const templates: ParsedTemplate[] = rawTemplates.map((template, index) => ({
      ord: Number.isFinite(asNumber(template?.ord)) ? asNumber(template?.ord) : index,
      qfmt: typeof template?.qfmt === 'string' ? template.qfmt : '',
      afmt: typeof template?.afmt === 'string' ? template.afmt : '',
    }));
    const imageOcclusion =
      asNumber(model.originalStockKind) === 6 || looksLikeImageOcclusion(name, fieldNames);
    // Trust the explicit Anki model type when present; only fall back to the
    // name for hand-made fixtures that omit it.
    const hasExplicitType = model.type !== undefined && model.type !== null && model.type !== '';
    const cloze =
      !imageOcclusion &&
      (asNumber(model.type) === 1 || (!hasExplicitType && isClozeNoteTypeName(name)));
    result.set(id, { name, cloze, imageOcclusion, fieldNames, templates });
  }
  return result;
}

type DeckMap = Map<number, string>;

function modernDecks(db: SqlJsDatabaseLike): DeckMap {
  const decks: DeckMap = new Map();
  for (const row of queryAll(db, 'SELECT id, name FROM decks')) {
    decks.set(asNumber(row.id), humanizeDeckName(row.name));
  }
  return decks;
}

function legacyDecks(rawDecks: string): DeckMap {
  const decks: DeckMap = new Map();
  try {
    const parsed: unknown = JSON.parse(rawDecks);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      for (const [key, deck] of Object.entries(parsed as Record<string, { id?: unknown; name?: unknown }>)) {
        if (!deck || typeof deck !== 'object') continue;
        decks.set(asNumber(deck.id ?? key), humanizeDeckName(deck.name));
      }
    }
  } catch {
    // Deck names are cosmetic; fall back to the default label.
  }
  return decks;
}

function loadNotes(db: SqlJsDatabaseLike): Map<number, ParsedNote> {
  const notes = new Map<number, ParsedNote>();
  const rows = queryAll(db, 'SELECT id, guid, mid, tags, flds FROM notes');
  if (rows.length > ANKI_MAX_NOTES) {
    fail(
      `O pacote contém notas demais para importar de uma vez (limite: ${ANKI_MAX_NOTES.toLocaleString('pt-BR')}). Exporte apenas o subbaralho desejado no Anki.`
    );
  }
  for (const row of rows) {
    const id = asNumber(row.id);
    notes.set(id, {
      guid: asString(row.guid),
      mid: asNumber(row.mid),
      tags: normalizeTags(asString(row.tags)),
      fields: asString(row.flds).split('\x1f'),
    });
  }
  return notes;
}

function loadCards(db: SqlJsDatabaseLike): Record<string, unknown>[] {
  const countRows = queryAll(db, 'SELECT COUNT(*) AS total FROM cards');
  const total = asNumber(countRows[0]?.total);
  if (total > ANKI_MAX_CARDS) {
    fail(
      `O pacote tem ${total.toLocaleString('pt-BR')} cards, acima do limite de ${ANKI_MAX_CARDS.toLocaleString('pt-BR')} por importação. No Anki, exporte apenas o subbaralho desejado.`
    );
  }
  try {
    return queryAll(db, 'SELECT nid, did, ord, odid FROM cards ORDER BY id');
  } catch {
    return queryAll(db, 'SELECT nid, did, ord, 0 AS odid FROM cards ORDER BY id');
  }
}

function buildDraft(
  note: ParsedNote,
  notetype: ParsedNotetype,
  deck: string,
  ord: number
): { draft?: AnkiCardDraft; skip?: AnkiSkipReason; media: boolean } {
  const media = note.fields.some((field) => /<img\b|\[sound:/i.test(field));
  if (notetype.imageOcclusion) return { skip: 'image-occlusion', media };

  const fields = note.fields.map(cleanAnkiHtml);
  const first = fields[0] ?? '';
  const usesClozeTemplate = notetype.templates.some((template) =>
    /\{\{cloze:/i.test(`${template.qfmt}${template.afmt}`)
  );
  const cloze =
    notetype.cloze || (hasClozeMarkup(first) && (usesClozeTemplate || notetype.templates.length === 0));

  if (cloze) {
    const numbers = getClozeNumbers(first);
    const active = ord + 1;
    if (!numbers.includes(active)) return { skip: 'no-cloze', media };
    const extra = fields.slice(1).filter(Boolean).join('\n');
    const rendered = renderCloze(first, active);
    if (!rendered.found || !rendered.front || !rendered.back) return { skip: 'no-cloze', media };
    const back = extra ? `${rendered.back}\n\n${extra}` : rendered.back;
    return {
      draft: {
        id: makeAnkiCardId(`apkg:${note.guid}:${ord}`),
        deck,
        noteType: notetype.name,
        front: rendered.front,
        back,
        tags: note.tags,
        cloze: true,
      },
      media,
    };
  }

  const template = notetype.templates.find((item) => item.ord === ord);
  const fieldValues = notetype.fieldNames.length
    ? notetype.fieldNames.map((name, index) => ({ name, value: fields[index] ?? '' }))
    : fields.map((value, index) => ({ name: `Campo ${index + 1}`, value }));
  const content = buildNormalContent(
    fieldValues,
    template?.qfmt ?? '',
    template?.afmt ?? '',
    ord
  );
  if (!content.front || !content.back) return { skip: 'empty', media };
  return {
    draft: {
      id: makeAnkiCardId(`apkg:${note.guid}:${ord}`),
      deck,
      noteType: notetype.name,
      front: content.front,
      back: content.back,
      tags: note.tags,
    },
    media,
  };
}

function collectCollection(
  notes: Map<number, ParsedNote>,
  notetypes: Map<number, ParsedNotetype>,
  decks: DeckMap,
  cardRows: Record<string, unknown>[]
): ResultInput {
  const cards: AnkiCardDraft[] = [];
  const skipped = new Map<AnkiSkipReason, number>();
  const seenNoteIds = new Set<number>();
  const skip = (reason: AnkiSkipReason) => skipped.set(reason, (skipped.get(reason) ?? 0) + 1);
  let mediaMentions = 0;

  for (const row of cardRows) {
    const nid = asNumber(row.nid);
    const note = notes.get(nid);
    if (!note) {
      skip('invalid');
      continue;
    }
    seenNoteIds.add(nid);
    const notetype = notetypes.get(note.mid);
    if (!notetype) {
      skip('invalid');
      continue;
    }
    const did = asNumber(row.did);
    const odid = asNumber(row.odid);
    const deck = decks.get(odid > 0 ? odid : did) ?? ANKI_DEFAULT_DECK;
    const ord = Math.max(0, Math.trunc(asNumber(row.ord)));
    const converted = buildDraft(note, notetype, deck, ord);
    if (converted.media) mediaMentions += 1;
    if (converted.draft) cards.push(converted.draft);
    else skip(converted.skip ?? 'invalid');
  }

  return {
    format: 'apkg',
    cards,
    skipped,
    notesWithoutCards: Math.max(0, notes.size - seenNoteIds.size),
    mediaMentions,
  };
}

/* -------------------------------------------------------------------------- */
/* Package reading                                                            */
/* -------------------------------------------------------------------------- */

function startsWith(bytes: Uint8Array, magic: readonly number[]): boolean {
  if (bytes.length < magic.length) return false;
  for (let i = 0; i < magic.length; i += 1) {
    if (bytes[i] !== magic[i]) return false;
  }
  return true;
}

const SQLITE_MAGIC = [
  0x53, 0x51, 0x4c, 0x69, 0x74, 0x65, 0x20, 0x66, 0x6f, 0x72, 0x6d, 0x61, 0x74, 0x20, 0x33, 0x00,
];

function isZstd(bytes: Uint8Array): boolean {
  return startsWith(bytes, [0x28, 0xb5, 0x2f, 0xfd]);
}

function collectionTooLarge(): never {
  fail(
    'A coleção dentro do pacote Anki é grande demais para ser importada neste navegador. Exporte apenas o subbaralho desejado.'
  );
}

/**
 * Decompress a zstd stream while copying chunks, aborting as soon as the output
 * exceeds `limit`. This protects the tab against a malicious/corrupt archive
 * that declares a huge frame or expands far beyond the 256 MB budget.
 */
export function decompressZstdLimited(raw: Uint8Array, limit: number): Uint8Array {
  const chunks: Uint8Array[] = [];
  let total = 0;
  let exceeded = false;
  const decoder = new Decompress((chunk) => {
    total += chunk.length;
    if (total > limit) {
      exceeded = true;
      throw new Error('zstd-output-limit');
    }
    if (chunk.length) chunks.push(chunk.slice());
  });
  try {
    decoder.push(raw, true);
  } catch (error) {
    if (exceeded) collectionTooLarge();
    if (error instanceof Error && error.name === 'AnkiImportError') throw error;
    fail('Não foi possível descompactar a coleção do pacote Anki.');
  }
  if (exceeded) collectionTooLarge();
  if (!chunks.length) return new Uint8Array(0);
  const output = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    output.set(chunk, offset);
    offset += chunk.length;
  }
  return output;
}

function extractCollection(bytes: Uint8Array): Uint8Array {
  if (!startsWith(bytes, [0x50, 0x4b])) {
    fail('Não foi possível abrir o arquivo .apkg: ele não é um pacote ZIP válido.');
  }
  let entries: Record<string, Uint8Array> | null = null;
  try {
    entries = unzipSync(bytes, {
      filter: (file) => {
        if (!COLLECTION_ENTRIES.has(file.name)) return false;
        if (file.originalSize > MAX_COLLECTION_BYTES) collectionTooLarge();
        return true;
      },
    });
  } catch (error) {
    if (error instanceof Error && error.name === 'AnkiImportError') throw error;
    fail('Não foi possível abrir o arquivo .apkg: ele não é um pacote ZIP válido.');
  }
  if (!entries) fail('Não foi possível abrir o arquivo .apkg: ele não é um pacote ZIP válido.');

  let version: number;
  if (entries.meta) {
    version = protoVarint(readProtoFields(entries.meta), 1) ?? 0;
  } else if (entries['collection.anki21']) {
    version = 2;
  } else if (entries['collection.anki2']) {
    version = 1;
  } else {
    version = 0;
  }

  if (!version) {
    fail('Pacote do Anki não reconhecido: a coleção não foi encontrada ou a versão não é suportada.');
  }
  if (version > 3) {
    fail('Este pacote foi criado por uma versão do Anki ainda não suportada. Exporte novamente como .apkg ou .txt.');
  }

  let raw: Uint8Array | undefined;
  let compressed = false;
  if (version === 1) raw = entries['collection.anki2'];
  else if (version === 2) raw = entries['collection.anki21'] ?? entries['collection.anki2'];
  else {
    raw = entries['collection.anki21b'];
    compressed = true;
  }
  if (!raw) fail('Pacote do Anki incompleto: a coleção não foi encontrada.');

  let collectionBytes = raw;
  if ((compressed || isZstd(raw)) && !startsWith(raw, SQLITE_MAGIC)) {
    collectionBytes = decompressZstdLimited(raw, MAX_COLLECTION_BYTES);
  }
  if (!startsWith(collectionBytes, SQLITE_MAGIC)) {
    fail('O banco de dados do pacote Anki está em um formato não suportado.');
  }
  return collectionBytes;
}

function readCollection(db: SqlJsDatabaseLike): ResultInput {
  const tableRows = queryAll(db, "SELECT name FROM sqlite_master WHERE type = 'table'");
  const tables = new Set(tableRows.map((row) => asString(row.name)));
  const hasModernTables = ['notetypes', 'fields', 'templates', 'notes', 'cards', 'decks'].every(
    (table) => tables.has(table)
  );

  const cardRows = loadCards(db);
  if (hasModernTables) {
    const notes = loadNotes(db);
    const notetypes = modernNotetypes(db);
    const decks = modernDecks(db);
    return collectCollection(notes, notetypes, decks, cardRows);
  }

  if (!tables.has('col')) {
    fail('O banco de dados do pacote Anki está em um formato não suportado.');
  }
  const colRows = queryAll(db, 'SELECT models, decks FROM col LIMIT 1');
  if (!colRows.length) fail('O banco de dados do pacote Anki está vazio ou corrompido.');
  const notetypes = legacyNotetypes(asString(colRows[0].models));
  const decks = legacyDecks(asString(colRows[0].decks));
  const notes = loadNotes(db);
  return collectCollection(notes, notetypes, decks, cardRows);
}

/**
 * Parse an Anki `.apkg` package fully in memory. `getSqlJs` resolves the sql.js
 * WASM module (in the browser it is loaded lazily; in tests it uses Node).
 */
export async function parseApkg(
  bytes: Uint8Array,
  getSqlJs: SqlJsProvider
): Promise<AnkiParseResult> {
  const collectionBytes = extractCollection(bytes);
  let SQL: SqlJsModuleLike | null = null;
  try {
    SQL = await getSqlJs();
  } catch {
    fail('Não foi possível carregar o leitor de pacotes do Anki neste navegador.');
  }
  if (!SQL) fail('Não foi possível carregar o leitor de pacotes do Anki neste navegador.');
  let db: SqlJsDatabaseLike | null = null;
  try {
    db = new SQL.Database(collectionBytes);
  } catch {
    fail('Não foi possível abrir o banco de dados do pacote Anki.');
  }
  if (!db) fail('Não foi possível abrir o banco de dados do pacote Anki.');
  const openDb = db;
  try {
    const result = readCollection(openDb);
    return finalizeResult(result);
  } catch (error) {
    if (error instanceof Error && error.name === 'AnkiImportError') throw error;
    fail('Não foi possível ler os dados do pacote Anki. O arquivo pode estar corrompido.');
  } finally {
    try {
      openDb.close();
    } catch {
      // ignore close errors
    }
  }
}
