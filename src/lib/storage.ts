import { useState, useEffect, useRef } from 'react';
import type { SubjectId } from '../types';
import { SUBJECTS } from '../data/subjects';
import { customValidate } from './validation';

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

const SUBJECT_IDS = new Set<string>(SUBJECTS.map((s) => s.id));
const QUESTION_DIFFICULTIES = new Set(['Fácil', 'Média', 'Difícil']);
const CONFIDENCE_LEVELS = new Set(['baixa', 'media', 'alta']);

const isRecord = (v: unknown): v is Record<string, unknown> =>
  typeof v === 'object' && v !== null && !Array.isArray(v);
const isStr = (v: unknown): v is string => typeof v === 'string';
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isStrArray = (v: unknown): boolean => Array.isArray(v) && v.every(isStr);
const optional = (v: unknown, predicate: (x: unknown) => boolean): boolean =>
  v === undefined || predicate(v);
const isSubjectId = (v: unknown): v is SubjectId => isStr(v) && SUBJECT_IDS.has(v);
const nonEmptyStr = (v: unknown): boolean => isStr(v) && v.trim().length > 0;
const isISODate = (v: unknown): boolean => {
  if (!isStr(v) || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const [y, m, d] = v.split('-').map(Number);
  const parsed = new Date(y, m - 1, d);
  return parsed.getFullYear() === y && parsed.getMonth() === m - 1 && parsed.getDate() === d;
};
const isParseableDate = (v: unknown): boolean => isStr(v) && !Number.isNaN(Date.parse(v));

const isValidFlashcard = (v: unknown): boolean =>
  isRecord(v) &&
  nonEmptyStr(v.id) &&
  isSubjectId(v.subject) &&
  nonEmptyStr(v.front) &&
  nonEmptyStr(v.back) &&
  isISODate(v.dueDate) &&
  optional(v.source, isStr) &&
  optional(v.lastReviewed, isStr) &&
  optional(v.tags, isStrArray) &&
  isNum(v.stability) &&
  v.stability > 0 &&
  isNum(v.difficulty) &&
  isNum(v.reps) &&
  isNum(v.lapses);

const isValidQuestion = (v: unknown): boolean =>
  isRecord(v) &&
  nonEmptyStr(v.id) &&
  isSubjectId(v.subject) &&
  nonEmptyStr(v.stem) &&
  nonEmptyStr(v.explanation) &&
  isStr(v.difficulty) &&
  QUESTION_DIFFICULTIES.has(v.difficulty) &&
  optional(v.source, isStr) &&
  Array.isArray(v.options) &&
  v.options.length >= 4 &&
  v.options.length <= 5 &&
  v.options.every(nonEmptyStr) &&
  typeof v.correctIndex === 'number' &&
  Number.isInteger(v.correctIndex) &&
  v.correctIndex >= 0 &&
  v.correctIndex < v.options.length;

const isValidAttempt = (v: unknown): boolean =>
  isRecord(v) &&
  nonEmptyStr(v.questionId) &&
  isNum(v.selectedIndex) &&
  Number.isInteger(v.selectedIndex) &&
  v.selectedIndex >= 0 &&
  v.selectedIndex <= 4 &&
  typeof v.isCorrect === 'boolean' &&
  isParseableDate(v.timestamp);

const isValidNote = (v: unknown): boolean =>
  isRecord(v) &&
  nonEmptyStr(v.id) &&
  isSubjectId(v.subject) &&
  isStr(v.title) &&
  isStr(v.cues) &&
  isStr(v.content) &&
  isStr(v.summary) &&
  isParseableDate(v.updatedAt) &&
  optional(v.tags, isStrArray);

const isValidExam = (v: unknown): boolean =>
  isRecord(v) &&
  nonEmptyStr(v.id) &&
  isSubjectId(v.subject) &&
  nonEmptyStr(v.title) &&
  isISODate(v.examDate) &&
  Array.isArray(v.topics) &&
  v.topics.every(
    (t) =>
      isRecord(t) &&
      nonEmptyStr(t.id) &&
      nonEmptyStr(t.name) &&
      isStr(t.confidence) &&
      CONFIDENCE_LEVELS.has(t.confidence) &&
      typeof t.done === 'boolean'
  );

const isValidPomodoroLog = (v: unknown): boolean =>
  isRecord(v) &&
  nonEmptyStr(v.id) &&
  isSubjectId(v.subject) &&
  isNum(v.minutes) &&
  v.minutes > 0 &&
  v.minutes <= 600 &&
  isParseableDate(v.completedAt);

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

export function saveStorage<T>(key: string, value: T): boolean {
  try {
    localStorage.setItem(storageKey(key), JSON.stringify(value));
    return true;
  } catch {
    return false;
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

/**
 * Restore a backup atomically from the app's point of view:
 * 1. validate every entry and item before touching localStorage;
 * 2. snapshot existing known keys;
 * 3. write new entries, then remove obsolete known keys;
 * 4. on any write failure, roll back to the snapshot and return false.
 * A backup without `theme` keeps the current theme.
 */
export function importAllData(jsonStr: string): boolean {
  try {
    const parsed: unknown = JSON.parse(jsonStr);
    if (!isRecord(parsed)) return false;
    const entries = Object.entries(parsed).filter(([k]) => KNOWN_KEYS.has(k));
    if (!entries.some(([k]) => DATA_KEYS.includes(k))) return false;
    for (const [k, v] of entries) {
      if (!isValidPersisted(k, v)) return false;
    }

    const snapshot = new Map<string, string>();
    for (const key of KNOWN_KEYS) {
      const previous = localStorage.getItem(storageKey(key));
      if (previous !== null) snapshot.set(key, previous);
    }

    const presentKeys = new Set(entries.map(([k]) => k));
    const writtenKeys: string[] = [];
    try {
      for (const [k, v] of entries) {
        localStorage.setItem(storageKey(k), JSON.stringify(v));
        writtenKeys.push(k);
      }
      for (const key of KNOWN_KEYS) {
        if (presentKeys.has(key)) continue;
        if (key === 'theme') continue; // keep current theme when backup omits it
        localStorage.removeItem(storageKey(key));
      }
      return true;
    } catch {
      // Roll back to the pre-import snapshot (best effort, never leave a half-restored state).
      for (const key of KNOWN_KEYS) {
        try {
          const full = storageKey(key);
          const previous = snapshot.get(key);
          if (previous === undefined) {
            if (writtenKeys.includes(key)) localStorage.removeItem(full);
          } else if (localStorage.getItem(full) !== previous) {
            localStorage.setItem(full, previous);
          }
        } catch {
          // ignore rollback errors on individual keys
        }
      }
      return false;
    }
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
