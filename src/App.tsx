import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { Layout } from './components/Layout';
import { Dashboard } from './pages/Dashboard';
import { Flashcards } from './pages/Flashcards';
import { Agenda } from './pages/Agenda';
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
import { AGENDA_REMINDER_LABELS, getDueAgendaReminders } from './lib/agenda';
import type {
  AgendaItem,
  CornellNote,
  ExamPlan,
  Flashcard,
  ModuleId,
  NoteFolder,
  PomodoroLog,
  Question,
  QuestionAttempt,
  Subject,
  AgendaReminderId,
  SubjectId,
} from './types';

import { appendMissingExamples, EXAMPLE_DATA, EXAMPLE_IDS, hasExampleData } from './data/examples';
import { BUILT_IN_QUESTIONS, mergeBuiltInQuestions } from './data/questions';
import { DEFAULT_SUBJECTS } from './data/subjects';
import type { SubjectManagementProps } from './components/SubjectManager';

type SubjectModuleId = 'flashcards' | 'qbank';
interface SubjectFocusRequest {
  id: number;
  subject: SubjectId | null;
}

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
  const [flashcardFocusRequest, setFlashcardFocusRequest] = useState<SubjectFocusRequest | null>(null);
  const [qbankFocusRequest, setQbankFocusRequest] = useState<SubjectFocusRequest | null>(null);
  const subjectFocusRequestId = useRef(0);

  // Persisted app data
  const [subjects, setSubjects] = useLocalStorageState<Subject[]>('subjects', DEFAULT_SUBJECTS);
  const [flashcards, setFlashcards] = useLocalStorageState<Flashcard[]>('flashcards', []);
  const [questions, setQuestions] = useLocalStorageState<Question[]>('questions', BUILT_IN_QUESTIONS);
  const [attempts, setAttempts] = useLocalStorageState<QuestionAttempt[]>('attempts', []);

  // When new built-in questions are shipped, add only the missing ones to older saves.
  useEffect(() => {
    setQuestions((prev) => mergeBuiltInQuestions(prev));
  }, [setQuestions]);
  const [notes, setNotes] = useLocalStorageState<CornellNote[]>('notes', []);
  const [noteFolders, setNoteFolders] = useLocalStorageState<NoteFolder[]>('note_folders', []);
  const [exams, setExams] = useLocalStorageState<ExamPlan[]>('exams', []);
  const [pomodoroLogs, setPomodoroLogs] = useLocalStorageState<PomodoroLog[]>('pomodoro_logs', []);
  const [agendaItems, setAgendaItems] = useLocalStorageState<AgendaItem[]>('agenda_items', []);
  const notifiedAgendaReminders = useRef(new Set<string>());

  const handleDeleteSubjectContents = (
    subjectId: SubjectId,
    keepContents: boolean,
    destinationSubjectId: SubjectId | null
  ) => {
    const relatedQuestionIds = new Set(
      questions.filter((question) => question.subject === subjectId).map((question) => question.id)
    );

    if (keepContents) {
      if (!destinationSubjectId) {
        throw new Error('A destination subject is required when keeping subject contents.');
      }
      setFlashcards((current) =>
        current.map((card) =>
          card.subject === subjectId ? { ...card, subject: destinationSubjectId } : card
        )
      );
      setQuestions((current) =>
        current.map((question) =>
          question.subject === subjectId
            ? { ...question, subject: destinationSubjectId }
            : question
        )
      );
      setNotes((current) =>
        current.map((note) =>
          note.subject === subjectId ? { ...note, subject: destinationSubjectId } : note
        )
      );
      setNoteFolders((current) =>
        current.map((folder) =>
          folder.subject === subjectId ? { ...folder, subject: destinationSubjectId } : folder
        )
      );
      setExams((current) =>
        current.map((exam) =>
          exam.subject === subjectId ? { ...exam, subject: destinationSubjectId } : exam
        )
      );
      setPomodoroLogs((current) =>
        current.map((log) =>
          log.subject === subjectId ? { ...log, subject: destinationSubjectId } : log
        )
      );
      return;
    }

    setFlashcards((current) => current.filter((card) => card.subject !== subjectId));
    setQuestions((current) => current.filter((question) => question.subject !== subjectId));
    setAttempts((current) =>
      current.filter((attempt) => !relatedQuestionIds.has(attempt.questionId))
    );
    setNotes((current) => current.filter((note) => note.subject !== subjectId));
    setNoteFolders((current) => current.filter((folder) => folder.subject !== subjectId));
    setExams((current) => current.filter((exam) => exam.subject !== subjectId));
    setPomodoroLogs((current) => current.filter((log) => log.subject !== subjectId));
  };

  const subjectContentCounts = subjects.reduce<Record<SubjectId, number>>((counts, subject) => {
    counts[subject.id] =
      flashcards.filter((card) => card.subject === subject.id).length +
      questions.filter((question) => question.subject === subject.id).length +
      notes.filter((note) => note.subject === subject.id).length +
      noteFolders.filter((folder) => folder.subject === subject.id).length +
      exams.filter((exam) => exam.subject === subject.id).length +
      pomodoroLogs.filter((log) => log.subject === subject.id).length;
    return counts;
  }, {});
  const subjectManagementProps: SubjectManagementProps = {
    subjects,
    setSubjects,
    subjectContentCounts,
    onDeleteSubject: handleDeleteSubjectContents,
  };

  useEffect(() => {
    const notifyDueItems = () => {
      if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;

      const delivered = new Map<string, AgendaReminderId[]>();
      const now = new Date();
      for (const item of agendaItems) {
        for (const reminder of getDueAgendaReminders(item, now)) {
          const reminderKey = `${item.id}:${reminder}`;
          if (notifiedAgendaReminders.current.has(reminderKey)) continue;
          new Notification(item.title, {
            body: `Lembrete: ${AGENDA_REMINDER_LABELS[reminder]}.`,
            tag: `medbasic-${reminderKey}`,
          });
          notifiedAgendaReminders.current.add(reminderKey);
          delivered.set(item.id, [...(delivered.get(item.id) ?? []), reminder]);
        }
      }

      if (delivered.size === 0) return;
      setAgendaItems((current) =>
        current.map((item) => {
          const newReminders = delivered.get(item.id);
          return newReminders
            ? { ...item, remindersSent: [...new Set([...item.remindersSent, ...newReminders])] }
            : item;
        })
      );
    };

    const onVisibilityChange = () => {
      if (!document.hidden) notifyDueItems();
    };

    notifyDueItems();
    const intervalId = window.setInterval(notifyDueItems, 30_000);
    window.addEventListener('focus', notifyDueItems);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('focus', notifyDueItems);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [agendaItems, setAgendaItems]);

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

  const focusSubjectModule = (module: SubjectModuleId, subject: SubjectId | null) => {
    subjectFocusRequestId.current += 1;
    const request = { id: subjectFocusRequestId.current, subject };
    if (module === 'flashcards') setFlashcardFocusRequest(request);
    else setQbankFocusRequest(request);
    handleSelect(module);
  };

  const loadExamples = () => {
    setFlashcards((current) => appendMissingExamples(current, EXAMPLE_DATA.flashcards));
    setNotes((current) => appendMissingExamples(current, EXAMPLE_DATA.notes));
    setExams((current) => appendMissingExamples(current, EXAMPLE_DATA.exams));
    setPomodoroLogs((current) => appendMissingExamples(current, EXAMPLE_DATA.pomodoroLogs));
  };

  const clearExamples = () => {
    setFlashcards((current) => current.filter((item) => !EXAMPLE_IDS.flashcards.has(item.id)));
    setNotes((current) => current.filter((item) => !EXAMPLE_IDS.notes.has(item.id)));
    setExams((current) => current.filter((item) => !EXAMPLE_IDS.exams.has(item.id)));
    setPomodoroLogs((current) => current.filter((item) => !EXAMPLE_IDS.pomodoroLogs.has(item.id)));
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
          onPracticeSubject={(subject) => focusSubjectModule('qbank', subject)}
          onReviewSubject={(subject) => focusSubjectModule('flashcards', subject)}
          onReviewAll={() => focusSubjectModule('flashcards', null)}
          flashcards={flashcards}
          questions={questions}
          attempts={attempts}
          notes={notes}
          subjects={subjects}
          subjectManagementProps={subjectManagementProps}
          exams={exams}
          pomodoroLogs={pomodoroLogs}
          examplesActive={hasExampleData({ flashcards, notes, exams, pomodoroLogs })}
          onLoadExamples={loadExamples}
          onClearExamples={clearExamples}
        />
      )}

      {renderModule(
        'flashcards',
        <Flashcards
          key={flashcardFocusRequest?.id}
          {...subjectManagementProps}
          cards={flashcards}
          setCards={setFlashcards}
          initialSubject={flashcardFocusRequest?.subject}
        />
      )}

      {renderModule(
        'qbank',
        <QBank
          key={qbankFocusRequest?.id}
          {...subjectManagementProps}
          questions={questions}
          setQuestions={setQuestions}
          attempts={attempts}
          setAttempts={setAttempts}
          initialSubject={qbankFocusRequest?.subject}
        />
      )}

      {renderModule(
        'anatomia',
        <Suspense fallback={<ModuleLoading />}>
          <Anatomy3D />
        </Suspense>
      )}

      {renderModule('calculadoras', <Calculators />)}

      {renderModule(
        'notas',
        <Notes
          {...subjectManagementProps}
          notes={notes}
          setNotes={setNotes}
          folders={noteFolders}
          setFolders={setNoteFolders}
          isActive={active === 'notas'}
        />
      )}

      {renderModule('agenda', <Agenda items={agendaItems} setItems={setAgendaItems} />)}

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
        <Planner
          {...subjectManagementProps}
          exams={exams}
          setExams={setExams}
          logs={pomodoroLogs}
          setLogs={setPomodoroLogs}
        />
      )}

      {renderModule('casos', <Cases subjects={subjects} />)}

      {renderModule(
        'ia',
        <Suspense fallback={<ModuleLoading />}>
          <StudyAI />
        </Suspense>
      )}
    </Layout>
  );
}
