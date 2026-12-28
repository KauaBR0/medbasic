import assert from 'node:assert/strict';
import { test } from 'node:test';
import { zstdCompressSync } from 'node:zlib';
import { strToU8, zipSync } from 'fflate';
import {
  buildAnkiImportPlan,
  buildNormalContent,
  cleanAnkiHtml,
  extractTemplateFieldNames,
  getClozeNumbers,
  guessSubjectId,
  makeAnkiCardId,
  parseAnkiText,
  renderCloze,
} from '../src/lib/ankiCore.ts';
import { decompressZstdLimited, parseApkg } from '../src/lib/ankiApkg.ts';
import type { Flashcard, Subject } from '../src/types/index.ts';

const SUBJECTS: Subject[] = [
  { id: 'anatomia', name: 'Anatomia', short: 'ANATO', color: 'x', accentHex: '#e11d48' },
  { id: 'fisiologia', name: 'Fisiologia', short: 'FISIO', color: 'x', accentHex: '#0d9488' },
  { id: 'bioquimica', name: 'Bioquímica', short: 'BIOQ', color: 'x', accentHex: '#d97706' },
  { id: 'patologia', name: 'Patologia', short: 'PATO', color: 'x', accentHex: '#dc2626' },
  { id: 'custom-saude', name: 'Saúde Coletiva', short: 'SC', color: 'x', accentHex: '#64748b' },
];

/* -------------------------------------------------------------------------- */
/* Helpers                                                                    */
/* -------------------------------------------------------------------------- */

let sqlPromise: Promise<any> | null = null;
async function getSqlJs(): Promise<any> {
  if (!sqlPromise) {
    sqlPromise = (async () => {
      const mod: any = await import('sql.js');
      const init = mod.default ?? mod;
      return init();
    })();
  }
  return sqlPromise;
}

function encodeVarint(value: number): number[] {
  const out: number[] = [];
  let current = value;
  do {
    let byte = current & 0x7f;
    current = Math.floor(current / 128);
    if (current > 0) byte |= 0x80;
    out.push(byte);
  } while (current > 0);
  return out;
}

function varintField(field: number, value: number): number[] {
  return [...encodeVarint((field << 3) | 0), ...encodeVarint(value)];
}

function bytesField(field: number, value: string | Uint8Array): number[] {
  const bytes = typeof value === 'string' ? new TextEncoder().encode(value) : value;
  return [...encodeVarint((field << 3) | 2), ...encodeVarint(bytes.length), ...bytes];
}

function templateConfig(qfmt: string, afmt: string): Uint8Array {
  return Uint8Array.from([...bytesField(1, qfmt), ...bytesField(2, afmt)]);
}

async function buildLegacyDb(): Promise<Uint8Array> {
  const SQL = await getSqlJs();
  const db = new SQL.Database();
  db.run('CREATE TABLE col (id integer PRIMARY KEY, models text NOT NULL, decks text NOT NULL)');
  db.run('CREATE TABLE notes (id integer PRIMARY KEY, guid text NOT NULL, mid integer NOT NULL, tags text NOT NULL, flds text NOT NULL)');
  db.run('CREATE TABLE cards (id integer PRIMARY KEY, nid integer NOT NULL, did integer NOT NULL, ord integer NOT NULL, odid integer NOT NULL)');

  const models = {
    '1001': {
      id: 1001,
      name: 'Basic',
      type: 0,
      flds: [
        { name: 'Front', ord: 0 },
        { name: 'Back', ord: 1 },
      ],
      tmpls: [{ ord: 0, qfmt: '{{Front}}', afmt: '{{FrontSide}}\n\n<hr id=answer>\n\n{{Back}}' }],
    },
    '1002': {
      id: 1002,
      name: 'Basic (and reversed card)',
      type: 0,
      flds: [
        { name: 'Front', ord: 0 },
        { name: 'Back', ord: 1 },
      ],
      tmpls: [
        { ord: 0, qfmt: '{{Front}}', afmt: '{{FrontSide}}<hr id=answer>{{Back}}' },
        { ord: 1, qfmt: '{{Back}}', afmt: '{{FrontSide}}<hr id=answer>{{Front}}' },
      ],
    },
    '1003': {
      id: 1003,
      name: 'Cloze',
      type: 1,
      flds: [
        { name: 'Text', ord: 0 },
        { name: 'Back Extra', ord: 1 },
      ],
      tmpls: [{ ord: 0, qfmt: '{{cloze:Text}}', afmt: '{{cloze:Text}}<br>{{Back Extra}}' }],
    },
    '1004': {
      id: 1004,
      name: 'Image Occlusion',
      type: 0,
      flds: [
        { name: 'Occlusions', ord: 0 },
        { name: 'Image', ord: 1 },
        { name: 'Header', ord: 2 },
        { name: 'Back Extra', ord: 3 },
        { name: 'Comments', ord: 4 },
      ],
      tmpls: [{ ord: 0, qfmt: '{{Image}}', afmt: '{{Image}}<br>{{Back Extra}}' }],
    },
  };
  const decks = {
    '1': { id: 1, name: 'Default' },
    '10': { id: 10, name: 'Fisiologia::Cardio' },
    '11': { id: 11, name: 'Patologia' },
  };
  db.run('INSERT INTO col VALUES (?, ?, ?)', [1, JSON.stringify(models), JSON.stringify(decks)]);

  const insertNote = db.prepare('INSERT INTO notes VALUES (?, ?, ?, ?, ?)');
  insertNote.run([1, 'g1', 1001, ' cardio ', 'Pergunta <b>1</b>\x1fResposta <img src="x.png">']);
  insertNote.run([2, 'g2', 1002, '', 'Frente\x1fVerso']);
  insertNote.run([3, 'g3', 1003, 'cloze', 'O {{c1::coração::órgão}} bombeia {{c2::sangue}}.\x1fExtra']);
  insertNote.run([4, 'g4', 1004, '', 'Occlusão\x1fImagem\x1fCabeçalho\x1fExtra\x1f']);
  insertNote.run([5, 'g5', 1001, '', 'Só frente\x1f']);
  insertNote.run([6, 'g6', 1001, '', 'Filtrado\x1fCard']);
  insertNote.run([7, 'g7', 1001, '', 'Nota sem card\x1fResposta']);
  insertNote.free();

  const insertCard = db.prepare('INSERT INTO cards VALUES (?, ?, ?, ?, ?)');
  insertCard.run([100, 1, 10, 0, 0]);
  insertCard.run([101, 2, 10, 0, 0]);
  insertCard.run([102, 2, 10, 1, 0]);
  insertCard.run([103, 3, 11, 0, 0]);
  insertCard.run([104, 3, 11, 1, 0]);
  insertCard.run([105, 4, 11, 0, 0]);
  insertCard.run([106, 5, 10, 0, 0]);
  // Card inside a filtered deck (did=1) keeps its home deck (odid=10).
  insertCard.run([107, 6, 1, 0, 10]);
  insertCard.free();

  const bytes = db.export();
  db.close();
  return bytes;
}

async function buildModernDb(): Promise<Uint8Array> {
  const SQL = await getSqlJs();
  const db = new SQL.Database();
  db.run('CREATE TABLE notetypes (id integer PRIMARY KEY, name text NOT NULL, config blob NOT NULL)');
  db.run('CREATE TABLE fields (ntid integer NOT NULL, ord integer NOT NULL, name text NOT NULL)');
  db.run('CREATE TABLE templates (ntid integer NOT NULL, ord integer NOT NULL, name text NOT NULL, config blob NOT NULL)');
  db.run('CREATE TABLE decks (id integer PRIMARY KEY, name text NOT NULL)');
  db.run('CREATE TABLE notes (id integer PRIMARY KEY, guid text NOT NULL, mid integer NOT NULL, tags text NOT NULL, flds text NOT NULL)');
  db.run('CREATE TABLE cards (id integer PRIMARY KEY, nid integer NOT NULL, did integer NOT NULL, ord integer NOT NULL, odid integer NOT NULL)');

  db.run('INSERT INTO notetypes VALUES (?, ?, ?)', [2001, 'Básico', Uint8Array.from(varintField(1, 0))]);
  db.run('INSERT INTO notetypes VALUES (?, ?, ?)', [2002, 'Cloze', Uint8Array.from(varintField(1, 1))]);
  db.run('INSERT INTO notetypes VALUES (?, ?, ?)', [2003, 'Image Occlusion', Uint8Array.from(varintField(1, 0))]);

  db.run('INSERT INTO fields VALUES (?, ?, ?)', [2001, 0, 'Frente']);
  db.run('INSERT INTO fields VALUES (?, ?, ?)', [2001, 1, 'Verso']);
  db.run('INSERT INTO fields VALUES (?, ?, ?)', [2002, 0, 'Text']);
  db.run('INSERT INTO fields VALUES (?, ?, ?)', [2002, 1, 'Back Extra']);
  db.run('INSERT INTO fields VALUES (?, ?, ?)', [2003, 0, 'Occlusions']);
  db.run('INSERT INTO fields VALUES (?, ?, ?)', [2003, 1, 'Image']);

  db.run('INSERT INTO templates VALUES (?, ?, ?, ?)', [
    2001,
    0,
    'Card 1',
    templateConfig('{{Frente}}', '{{FrontSide}}<hr id=answer>{{Verso}}'),
  ]);
  db.run('INSERT INTO templates VALUES (?, ?, ?, ?)', [
    2002,
    0,
    'Cloze',
    templateConfig('{{cloze:Text}}', '{{cloze:Text}}<br>{{Back Extra}}'),
  ]);

  db.run('INSERT INTO decks VALUES (?, ?)', [1, 'Default']);
  db.run('INSERT INTO decks VALUES (?, ?)', [20, 'Fisiologia\x1fRespiratório']);

  db.run('INSERT INTO notes VALUES (?, ?, ?, ?, ?)', [
    1,
    'm1',
    2001,
    ' resp ',
    'Pergunta moderna\x1fResposta moderna',
  ]);
  db.run('INSERT INTO notes VALUES (?, ?, ?, ?, ?)', [
    2,
    'm2',
    2002,
    '',
    'O {{c1::pulmão}} realiza {{c2::hematose}}.\x1fExtra',
  ]);
  db.run('INSERT INTO notes VALUES (?, ?, ?, ?, ?)', [3, 'm3', 2003, '', 'x\x1fy']);
  db.run('INSERT INTO notes VALUES (?, ?, ?, ?, ?)', [4, 'm4', 2002, '', 'Sem lacuna aqui\x1fExtra']);

  db.run('INSERT INTO cards VALUES (?, ?, ?, ?, ?)', [1, 1, 20, 0, 0]);
  db.run('INSERT INTO cards VALUES (?, ?, ?, ?, ?)', [2, 2, 20, 0, 0]);
  db.run('INSERT INTO cards VALUES (?, ?, ?, ?, ?)', [3, 2, 20, 1, 0]);
  db.run('INSERT INTO cards VALUES (?, ?, ?, ?, ?)', [4, 3, 20, 0, 0]);
  db.run('INSERT INTO cards VALUES (?, ?, ?, ?, ?)', [5, 4, 20, 0, 0]);
  db.run('INSERT INTO cards VALUES (?, ?, ?, ?, ?)', [6, 2, 20, 2, 0]);

  const bytes = db.export();
  db.close();
  return bytes;
}

/* -------------------------------------------------------------------------- */
/* Pure helpers                                                               */
/* -------------------------------------------------------------------------- */

test('cleanAnkiHtml remove tags, estilos, mídia e entidades preservando texto útil', () => {
  const html =
    '<style>.card{color:red}</style><!-- comentário --><div><b>Olá</b>&nbsp;mundo<br>linha 2</div>' +
    '<ul><li>item A</li><li>item B</li></ul><img src="x.png"> [sound:audio.mp3] ' +
    'PAS &lt; 90 e &gt; 140 &amp; &Aacute;gua';
  const text = cleanAnkiHtml(html);
  assert.equal(
    text,
    'Olá mundo\nlinha 2\n• item A\n• item B\n[imagem] [som] PAS < 90 e > 140 & Água'
  );
});

test('cleanAnkiHtml preserva marcação cloze e remove caracteres invisíveis', () => {
  const text = cleanAnkiHtml('<p>O {{c1::coração::órgão}}</p>\u200b');
  assert.equal(text, 'O {{c1::coração::órgão}}');
});

test('cloze: lista números, renderiza frente/verso com dica e revela outras lacunas', () => {
  const raw = 'O {{c1::coração::órgão}} bombeia {{c2::sangue}} para o corpo.';
  assert.deepEqual(getClozeNumbers(raw), [1, 2]);
  const first = renderCloze(raw, 1);
  assert.equal(first.found, true);
  assert.equal(first.front, 'O [órgão] bombeia sangue para o corpo.');
  assert.equal(first.back, 'O coração bombeia sangue para o corpo.');
  const second = renderCloze(raw, 2);
  assert.equal(second.front, 'O coração bombeia [...] para o corpo.');
  assert.equal(second.back, 'O coração bombeia sangue para o corpo.');
  assert.equal(renderCloze(raw, 3).found, false);
});

test('templates: extrai campos exibidos e ignora type/hint/condições/FrontSide', () => {
  const fields = ['Front', 'Back', 'Extra'];
  assert.deepEqual(
    extractTemplateFieldNames('{{#Extra}}{{Front}} {{type:Back}} {{hint:Extra}}{{/Extra}}', fields),
    ['Front']
  );
  assert.deepEqual(extractTemplateFieldNames('{{FrontSide}}<hr id=answer>{{Back}}', fields), ['Back']);
  assert.deepEqual(extractTemplateFieldNames('{{tts en_US:Extra}} {{Back|text}}', fields), ['Extra', 'Back']);
});

test('buildNormalContent resolve Basic, reverso, type-in-answer e fallback', () => {
  const basic = [
    { name: 'Front', value: 'Pergunta' },
    { name: 'Back', value: 'Resposta' },
  ];
  assert.deepEqual(
    buildNormalContent(basic, '{{Front}}', '{{FrontSide}}<hr id=answer>{{Back}}', 0),
    { front: 'Pergunta', back: 'Resposta' }
  );
  assert.deepEqual(
    buildNormalContent(basic, '{{Back}}', '{{FrontSide}}<hr id=answer>{{Front}}', 1),
    { front: 'Resposta', back: 'Pergunta' }
  );
  assert.deepEqual(
    buildNormalContent(basic, '{{Front}} {{type:Back}}', '{{FrontSide}}<hr id=answer>{{Back}}', 0),
    { front: 'Pergunta', back: 'Resposta' }
  );
  // Sem templates utilizáveis: usa a ordem dos campos (e inverte no card ord 1).
  assert.deepEqual(buildNormalContent(basic, '', '', 0), { front: 'Pergunta', back: 'Resposta' });
  assert.deepEqual(buildNormalContent(basic, '', '', 1), { front: 'Resposta', back: 'Pergunta' });
  assert.deepEqual(
    buildNormalContent(
      [
        { name: 'Front', value: 'Pergunta' },
        { name: 'Back', value: 'Resposta' },
        { name: 'Extra', value: 'Detalhe' },
      ],
      '{{Front}}',
      '{{FrontSide}}',
      0
    ),
    { front: 'Pergunta', back: 'Resposta\nDetalhe' }
  );
});

test('guessSubjectId reconhece nomes, sinônimos, acentos e disciplinas personalizadas', () => {
  assert.equal(guessSubjectId('Fisiologia::Cardiovascular', SUBJECTS), 'fisiologia');
  assert.equal(guessSubjectId('Bioquimica Basica', SUBJECTS), 'bioquimica');
  assert.equal(guessSubjectId('Anato - Membros', SUBJECTS), 'anatomia');
  assert.equal(guessSubjectId('Saúde Coletiva - SUS', SUBJECTS), 'custom-saude');
  assert.equal(guessSubjectId('Baralho aleatório', SUBJECTS), null);
});

/* -------------------------------------------------------------------------- */
/* Text export                                                                */
/* -------------------------------------------------------------------------- */

test('parseAnkiText lê exportação de notas com metadados, HTML, tags e GUID estável', () => {
  const txt = [
    '\ufeff#separator:tab',
    '#html:true',
    '#guid column:1',
    '#notetype column:2',
    '#deck column:3',
    '#tags column:6',
    'guid-1\tBasic\tFisiologia::Cardio\t<b>Qual a fórmula?</b>\t<pre>FC = ...</pre>\tcardio fc',
  ].join('\r\n');
  const result = parseAnkiText(txt);
  assert.equal(result.format, 'txt');
  assert.equal(result.cards.length, 1);
  const card = result.cards[0];
  assert.equal(card.id, makeAnkiCardId('txt:guid-1'));
  assert.equal(card.deck, 'Fisiologia::Cardio');
  assert.equal(card.noteType, 'Basic');
  assert.equal(card.front, 'Qual a fórmula?');
  assert.equal(card.back, 'FC = ...');
  assert.deepEqual(card.tags, ['cardio', 'fc']);
  assert.deepEqual(result.decks, [{ name: 'Fisiologia::Cardio', count: 1 }]);

  // Reimportar o mesmo conteúdo gera exatamente o mesmo ID.
  assert.equal(parseAnkiText(txt).cards[0].id, card.id);
});

test('parseAnkiText aceita tags globais, separador alternativo, aspas e campos extras', () => {
  const txt = [
    'tags:global1 global2',
    '#separator:semicolon',
    '#html:true',
    '"Pergunta; com ponto e vírgula";"Resposta\nem duas linhas";"Extra"',
  ].join('\n');
  const result = parseAnkiText(txt);
  assert.equal(result.cards.length, 1);
  assert.equal(result.cards[0].front, 'Pergunta; com ponto e vírgula');
  assert.equal(result.cards[0].back, 'Resposta\nem duas linhas\nExtra');
  assert.deepEqual(result.cards[0].tags, ['global1', 'global2']);
  assert.equal(result.cards[0].deck, 'Anki (texto)');
});

test('parseAnkiText sem cabeçalho usa tab como separador e deduplica repetidos', () => {
  const txt = 'Frente 1\tVerso 1\nFrente 1\tVerso 1\nSem resposta\t\n';
  const result = parseAnkiText(txt);
  assert.equal(result.cards.length, 1);
  const skipped = Object.fromEntries(result.skipped.map((item) => [item.reason, item.count]));
  assert.equal(skipped.duplicate, 1);
  assert.equal(skipped.empty, 1);
});

test('parseAnkiText converte cloze em um card por lacuna e ignora Image Occlusion', () => {
  const txt = [
    '#separator:tab',
    '#html:true',
    '#notetype column:1',
    '#deck column:2',
    '#columns:Text\tBack Extra',
    'Cloze\tNeuro::Cloze\tO {{c1::neurônio::célula}} conduz o {{c2::impulso}}.\tDica extra',
    'Image Occlusion\tNeuro::OC\tOclusão\tImagem',
    'Cloze\tNeuro::Cloze\tSem lacuna <img src="x.png">\tExtra',
  ].join('\n');
  const result = parseAnkiText(txt);
  assert.equal(result.cards.length, 2);
  const [first, second] = result.cards;
  assert.equal(first.noteType, 'Cloze');
  assert.equal(first.front, 'O [célula] conduz o impulso.');
  assert.equal(first.back, 'O neurônio conduz o impulso.\n\nDica extra');
  assert.equal(first.cloze, true);
  assert.equal(second.front, 'O neurônio conduz o [...].');
  assert.equal(second.back, 'O neurônio conduz o impulso.\n\nDica extra');
  assert.notEqual(first.id, second.id);
  const skipped = Object.fromEntries(result.skipped.map((item) => [item.reason, item.count]));
  assert.equal(skipped['image-occlusion'], 1);
  assert.equal(skipped['no-cloze'], 1);
  assert.ok(result.mediaMentions >= 1);
  assert.ok(result.warnings.some((warning) => warning.includes('mídia')));
});

test('parseAnkiText aceita metadados com preenchimento do separador (exportações antigas do Anki)', () => {
  const txt = [
    '#separator:Pipe,,,,,,,',
    '#html:true|||||',
    '#notetype column:1   ',
    '#deck column:2,,,',
    '#tags column:5,,,',
    '#guid column:6,,,',
    'Basic|Fisiologia::Cardio|Pergunta|Resposta|tag1 tag2|guid-9',
  ].join('\n');
  const result = parseAnkiText(txt);
  assert.equal(result.cards.length, 1);
  const card = result.cards[0];
  assert.equal(card.front, 'Pergunta');
  assert.equal(card.back, 'Resposta');
  assert.equal(card.deck, 'Fisiologia::Cardio');
  assert.equal(card.noteType, 'Basic');
  assert.deepEqual(card.tags, ['tag1', 'tag2']);
  assert.equal(card.id, makeAnkiCardId('txt:guid-9'));

  // Coluna numérica inválida é ignorada (não vira coluna 123).
  const invalidColumn = parseAnkiText(
    ['#separator:tab', '#tags column:123abc', 'Frente\tVerso'].join('\n')
  );
  assert.equal(invalidColumn.cards[0].front, 'Frente');
  assert.equal(invalidColumn.cards[0].back, 'Verso');
  assert.deepEqual(invalidColumn.cards[0].tags, []);
});

test('parseAnkiText aceita separador literal (tab ou espaço) e campos entre aspas', () => {
  const tabLiteral = parseAnkiText('#separator:\t\nFrente\tVerso');
  assert.equal(tabLiteral.cards.length, 1);
  assert.equal(tabLiteral.cards[0].front, 'Frente');
  assert.equal(tabLiteral.cards[0].back, 'Verso');

  const spaceLiteral = parseAnkiText('#separator: \n"Pergunta única" "Resposta única"');
  assert.equal(spaceLiteral.cards.length, 1);
  assert.equal(spaceLiteral.cards[0].front, 'Pergunta única');
  assert.equal(spaceLiteral.cards[0].back, 'Resposta única');
});

test('parseAnkiText rejeita arquivo vazio', () => {
  assert.throws(() => parseAnkiText('   \n  '), /vazio/);
});

test('parseAnkiText aplica os limites de cards e de registros', () => {
  const manyCards = Array.from({ length: 20001 }, (_, i) => `Pergunta ${i}\tResposta ${i}`).join('\n');
  assert.throws(() => parseAnkiText(manyCards), /limite: 20\.000/);
  const manyRows = Array.from({ length: 50001 }, (_, i) => `linha ${i}`).join('\n');
  assert.throws(() => parseAnkiText(manyRows), /limite: 50\.000/);
  // Linhas em branco não contam para o limite.
  const blankPadded = `${'\n'.repeat(60000)}Frente\tVerso`;
  assert.equal(parseAnkiText(blankPadded).cards.length, 1);
});

test('decompressZstdLimited descompacta e aborta acima do limite', () => {
  const original = new Uint8Array(4096).map((_, index) => index % 251);
  const compressed = new Uint8Array(zstdCompressSync(original));
  assert.deepEqual(decompressZstdLimited(compressed, 4096), original);
  assert.throws(() => decompressZstdLimited(compressed, 4095), /grande demais/);
  assert.throws(() => decompressZstdLimited(Uint8Array.from([1, 2, 3, 4, 5, 6, 7, 8]), 1024), /descompactar/);
});

/* -------------------------------------------------------------------------- */
/* Import plan                                                                */
/* -------------------------------------------------------------------------- */

test('buildAnkiImportPlan adiciona novos, atualiza preservando FSRS e respeita filtros', () => {
  const parsed = parseAnkiText(
    [
      '#guid column:1',
      '#notetype column:2',
      '#deck column:3',
      '#tags column:6',
      'a\tBasic\tFisiologia::Cardio\tPergunta A\tResposta A\ttag1',
      'b\tBasic\tPatologia\tPergunta B\tResposta B\ttag2',
    ].join('\n')
  );
  const existing: Flashcard[] = [
    {
      id: makeAnkiCardId('txt:a'),
      subject: 'fisiologia',
      front: 'Pergunta A antiga',
      back: 'Resposta A antiga',
      source: 'Manual',
      tags: [],
      stability: 12.5,
      difficulty: 6,
      reps: 4,
      lapses: 1,
      dueDate: '2027-01-10',
      lastReviewed: '2026-12-20',
    },
  ];
  const today = '2026-12-28';
  const mapping = { 'Fisiologia::Cardio': 'fisiologia', Patologia: 'patologia' };

  const updatePlan = buildAnkiImportPlan(existing, parsed, {
    mapping,
    selectedDecks: ['Fisiologia::Cardio', 'Patologia'],
    updateExisting: true,
    defaultSubject: 'anatomia',
    today,
  });
  assert.equal(updatePlan.newCount, 1);
  assert.equal(updatePlan.updatedCount, 1);
  assert.equal(updatePlan.unchangedCount, 0);
  assert.equal(updatePlan.keptExistingCount, 0);
  assert.equal(updatePlan.selectedCount, 2);
  assert.equal(updatePlan.finalCards.length, 2);
  assert.deepEqual(updatePlan.distinctSubjects.sort(), ['fisiologia', 'patologia']);
  const updated = updatePlan.finalCards.find((card) => card.id === existing[0].id)!;
  assert.equal(updated.front, 'Pergunta A');
  assert.equal(updated.back, 'Resposta A');
  assert.equal(updated.source, 'Anki · Fisiologia::Cardio');
  assert.deepEqual(updated.tags, ['tag1']);
  // FSRS preservado
  assert.equal(updated.stability, 12.5);
  assert.equal(updated.difficulty, 6);
  assert.equal(updated.reps, 4);
  assert.equal(updated.lapses, 1);
  assert.equal(updated.dueDate, '2027-01-10');
  assert.equal(updated.lastReviewed, '2026-12-20');
  const added = updatePlan.finalCards.find((card) => card.front === 'Pergunta B')!;
  assert.equal(added.subject, 'patologia');
  assert.equal(added.dueDate, today);
  assert.equal(added.reps, 0);
  assert.equal(added.stability, 1);
  assert.equal(added.difficulty, 5);
  assert.equal(added.source, 'Anki · Patologia');
  assert.ok(updatePlan.estimatedBytes > 0);

  // Sem atualizar: card existente fica intocado; só o novo entra.
  const keepPlan = buildAnkiImportPlan(existing, parsed, {
    mapping,
    selectedDecks: ['Fisiologia::Cardio'],
    updateExisting: false,
    defaultSubject: 'anatomia',
    today,
  });
  assert.equal(keepPlan.newCount, 0);
  assert.equal(keepPlan.updatedCount, 0);
  assert.equal(keepPlan.keptExistingCount, 1);
  assert.equal(keepPlan.finalCards[0], existing[0]);
  assert.equal(keepPlan.selectedCount, 1);

  // Reimportação idêntica não gera mudanças.
  const samePlan = buildAnkiImportPlan(updatePlan.finalCards, parsed, {
    mapping,
    selectedDecks: ['Fisiologia::Cardio', 'Patologia'],
    updateExisting: true,
    defaultSubject: 'anatomia',
    today,
  });
  assert.equal(samePlan.newCount, 0);
  assert.equal(samePlan.updatedCount, 0);
  assert.equal(samePlan.unchangedCount, 2);

  // Baralho não selecionado é ignorado.
  const nonePlan = buildAnkiImportPlan([], parsed, {
    mapping,
    selectedDecks: [],
    updateExisting: true,
    defaultSubject: 'anatomia',
    today,
  });
  assert.equal(nonePlan.selectedCount, 0);
});

test('buildAnkiImportPlan usa disciplina padrão quando o baralho não tem mapeamento', () => {
  const parsed = parseAnkiText('Pergunta\tResposta');
  const plan = buildAnkiImportPlan([], parsed, {
    mapping: {},
    selectedDecks: [parsed.cards[0].deck],
    updateExisting: true,
    defaultSubject: 'anatomia',
    today: '2026-12-28',
  });
  assert.equal(plan.newCount, 1);
  assert.equal(plan.finalCards[0].subject, 'anatomia');
});

/* -------------------------------------------------------------------------- */
/* .apkg (legacy schema 11 and modern schema 18)                              */
/* -------------------------------------------------------------------------- */

test('parseApkg lê pacote legado (collection.anki2): Basic, reverso, cloze, deck filtrado', async () => {
  const db = await buildLegacyDb();
  const zip = zipSync({ 'collection.anki2': db, media: strToU8('{}') });
  const result = await parseApkg(zip, getSqlJs);

  assert.equal(result.format, 'apkg');
  assert.equal(result.cards.length, 6);
  assert.equal(result.notesWithoutCards, 1);
  assert.equal(result.mediaMentions, 1);
  assert.ok(result.warnings.some((warning) => warning.includes('mídia')));
  assert.ok(result.warnings.some((warning) => warning.includes('não possuem cards')));
  const skipped = Object.fromEntries(result.skipped.map((item) => [item.reason, item.count]));
  assert.equal(skipped['image-occlusion'], 1);
  assert.equal(skipped.empty, 1);
  assert.deepEqual(result.decks, [
    { name: 'Fisiologia::Cardio', count: 4 },
    { name: 'Patologia', count: 2 },
  ]);

  const byId = (seed: string) => result.cards.find((card) => card.id === makeAnkiCardId(seed));
  const basic = byId('apkg:g1:0')!;
  assert.equal(basic.deck, 'Fisiologia::Cardio');
  assert.equal(basic.noteType, 'Basic');
  assert.equal(basic.front, 'Pergunta 1');
  assert.equal(basic.back, 'Resposta [imagem]');
  assert.deepEqual(basic.tags, ['cardio']);

  const forward = byId('apkg:g2:0')!;
  const reverse = byId('apkg:g2:1')!;
  assert.equal(forward.front, 'Frente');
  assert.equal(forward.back, 'Verso');
  assert.equal(reverse.front, 'Verso');
  assert.equal(reverse.back, 'Frente');

  const cloze1 = byId('apkg:g3:0')!;
  const cloze2 = byId('apkg:g3:1')!;
  assert.equal(cloze1.deck, 'Patologia');
  assert.equal(cloze1.front, 'O [órgão] bombeia sangue.');
  assert.equal(cloze1.back, 'O coração bombeia sangue.\n\nExtra');
  assert.equal(cloze1.cloze, true);
  assert.equal(cloze2.front, 'O coração bombeia [...].');
  assert.equal(cloze2.back, 'O coração bombeia sangue.\n\nExtra');

  const filtered = byId('apkg:g6:0')!;
  assert.equal(filtered.deck, 'Fisiologia::Cardio');
  assert.equal(filtered.front, 'Filtrado');
  assert.equal(filtered.back, 'Card');
});

test('parseApkg lê pacote legado v2 (collection.anki21 ignorando o placeholder anki2)', async () => {
  const db = await buildLegacyDb();
  const zip = zipSync({
    'collection.anki2': strToU8('placeholder para versões antigas'),
    'collection.anki21': db,
  });
  const result = await parseApkg(zip, getSqlJs);
  assert.equal(result.cards.length, 6);
});

test('parseApkg lê pacote moderno (meta v3 + collection.anki21b comprimido com zstd)', async () => {
  const db = await buildModernDb();
  const compressed = new Uint8Array(zstdCompressSync(db));
  const meta = Uint8Array.from(varintField(1, 3));
  const zip = zipSync({
    meta,
    'collection.anki21b': compressed,
    media: new Uint8Array(zstdCompressSync(strToU8('{}'))),
  });
  const result = await parseApkg(zip, getSqlJs);

  assert.equal(result.cards.length, 3);
  assert.deepEqual(result.decks, [{ name: 'Fisiologia::Respiratório', count: 3 }]);
  const skipped = Object.fromEntries(result.skipped.map((item) => [item.reason, item.count]));
  assert.equal(skipped['image-occlusion'], 1);
  assert.equal(skipped['no-cloze'], 2);

  const basic = result.cards.find((card) => card.id === makeAnkiCardId('apkg:m1:0'))!;
  assert.equal(basic.front, 'Pergunta moderna');
  assert.equal(basic.back, 'Resposta moderna');
  assert.equal(basic.noteType, 'Básico');
  assert.deepEqual(basic.tags, ['resp']);

  const cloze1 = result.cards.find((card) => card.id === makeAnkiCardId('apkg:m2:0'))!;
  assert.equal(cloze1.front, 'O [...] realiza hematose.');
  assert.equal(cloze1.back, 'O pulmão realiza hematose.\n\nExtra');
  const cloze2 = result.cards.find((card) => card.id === makeAnkiCardId('apkg:m2:1'))!;
  assert.equal(cloze2.front, 'O pulmão realiza [...].');
  assert.equal(cloze2.back, 'O pulmão realiza hematose.\n\nExtra');
});

test('parseApkg retorna erro amigável para arquivo inválido, zip sem coleção e pacote corrompido', async () => {
  await assert.rejects(
    () => parseApkg(strToU8('não é zip'), getSqlJs),
    /não é um pacote ZIP válido/
  );
  const emptyZip = zipSync({ 'outro.txt': strToU8('oi') });
  await assert.rejects(() => parseApkg(emptyZip, getSqlJs), /não reconhecido/);
  const broken = zipSync({ 'collection.anki2': strToU8('SQLite format 3\0lixo') });
  await assert.rejects(() => parseApkg(broken, getSqlJs), /formato não suportado|corrompido|campos|banco de dados/i);
});
