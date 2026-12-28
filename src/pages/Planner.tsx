import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Play, Pause, RotateCcw, Plus, Trash2, CheckSquare, Square } from 'lucide-react';
import type { ExamPlan, PomodoroLog, Subject, SubjectId } from '../types';
import { formatLocalDateTime, todayISO } from '../lib/fsrs';
import { daysUntilISO, formatDateBR, parseISODate } from '../lib/format';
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

const PRESET_MINUTES = [15, 25, 50] as const;

export function Planner({
  exams,
  setExams,
  logs,
  setLogs,
  subjects,
  ...subjectManagementProps
}: PlannerProps) {
  // Pomodoro state: endsAt is an absolute timestamp so background-tab throttling
  // cannot make the timer drift; remaining seconds are always derived from the clock.
  const [pomMinutes, setPomMinutes] = useState(25);
  const [secondsLeft, setSecondsLeft] = useState(25 * 60);
  const [running, setRunning] = useState(false);
  const [endsAt, setEndsAt] = useState<number | null>(null);
  const [pomSubject, setPomSubject] = useState<SubjectId>('fisiologia');
  const [finishedNotice, setFinishedNotice] = useState(false);
  const completedEndsAtRef = useRef<number | null>(null);

  // New exam form
  const [newTitle, setNewTitle] = useState('');
  const [newDate, setNewDate] = useState(todayISO());
  const [newSubject, setNewSubject] = useState<SubjectId>('anatomia');
  const [newTopicsText, setNewTopicsText] = useState('');
  const [examError, setExamError] = useState('');

  const activePomSubject = subjects.some((subject) => subject.id === pomSubject)
    ? pomSubject
    : subjects.find((subject) => subject.id === 'fisiologia')?.id ?? subjects[0]?.id ?? '';
  const activeNewSubject = subjects.some((subject) => subject.id === newSubject)
    ? newSubject
    : subjects.find((subject) => subject.id === 'anatomia')?.id ?? subjects[0]?.id ?? '';

  useEffect(() => {
    if (!running || endsAt === null) return;

    const tick = () => {
      const remaining = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
      setSecondsLeft(remaining);
      if (remaining > 0) return;
      if (completedEndsAtRef.current === endsAt) return;
      completedEndsAtRef.current = endsAt;
      setRunning(false);
      setEndsAt(null);
      setFinishedNotice(true);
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
      const subjectName = subjects.find((subject) => subject.id === activePomSubject)?.name ?? 'estudo';
      if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
        try {
          new Notification('Pomodoro concluído', {
            body: `${pomMinutes} min de ${subjectName} registrados. Faça uma pausa.`,
          });
        } catch {
          // Some browsers block notifications outside a service worker; the inline notice remains.
        }
      }
    };

    tick();
    const id = window.setInterval(tick, 500);
    window.addEventListener('focus', tick);
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearInterval(id);
      window.removeEventListener('focus', tick);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [running, endsAt, pomMinutes, activePomSubject, subjects, setLogs]);

  const handleToggleTimer = () => {
    if (running && endsAt !== null) {
      const remaining = Math.max(0, Math.ceil((endsAt - Date.now()) / 1000));
      setSecondsLeft(remaining);
      setEndsAt(null);
      setRunning(false);
      return;
    }
    setFinishedNotice(false);
    const target = Date.now() + secondsLeft * 1000;
    completedEndsAtRef.current = null;
    setEndsAt(target);
    setRunning(true);
    if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
      Notification.requestPermission().catch(() => {});
    }
  };

  const handleSelectPreset = (minutes: number) => {
    if (running) return;
    setPomMinutes(minutes);
    setSecondsLeft(minutes * 60);
    setFinishedNotice(false);
  };

  const handleResetTimer = () => {
    setRunning(false);
    setEndsAt(null);
    setSecondsLeft(pomMinutes * 60);
    setFinishedNotice(false);
    completedEndsAtRef.current = null;
  };

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, '0');
  const secs = String(secondsLeft % 60).padStart(2, '0');
  const pomSubjectName =
    subjects.find((subject) => subject.id === activePomSubject)?.name ?? 'estudo';

  const handleAddExam = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) {
      setExamError('Informe um título para a prova ou bloco.');
      return;
    }
    if (!parseISODate(newDate)) {
      setExamError('Data inválida. Escolha uma data no formato correto.');
      return;
    }
    setExamError('');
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
      {
        id: `exam-${Date.now()}`,
        title: newTitle.trim(),
        subject: activeNewSubject,
        examDate: newDate,
        topics,
      },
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

  const deleteExam = (id: string, title: string) => {
    if (!confirm(`Excluir o plano de prova "${title}" e seus tópicos?`)) return;
    setExams((prev) => prev.filter((e) => e.id !== id));
  };

  const totalFocus = useMemo(() => logs.reduce((acc, l) => acc + l.minutes, 0), [logs]);
  const today = todayISO();

  return (
    <div>
      <ModuleHeader
        title="Planner & Pomodoro"
        description="Organize provas e tópicos por confiança com um timer Pomodoro etiquetado por disciplina."
        actions={<SubjectManager {...subjectManagementProps} subjects={subjects} />}
      />

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Pomodoro column */}
        <div className="space-y-4 lg:col-span-4">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="text-xs font-semibold uppercase tracking-wider text-teal-700 dark:text-teal-400">
              Timer de Foco
            </div>
            <div
              role="timer"
              aria-label="Tempo restante do Pomodoro"
              className="my-5 font-mono text-6xl font-bold tracking-tight text-slate-900 tabular-nums dark:text-white"
            >
              {mins}:{secs}
            </div>

            <div className="mb-4 flex justify-center gap-2" role="group" aria-label="Duração do Pomodoro">
              {PRESET_MINUTES.map((m) => (
                <button
                  type="button"
                  key={m}
                  onClick={() => handleSelectPreset(m)}
                  disabled={running}
                  aria-pressed={pomMinutes === m}
                  className={`min-h-9 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-60 ${
                    pomMinutes === m
                      ? 'bg-teal-700 text-white'
                      : 'bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                  }`}
                >
                  {m} min
                </button>
              ))}
            </div>

            <select
              aria-label="Disciplina do Pomodoro"
              value={activePomSubject}
              disabled={running}
              onChange={(e) => setPomSubject(e.target.value as SubjectId)}
              className="field mb-4 disabled:cursor-not-allowed disabled:opacity-70"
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
                onClick={handleToggleTimer}
                className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-teal-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 cursor-pointer"
              >
                {running ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                {running ? 'Pausar' : 'Iniciar'}
              </button>
              <button
                type="button"
                onClick={handleResetTimer}
                aria-label="Reiniciar timer"
                title="Reiniciar timer"
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-300 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            </div>

            <div
              role="status"
              aria-live="polite"
              className="mt-4 min-h-5 text-xs font-medium text-teal-700 dark:text-teal-400"
            >
              {finishedNotice
                ? `Sessão concluída e registrada (${pomMinutes} min de ${pomSubjectName}).`
                : ''}
            </div>

            <div className="mt-4 border-t border-slate-200 pt-4 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-400">
              Total acumulado:{' '}
              <strong className="text-slate-900 dark:text-white">{totalFocus} min</strong> ({logs.length}{' '}
              {logs.length === 1 ? 'sessão' : 'sessões'})
            </div>
          </div>

          <form
            onSubmit={handleAddExam}
            className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
          >
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Adicionar Prova / Bloco</h3>
            <input
              required
              aria-label="Título da prova ou bloco"
              placeholder="Ex.: P2 — Fisiologia Renal"
              value={newTitle}
              onChange={(e) => {
                setNewTitle(e.target.value);
                if (examError) setExamError('');
              }}
              className="field"
            />
            <div className="grid grid-cols-1 gap-2 min-[420px]:grid-cols-2">
              <select
                aria-label="Disciplina da prova"
                value={activeNewSubject}
                onChange={(e) => setNewSubject(e.target.value as SubjectId)}
                className="field"
              >
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              <input
                type="date"
                required
                aria-label="Data da prova"
                value={newDate}
                onChange={(e) => {
                  setNewDate(e.target.value);
                  if (examError) setExamError('');
                }}
                className="field"
              />
            </div>
            {examError && (
              <p role="alert" className="text-xs font-medium text-rose-700 dark:text-rose-300">
                {examError}
              </p>
            )}
            <textarea
              rows={3}
              aria-label="Tópicos da prova (um por linha)"
              placeholder="Tópicos (um por linha)"
              value={newTopicsText}
              onChange={(e) => setNewTopicsText(e.target.value)}
              className="field"
            />
            <button
              type="submit"
              className="inline-flex min-h-10 w-full items-center justify-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Criar Plano de Prova
            </button>
          </form>
        </div>

        {/* Exams list */}
        <div className="space-y-4 lg:col-span-8">
          {exams.length === 0 && (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center dark:border-slate-700 dark:bg-slate-900">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                Nenhum plano de prova ainda
              </h3>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                Cadastre uma prova ou bloco ao lado, adicione os tópicos e marque sua confiança em cada um.
              </p>
            </div>
          )}
          {exams.map((exam) => {
            const done = exam.topics.filter((t) => t.done).length;
            const pct = exam.topics.length ? Math.round((done / exam.topics.length) * 100) : 0;
            const diffDays = daysUntilISO(exam.examDate, today);
            const countdown =
              diffDays === null
                ? 'Data inválida'
                : diffDays > 0
                ? `em ${diffDays}d`
                : diffDays === 0
                ? 'Hoje'
                : 'Passou';
            return (
              <div
                key={exam.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="mb-3 flex items-start justify-between gap-3">
                  <div>
                    <div className="mb-1 flex flex-wrap items-center gap-2">
                      <SubjectBadge subject={exam.subject} subjects={subjects} />
                      <span className="text-xs font-semibold text-teal-700 dark:text-teal-400">
                        {formatDateBR(exam.examDate)} ({countdown})
                      </span>
                    </div>
                    <h3 className="font-bold text-slate-900 dark:text-white">{exam.title}</h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteExam(exam.id, exam.title)}
                    aria-label={`Excluir plano de prova: ${exam.title}`}
                    className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-700 dark:text-slate-400 dark:hover:bg-rose-950/40 dark:hover:text-rose-300 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <div
                  className="mb-4 h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800"
                  role="progressbar"
                  aria-label={`Tópicos concluídos de ${exam.title}`}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={pct}
                >
                  <div className="h-full rounded-full bg-teal-600 transition-all" style={{ width: `${pct}%` }} />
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
                        className="flex items-center justify-between gap-3 rounded-lg border border-slate-200/70 bg-slate-50 p-2.5 dark:border-slate-800 dark:bg-slate-950/50"
                      >
                        <button
                          type="button"
                          onClick={() => toggleTopic(exam.id, t.id)}
                          aria-pressed={t.done}
                          className="flex min-h-9 flex-1 items-center gap-2.5 rounded-md text-left cursor-pointer"
                        >
                          {t.done ? (
                            <CheckSquare className="h-4 w-4 shrink-0 text-teal-700 dark:text-teal-400" />
                          ) : (
                            <Square className="h-4 w-4 shrink-0 text-slate-500 dark:text-slate-400" />
                          )}
                          <span
                            className={`text-sm ${
                              t.done
                                ? 'text-slate-500 line-through dark:text-slate-400'
                                : 'text-slate-800 dark:text-slate-200'
                            }`}
                          >
                            {t.name}
                          </span>
                        </button>
                        <button
                          type="button"
                          onClick={() => cycleConfidence(exam.id, t.id)}
                          aria-label={`Confiança em ${t.name}: ${t.confidence}. Clique para alternar.`}
                          title="Clique para alternar nível de confiança"
                          className={`min-h-8 shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold cursor-pointer ${confCls}`}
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
