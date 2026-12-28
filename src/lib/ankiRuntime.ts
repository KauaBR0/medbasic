import wasmUrl from 'sql.js/dist/sql-wasm.wasm?url';
import { parseAnkiText, type AnkiParseResult } from './ankiCore';
import { parseApkg, type SqlJsModuleLike } from './ankiApkg';

export const ANKI_MAX_APKG_BYTES = 100 * 1024 * 1024;
export const ANKI_MAX_TEXT_BYTES = 25 * 1024 * 1024;

type SqlJsInit = (config?: { locateFile?: (file: string) => string }) => Promise<SqlJsModuleLike>;

let sqlPromise: Promise<SqlJsModuleLike> | null = null;

/** Lazily load sql.js + WASM only when an .apkg file is actually imported. */
function loadSqlJs(): Promise<SqlJsModuleLike> {
  if (!sqlPromise) {
    sqlPromise = (async () => {
      const mod = (await import('sql.js')) as unknown;
      const candidate =
        typeof mod === 'object' && mod !== null && 'default' in mod
          ? (mod as { default?: unknown }).default
          : mod;
      const init = (typeof candidate === 'function' ? candidate : mod) as SqlJsInit;
      return init({
        locateFile: (file) => (file.endsWith('.wasm') ? wasmUrl : file),
      });
    })().catch((error: unknown) => {
      sqlPromise = null;
      throw error;
    });
  }
  return sqlPromise;
}

/**
 * Read an Anki export selected by the user. All parsing happens locally in
 * the browser; nothing is uploaded.
 */
export async function parseAnkiFile(file: File): Promise<AnkiParseResult> {
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.colpkg')) {
    throw new Error(
      'Arquivos .colpkg (coleção completa) não são suportados. No Anki, exporte o baralho como .apkg ou .txt.'
    );
  }
  const isText = lower.endsWith('.txt') || lower.endsWith('.tsv');
  const isApkg = lower.endsWith('.apkg');
  if (!isText && !isApkg) {
    throw new Error('Formato não suportado. Envie um arquivo .apkg ou .txt exportado do Anki.');
  }
  if (file.size === 0) throw new Error('O arquivo está vazio.');
  if (isText && file.size > ANKI_MAX_TEXT_BYTES) {
    throw new Error(
      'O arquivo de texto é grande demais (limite de 25 MB). Exporte apenas o subbaralho desejado.'
    );
  }
  if (isApkg && file.size > ANKI_MAX_APKG_BYTES) {
    throw new Error(
      'O pacote Anki é grande demais (limite de 100 MB). Exporte apenas o subbaralho desejado.'
    );
  }

  let bytes: Uint8Array;
  try {
    bytes = new Uint8Array(await file.arrayBuffer());
  } catch {
    throw new Error(
      'Não foi possível ler o arquivo. Verifique se ele ainda está disponível e tente novamente.'
    );
  }

  if (isText) {
    const text = new TextDecoder('utf-8').decode(bytes);
    return parseAnkiText(text);
  }
  return parseApkg(bytes, loadSqlJs);
}
