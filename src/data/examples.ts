import type { CornellNote, ExamPlan, Flashcard, PomodoroLog } from '../types';
import { SEED_FLASHCARDS } from './seedFlashcards';
import { SEED_NOTES } from './seedNotes';
import { SEED_EXAMS, SEED_POMODORO_LOGS } from './seedPlanner';

export const EXAMPLE_IDS = {
  flashcards: new Set(SEED_FLASHCARDS.map((item) => item.id)),
  notes: new Set(SEED_NOTES.map((item) => item.id)),
  exams: new Set(SEED_EXAMS.map((item) => item.id)),
  pomodoroLogs: new Set(SEED_POMODORO_LOGS.map((item) => item.id)),
};

export const EXAMPLE_DATA = {
  flashcards: SEED_FLASHCARDS,
  notes: SEED_NOTES,
  exams: SEED_EXAMS,
  pomodoroLogs: SEED_POMODORO_LOGS,
};

export interface ExampleableData {
  flashcards: Flashcard[];
  notes: CornellNote[];
  exams: ExamPlan[];
  pomodoroLogs: PomodoroLog[];
}

/** Append only the missing example items, never overwriting the user's own copies. */
export function appendMissingExamples<T extends { id: string }>(current: T[], examples: T[]): T[] {
  const ids = new Set(current.map((item) => item.id));
  const missing = examples.filter((item) => !ids.has(item.id));
  return missing.length > 0 ? [...current, ...missing] : current;
}

export function hasExampleData(data: ExampleableData): boolean {
  return (
    data.flashcards.some((item) => EXAMPLE_IDS.flashcards.has(item.id)) ||
    data.notes.some((item) => EXAMPLE_IDS.notes.has(item.id)) ||
    data.exams.some((item) => EXAMPLE_IDS.exams.has(item.id)) ||
    data.pomodoroLogs.some((item) => EXAMPLE_IDS.pomodoroLogs.has(item.id))
  );
}
