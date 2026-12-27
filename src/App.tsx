import { lazy, Suspense, useEffect, useState, type ReactNode } from 'react';
import { Layout } from './components/Layout';
import { Dashboard } from './pages/Dashboard';
import { Flashcards } from './pages/Flashcards';
import { QBank } from './pages/QBank';
import { Calculators } from './pages/Calculators';
import { Notes } from './pages/Notes';
import { Planner } from './pages/Planner';
import { Cases } from './pages/Cases';

const Anatomy3D = lazy(() => import('./pages/Anatomy3D').then((m) => ({ default: m.Anatomy3D })));
const Radiology = lazy(() => import('./pages/Radiology').then((m) => ({ default: m.Radiology })));
const Simulations = lazy(() => import('./pages/Simulations').then((m) => ({ default: m.Simulations })));
const StudyAI = lazy(() => import('./pages/StudyAI').then((m) => ({ default: m.StudyAI })));

import { loadStorage, saveStorage, storageKey, useLocalStorageState } from './lib/storage';
import { isDueToday } from './lib/fsrs';
import type { CornellNote, ExamPlan, Flashcard, ModuleId, PomodoroLog, Question, QuestionAttempt } from './types';

import { SEED_FLASHCARDS } from './data/seedFlashcards';
import { BUILT_IN_QUESTIONS, mergeBuiltInQuestions } from './data/questions';
import { SEED_NOTES } from './data/seedNotes';
import { SEED_EXAMS, SEED_POMODORO_LOGS } from './data/seedPlanner';

function getInitialTheme(): boolean {
  const saved = loadStorage<'dark' | 'light' | null>('theme', null);
  if (saved === 'dark') return true;
  if (saved === 'light') return false;
  return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
}

function ModuleLoading() {
  return (
    <div role="status" className="mx-auto flex max-w-3xl flex-col gap-3 py-10">
      <span className="sr-only">Carregando módulo…</span>
      <div
        aria-hidden="true"
        className="h-7 w-1/2 rounded-lg bg-slate-200/80 motion-safe:animate-pulse dark:bg-slate-800"
      />
      <div
        aria-hidden="true"
        className="h-4 w-3/4 rounded-lg bg-slate-200/60 motion-safe:animate-pulse dark:bg-slate-800/70"
      />
      <div
        aria-hidden="true"
        className="h-40 w-full rounded-2xl bg-slate-200/50 motion-safe:animate-pulse dark:bg-slate-800/50"
      />
    </div>
  );
}

export default function App() {
  const [active, setActive] = useState<ModuleId>('dashboard');
  const [visited, setVisited] = useState<Set<ModuleId>>(() => new Set<ModuleId>(['dashboard']));
  const [isDark, setIsDark] = useState<boolean>(getInitialTheme);

  // Persisted app data
  const [flashcards, setFlashcards] = useLocalStorageState<Flashcard[]>('flashcards', SEED_FLASHCARDS);
  const [questions, setQuestions] = useLocalStorageState<Question[]>('questions', BUILT_IN_QUESTIONS);
  const [attempts, setAttempts] = useLocalStorageState<QuestionAttempt[]>('attempts', []);

  // When new built-in questions are shipped, add only the missing ones to older saves.
  useEffect(() => {
    setQuestions((prev) => mergeBuiltInQuestions(prev));
  }, [setQuestions]);
  const [notes, setNotes] = useLocalStorageState<CornellNote[]>('notes', SEED_NOTES);
  const [exams, setExams] = useLocalStorageState<ExamPlan[]>('exams', SEED_EXAMS);
  const [pomodoroLogs, setPomodoroLogs] = useLocalStorageState<PomodoroLog[]>('pomodoro_logs', SEED_POMODORO_LOGS);

  // Apply theme class to <html>, sync the browser chrome color and persist through the shared storage helper.
  // The inline script in index.html applies the same class before first paint to avoid a light flash.
  useEffect(() => {
    const root = document.documentElement;
    root.classList.toggle('dark', isDark);
    saveStorage('theme', isDark ? 'dark' : 'light');
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute('content', isDark ? '#020617' : '#f8fafc');
  }, [isDark]);

  // Keep theme in sync across open tabs.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== storageKey('theme')) return;
      const saved = loadStorage<'dark' | 'light' | null>('theme', null);
      if (saved === 'dark' || saved === 'light') setIsDark(saved === 'dark');
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const handleSelect = (id: ModuleId) => {
    setActive(id);
    setVisited((prev) => (prev.has(id) ? prev : new Set(prev).add(id)));
  };

  // Keep visited modules mounted (hidden when inactive) so in-progress work is preserved,
  // while lazy modules are only fetched on first visit.
  const renderModule = (id: ModuleId, content: ReactNode) =>
    visited.has(id) ? (
      <div key={id} hidden={active !== id} className={active === id ? undefined : 'hidden'}>
        {content}
      </div>
    ) : null;

  const dueCount = flashcards.filter(isDueToday).length;

  return (
    <Layout
      active={active}
      onSelect={handleSelect}
      isDark={isDark}
      onToggleTheme={() => setIsDark((v) => !v)}
      dueCount={dueCount}
    >
      {renderModule(
        'dashboard',
        <Dashboard
          onNavigate={handleSelect}
          flashcards={flashcards}
          attempts={attempts}
          notesCount={notes.length}
          exams={exams}
          pomodoroLogs={pomodoroLogs}
        />
      )}

      {renderModule('flashcards', <Flashcards cards={flashcards} setCards={setFlashcards} />)}

      {renderModule(
        'qbank',
        <QBank
          questions={questions}
          setQuestions={setQuestions}
          attempts={attempts}
          setAttempts={setAttempts}
        />
      )}

      {renderModule(
        'anatomia',
        <Suspense fallback={<ModuleLoading />}>
          <Anatomy3D />
        </Suspense>
      )}

      {renderModule('calculadoras', <Calculators />)}

      {renderModule('notas', <Notes notes={notes} setNotes={setNotes} />)}

      {renderModule(
        'radiologia',
        <Suspense fallback={<ModuleLoading />}>
          <Radiology />
        </Suspense>
      )}

      {renderModule(
        'simulacoes',
        <Suspense fallback={<ModuleLoading />}>
          <Simulations />
        </Suspense>
      )}

      {renderModule(
        'planner',
        <Planner exams={exams} setExams={setExams} logs={pomodoroLogs} setLogs={setPomodoroLogs} />
      )}

      {renderModule('casos', <Cases />)}

      {renderModule(
        'ia',
        <Suspense fallback={<ModuleLoading />}>
          <StudyAI />
        </Suspense>
      )}
    </Layout>
  );
}
