import React, { useEffect, useRef, useState } from 'react';
import { Play, Pause, RotateCcw, Plus, Trash2, CheckSquare, Square } from 'lucide-react';
import type { ExamPlan, PomodoroLog, Subject, SubjectId } from '../types';
import { formatLocalDateTime, todayISO } from '../lib/fsrs';
import { ModuleHeader } from '../components/ModuleHeader';
import { SubjectBadge } from '../components/SubjectBadge';
import { SubjectManager, type SubjectManagementProps } from '../components/SubjectManager';

interface PlannerProps extends SubjectManagementProps {
  exams: ExamPlan[];
  setExams: React.Dispatch<React.SetStateAction<ExamPlan[]>>;
  logs: PomodoroLog[];
  setLogs: React.Dispatch<React.SetStateAction<PomodoroLog[]>>;
  subjects: Subject[];
}

export function Planner({
  exams,
  setExams,
  logs,
  setLogs,
  subjects,
  ...subjectManagementProps
}: PlannerProps) {
  // Pomodoro state
  const [pomMinutes, setPomMinutes] = useState(25);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [pomSubject, setPomSubject] = useState<SubjectId>('fisiologia');

  // New exam form
  const [newTitle, setNewTitle] = useState('');
  const [newDate, setNewDate] = useState(todayISO());
  const [newSubject, setNewSubject] = useState<SubjectId>('anatomia');
  const [newTopicsText, setNewTopicsText] = useState('');

  const completionHandledRef = useRef(false);

  const activePomSubject = subjects.some((subject) => subject.id === pomSubject)
    ? pomSubject
    : subjects.find((subject) => subject.id === 'fisiologia')?.id ?? subjects[0]?.id ?? '';
  const activeNewSubject = subjects.some((subject) => subject.id === newSubject)
    ? newSubject
    : subjects.find((subject) => subject.id === 'anatomia')?.id ?? subjects[0]?.id ?? '';

  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [running]);

  // Completion runs in an effect (not inside the state updater) to avoid
  // duplicate logs under React StrictMode.
  useEffect(() => {
    if (!running) {
      completionHandledRef.current = false;
      return;
    }
    if (secondsLeft !== 0 || completionHandledRef.current) return;
    completionHandledRef.current = true;
    setRunning(false);
    setLogs((old) => [
      {
        id: `pom-${Date.now()}`,
        subject: activePomSubject,
        minutes: pomMinutes,
        completedAt: formatLocalDateTime(new Date()),
      },
      ...old,
    ]);
    setSecondsLeft(pomMinutes * 60);
  }, [running, secondsLeft, pomMinutes, activePomSubject, setLogs]);

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');

  const handleAddExam = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const topics = newTopicsText
      .split('\n')
      .map((t) => t.trim())
      .filter(Boolean)
      .map((name, i) => ({
        id: `t-${Date.now()}-${i}`,
        name,
        confidence: 'baixa' as const,
        done: false,
      }));
    setExams((prev) => [
      { id: `exam-${Date.now()}`, title: newTitle.trim(), subject: activeNewSubject, examDate: newDate, topics },
      ...prev,
    ]);
    setNewTitle('');
    setNewTopicsText('');
  };

  const toggleTopic = (examId: string, topicId: string) => {
    setExams((prev) =>
      prev.map((ex) =>
        ex.id !== examId
          ? ex
          : {
              ...ex,
              topics: ex.topics.map((t) => (t.id === topicId ? { ...t, done: !t.done } : t)),
            }
      )
    );
  };

  const cycleConfidence = (examId: string, topicId: string) => {
    const order: ('baixa' | 'media' | 'alta')[] = ['baixa', 'media', 'alta'];
    setExams((prev) =>
      prev.map((ex) =>
        ex.id !== examId
          ? ex
          : {
              ...ex,
              topics: ex.topics.map((t) =>
                t.id === topicId
                  ? { ...t, confidence: order[(order.indexOf(t.confidence) + 1) % 3] }
                  : t
              ),
            }
      )
    );
  };

  const deleteExam = (id: string) => {
    setExams((prev) => prev.filter((e) => e.id !== id));
  };

  const totalFocus = logs.reduce((acc, l) => acc + l.minutes, 0);

  return (
    <div>
      <ModuleHeader
        title="Planner & Pomodoro"
        description="Organize provas e tópicos por confiança com timer Pomodoro etiquetado (inspirado em study-revision-planner e Tomato)."
        actions={<SubjectManager {...subjectManagementProps} subjects={subjects} />}
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Pomodoro column */}
        <div className="lg:col-span-4 space-y-4">
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 text-center shadow-sm">
            <div className="text-xs font-semibold uppercase tracking-wider text-teal-600 dark:text-teal-400">
              Timer de Foco
            </div>
            <div className="text-6xl font-bold font-mono tracking-tight my-5 text-slate-900 dark:text-white">
              {mins}:{secs}
            </div>

            <div className="flex justify-center gap-2 mb-4">
              {[15, 25, 50].map((m) => (
                <button
                  type="button"
                  key={m}
                  onClick={() => {
                    setRunning(false);
                    setPomMinutes(m);
                    setSecondsLeft(m * 60);
                  }}
                  className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                    pomMinutes === m
                      ? 'bg-teal-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {m} min
                </button>
              ))}
            </div>

            <select
              aria-label="Disciplina do Pomodoro"
              value={activePomSubject}
              onChange={(e) => setPomSubject(e.target.value as SubjectId)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm mb-4"
            >
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  Disciplina: {s.name}
                </option>
              ))}
            </select>

            <div className="flex justify-center gap-2">
              <button
                type="button"
                onClick={() => setRunning((r) => !r)}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-semibold text-sm cursor-pointer"
              >
                {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                {running ? 'Pausar' : 'Iniciar'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setRunning(false);
                  setSecondsLeft(pomMinutes * 60);
                }}
                aria-label="Reiniciar timer"
                title="Reiniciar timer"
                className="p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-5 pt-4 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500">
              Total acumulado: <strong className="text-slate-900 dark:text-white">{totalFocus} min</strong> ({logs.length} sessões)
            </div>
          </div>

          <form
            onSubmit={handleAddExam}
            className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-3"
          >
            <h3 className="font-semibold text-sm text-slate-900 dark:text-white">Adicionar Prova / Bloco</h3>
            <input
              required
              aria-label="Título da prova ou bloco"
              placeholder="Ex.: P2 — Fisiologia Renal"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                aria-label="Disciplina da prova"
                value={activeNewSubject}
                onChange={(e) => setNewSubject(e.target.value as SubjectId)}
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs"
              >
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              <input
                type="date"
                aria-label="Data da prova"
                value={newDate}
                onChange={(e) => setNewDate(e.target.value)}
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs"
              />
            </div>
            <textarea
              rows={3}
              aria-label="Tópicos da prova (um por linha)"
              placeholder="Tópicos (um por linha)"
              value={newTopicsText}
              onChange={(e) => setNewTopicsText(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
            />
            <button
              type="submit"
              className="w-full py-2 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Criar Plano de Prova
            </button>
          </form>
        </div>

        {/* Exams list */}
        <div className="lg:col-span-8 space-y-4">
          {exams.map((exam) => {
            const done = exam.topics.filter((t) => t.done).length;
            const pct = exam.topics.length ? Math.round((done / exam.topics.length) * 100) : 0;
            const diffDays = Math.ceil(
              (new Date(exam.examDate + 'T00:00:00').getTime() -
                new Date(todayISO() + 'T00:00:00').getTime()) /
                86400000
            );
            return (
              <div
                key={exam.id}
                className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5"
              >
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <SubjectBadge subject={exam.subject} subjects={subjects} />
                      <span className="text-xs font-semibold text-teal-600 dark:text-teal-400">
                        {exam.examDate} ({diffDays > 0 ? `em ${diffDays}d` : diffDays === 0 ? 'Hoje' : 'Passou'})
                      </span>
                    </div>
                    <h3 className="font-bold text-slate-900 dark:text-white">{exam.title}</h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteExam(exam.id)}
                    aria-label="Excluir plano de prova"
                    className="p-1.5 text-slate-400 hover:text-rose-500 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="h-2 w-full bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden mb-4">
                  <div className="h-full bg-teal-500 transition-all" style={{ width: `${pct}%` }} />
                </div>

                <div className="space-y-2">
                  {exam.topics.map((t) => {
                    const confCls =
                      t.confidence === 'alta'
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                        : t.confidence === 'media'
                        ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                        : 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300';
                    return (
                      <div
                        key={t.id}
                        className="flex items-center justify-between gap-3 p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950/50 border border-slate-200/70 dark:border-slate-800"
                      >
                        <button
                          type="button"
                          onClick={() => toggleTopic(exam.id, t.id)}
                          className="flex items-center gap-2.5 text-left flex-1 cursor-pointer"
                        >
                          {t.done ? (
                            <CheckSquare className="w-4 h-4 text-teal-600 shrink-0" />
                          ) : (
                            <Square className="w-4 h-4 text-slate-400 shrink-0" />
                          )}
                          <span
                            className={`text-sm ${
                              t.done ? 'line-through text-slate-400' : 'text-slate-800 dark:text-slate-200'
                            }`}
                          >
                            {t.name}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => cycleConfidence(exam.id, t.id)}
                          className={`text-[11px] px-2 py-0.5 rounded-full font-semibold cursor-pointer ${confCls}`}
                          title="Clique para alternar nível de confiança"
                        >
                          Confiança: {t.confidence}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
