/**
 * Pure helpers used to reconcile one synced list between devices.
 * Every list is stored as a single JSON row, so concurrent edits must be merged item by item.
 */

/**
 * Stable JSON used only for comparisons. Properties set to `undefined` are ignored because
 * JSON drops them: `{ folderId: undefined }` must equal its own stored copy.
 */
export function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(',')}]`;
  if (typeof value === 'object' && value !== null) {
    const entries = Object.entries(value)
      .filter(([, child]) => child !== undefined)
      .sort(([left], [right]) => left.localeCompare(right));
    return `{${entries.map(([key, child]) => `${JSON.stringify(key)}:${canonicalJson(child)}`).join(',')}}`;
  }
  return JSON.stringify(value) ?? 'null';
}

type Item = Record<string, unknown>;

const isItem = (value: unknown): value is Item => typeof value === 'object' && value !== null;

export function itemIdentity(key: string, item: unknown): string {
  if (isItem(item)) {
    if (key === 'attempts') {
      return `attempt:${item.questionId}:${item.selectedIndex}:${item.timestamp}`;
    }
    if (typeof item.id === 'string') return `id:${item.id}`;
  }
  return `value:${canonicalJson(item)}`;
}

function indexItems(key: string, items: unknown[]): Map<string, unknown> {
  return new Map(items.map((item) => [itemIdentity(key, item), item]));
}

/** Small deterministic hash, so retrying the same merge never creates a second copy. */
function shortHash(text: string): string {
  let hash = 5381;
  for (let i = 0; i < text.length; i += 1) hash = ((hash * 33) ^ text.charCodeAt(i)) >>> 0;
  return hash.toString(36);
}

const NOTE_TEXT_FIELDS = ['title', 'cues', 'content', 'summary'] as const;

/** Both devices rewrote the same note: keep the other version instead of discarding text. */
function noteConflictCopy(local: unknown, remote: unknown): Item | null {
  if (!isItem(local) || !isItem(remote)) return null;
  if (NOTE_TEXT_FIELDS.every((field) => local[field] === remote[field])) return null;
  const text = canonicalJson(NOTE_TEXT_FIELDS.map((field) => remote[field]));
  return {
    ...remote,
    id: `${String(remote.id)}-conflito-${shortHash(text)}`,
    title: `${String(remote.title)} (outra versão)`,
  };
}

/** Subject names must be unique; two devices may have created the same name with different IDs. */
function withUniqueSubjectNames(items: unknown[]): unknown[] {
  const normalize = (name: string) => name.trim().toLocaleLowerCase('pt-BR');
  const taken = new Set(
    items.flatMap((item) => (isItem(item) && typeof item.name === 'string' ? [normalize(item.name)] : []))
  );
  const seen = new Set<string>();
  return items.map((item) => {
    if (!isItem(item) || typeof item.name !== 'string') return item;
    let name = item.name;
    if (seen.has(normalize(name))) {
      let suffix = 2;
      while (taken.has(normalize(`${item.name} (${suffix})`))) suffix += 1;
      name = `${item.name} (${suffix})`;
      taken.add(normalize(name));
    }
    seen.add(normalize(name));
    return name === item.name ? item : { ...item, name };
  });
}

/**
 * Three-way merge of one list.
 * - `base` is the last version this device had in common with the cloud (undefined when unknown);
 * - an item changed on only one side takes that side, including deletions;
 * - an item deleted on one side and edited on the other is kept;
 * - an item edited on both sides keeps the local version (notes also keep the other text as a copy);
 * - without a base nothing is treated as deleted, so no data is lost.
 */
export function mergeLists(
  key: string,
  base: unknown[] | undefined,
  local: unknown[],
  remote: unknown[]
): unknown[] {
  const baseItems = indexItems(key, base ?? []);
  const localItems = indexItems(key, local);
  const remoteItems = indexItems(key, remote);
  const same = (left: unknown, right: unknown) => canonicalJson(left) === canonicalJson(right);
  const merged = new Map<string, unknown>();

  for (const [id, localItem] of localItems) {
    const inBase = baseItems.has(id);
    const localChanged = !inBase || !same(localItem, baseItems.get(id));
    if (!remoteItems.has(id)) {
      if (localChanged) merged.set(id, localItem);
      continue;
    }
    const remoteItem = remoteItems.get(id);
    if (!localChanged) {
      merged.set(id, remoteItem);
      continue;
    }
    merged.set(id, localItem);
    const remoteChanged = !inBase || !same(remoteItem, baseItems.get(id));
    if (key === 'notes' && remoteChanged) {
      const copy = noteConflictCopy(localItem, remoteItem);
      if (copy) merged.set(itemIdentity(key, copy), copy);
    }
  }

  for (const [id, remoteItem] of remoteItems) {
    if (localItems.has(id) || merged.has(id)) continue;
    const deletedLocally = baseItems.has(id) && same(remoteItem, baseItems.get(id));
    if (!deletedLocally) merged.set(id, remoteItem);
  }

  const result = [...merged.values()];
  return key === 'subjects' ? withUniqueSubjectNames(result) : result;
}
