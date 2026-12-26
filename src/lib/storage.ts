import { useState, useEffect, useRef } from 'react';

export const STORAGE_PREFIX = 'medbasic_hub_v1_';
export const storageKey = (key: string): string => STORAGE_PREFIX + key;

/** Allowlist of persisted keys accepted by backup restore. */
export const IMPORTABLE_KEYS = [
  'flashcards',
  'questions',
  'attempts',
  'notes',
  'exams',
  'pomodoro_logs',
  'theme',
] as const;

const DATA_KEYS: readonly string[] = IMPORTABLE_KEYS.filter((k) => k !== 'theme');
const KNOWN_KEYS = new Set<string>(IMPORTABLE_KEYS);

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === 'string';
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isStrArray = (v: unknown): boolean => Array.isArray(v) && v.every(isStr);
const optional = (v: unknown, predicate: (x: unknown) => boolean): boolean =>
  v === undefined || predicate(v);

const isValidFlashcard = (v: unknown): boolean =>
  isRecord(v) &&
  isStr(v.id) &&
  isStr(v.front) &&
  isStr(v.back) &&
  isStr(v.dueDate) &&
  optional(v.subject, isStr) &&
  optional(v.source, isStr) &&
  optional(v.lastReviewed, isStr) &&
  optional(v.tags, isStrArray) &&
  isNum(v.stability) &&
  isNum(v.difficulty) &&
  isNum(v.reps) &&
  isNum(v.lapses);

const isValidQuestion = (v: unknown): boolean =>
  isRecord(v) &&
  isStr(v.id) &&
  isStr(v.subject) &&
  isStr(v.stem) &&
  isStr(v.explanation) &&
  isStr(v.difficulty) &&
  optional(v.source, isStr) &&
  Array.isArray(v.options) &&
  v.options.length >= 2 &&
  v.options.every(isStr) &&
  typeof v.correctIndex === 'number' &&
  Number.isInteger(v.correctIndex) &&
  v.correctIndex >= 0 &&
  v.correctIndex < v.options.length;

const isValidAttempt = (v: unknown): boolean =>
  isRecord(v) &&
  isStr(v.questionId) &&
  isNum(v.selectedIndex) &&
  typeof v.isCorrect === 'boolean' &&
  isStr(v.timestamp);

const isValidNote = (v: unknown): boolean =>
  isRecord(v) &&
  isStr(v.id) &&
  isStr(v.subject) &&
  isStr(v.title) &&
  isStr(v.cues) &&
  isStr(v.content) &&
  isStr(v.summary) &&
  isStr(v.updatedAt) &&
  optional(v.tags, isStrArray);

const isValidExam = (v: unknown): boolean =>
  isRecord(v) &&
  isStr(v.id) &&
  isStr(v.subject) &&
  isStr(v.title) &&
  isStr(v.examDate) &&
  Array.isArray(v.topics) &&
  v.topics.every(
    (t) =>
      isRecord(t) &&
      isStr(t.id) &&
      isStr(t.name) &&
      isStr(t.confidence) &&
      typeof t.done === 'boolean'
  );

const isValidPomodoroLog = (v: unknown): boolean =>
  isRecord(v) && isStr(v.id) && isStr(v.subject) && isNum(v.minutes) && isStr(v.completedAt);

const ITEM_VALIDATORS: Record<string, (item: unknown) => boolean> = {
  flashcards: isValidFlashcard,
  questions: isValidQuestion,
  attempts: isValidAttempt,
  notes: isValidNote,
  exams: isValidExam,
  pomodoro_logs: isValidPomodoroLog,
};

/** Deep runtime validation for every persisted key (top level + every item). */
export function isValidPersisted(key: string, value: unknown): boolean {
  if (key === 'theme') return value === 'dark' || value === 'light';
  const itemValidator = ITEM_VALIDATORS[key];
  if (!itemValidator) return false;
  return Array.isArray(value) && value.every(itemValidator);
}

export function loadStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(storageKey(key));
    if (!raw) return fallback;
    const parsed: unknown = JSON.parse(raw);
    return isValidPersisted(key, parsed) ? (parsed as T) : fallback;
  } catch {
    return fallback;
  }
}

export function saveStorage<T>(key: string, value: T): void {
  try {
    localStorage.setItem(storageKey(key), JSON.stringify(value));
  } catch {
    // ignore quota errors
  }
}

export function useLocalStorageState<T>(key: string, fallback: T) {
  const [state, setState] = useState<T>(() => loadStorage(key, fallback));
  const skipInitialWrite = useRef(true);
  const suppressWrite = useRef(false);
  const fallbackRef = useRef(fallback);

  useEffect(() => {
    fallbackRef.current = fallback;
  }, [fallback]);

  useEffect(() => {
    if (skipInitialWrite.current) {
      skipInitialWrite.current = false;
      return;
    }
    if (suppressWrite.current) {
      suppressWrite.current = false;
      return;
    }
    saveStorage(key, state);
  }, [key, state]);

  // Cross-tab sync; never echo back a value or recreate a key removed by another tab.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== storageKey(key)) return;
      if (event.newValue === null) {
        if (JSON.stringify(state) === JSON.stringify(fallbackRef.current)) return;
        suppressWrite.current = true;
        setState(fallbackRef.current);
        return;
      }
      try {
        const parsed: unknown = JSON.parse(event.newValue);
        if (!isValidPersisted(key, parsed)) return;
        if (JSON.stringify(parsed) === JSON.stringify(state)) return;
        suppressWrite.current = true;
        setState(parsed as T);
      } catch {
        // ignore malformed external values
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [key, state]);

  return [state, setState] as const;
}

export function exportAllData(): string {
  const dump: Record<string, unknown> = {};
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && k.startsWith(STORAGE_PREFIX)) {
      try {
        dump[k.slice(STORAGE_PREFIX.length)] = JSON.parse(localStorage.getItem(k) || 'null');
      } catch {
        dump[k.slice(STORAGE_PREFIX.length)] = localStorage.getItem(k);
      }
    }
  }
  return JSON.stringify(dump, null, 2);
}

export function importAllData(jsonStr: string): boolean {
  try {
    const parsed: unknown = JSON.parse(jsonStr);
    if (!isRecord(parsed)) return false;
    const entries = Object.entries(parsed).filter(([k]) => KNOWN_KEYS.has(k));
    if (!entries.some(([k]) => DATA_KEYS.includes(k))) return false;

    // Validate ALL entries and ALL items before touching localStorage.
    for (const [k, v] of entries) {
      if (!isValidPersisted(k, v)) return false;
    }

    const presentKeys = new Set(entries.map(([k]) => k));
    // Remove existing known keys before restoring so stale data is not merged in.
    // Preserve the current theme when the backup does not include a theme key.
    for (let i = localStorage.length - 1; i >= 0; i--) {
      const existing = localStorage.key(i);
      if (!existing || !existing.startsWith(STORAGE_PREFIX)) continue;
      const bareKey = existing.slice(STORAGE_PREFIX.length);
      if (KNOWN_KEYS.has(bareKey) && (bareKey !== 'theme' || presentKeys.has('theme'))) {
        localStorage.removeItem(existing);
      }
    }
    for (const [k, v] of entries) {
      localStorage.setItem(storageKey(k), JSON.stringify(v));
    }
    return true;
  } catch {
    return false;
  }
}

export function clearAllData(): void {
  const keys: string[] = [];
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k && k.startsWith(STORAGE_PREFIX)) keys.push(k);
  }
  keys.forEach((k) => localStorage.removeItem(k));
}
