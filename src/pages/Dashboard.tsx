import { useState } from 'react';
import {
  Layers,
  ListChecks,
  BookOpen,
  CalendarClock,
  CalendarDays,
  Box,
  Scan,
  Calculator,
  Activity,
  Stethoscope,
  Sparkles,
  ArrowRight,
  Clock,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import type {
  CornellNote,
  ExamPlan,
  Flashcard,
  ModuleId,
  PomodoroLog,
  Question,
  QuestionAttempt,
  Subject,
  SubjectId,
} from '../types';
import { formatLocalISO, isDueToday, todayISO } from '../lib/fsrs';
import { getLatestAttempts, getSubjectProgress } from '../lib/progress';
import { getSubject } from '../data/subjects';
import { SubjectManager, type SubjectManagementProps } from '../components/SubjectManager';

interface DashboardProps {
  onNavigate: (id: ModuleId) => void;
  onPracticeSubject: (subject: SubjectId) => void;
  onReviewSubject: (subject: SubjectId) => void;
  onReviewAll: () => void;
  flashcards: Flashcard[];
  questions: Question[];
  attempts: QuestionAttempt[];
  notes: CornellNote[];
  subjects: Subject[];
  subjectManagementProps: SubjectManagementProps;
  exams: ExamPlan[];
  pomodoroLogs: PomodoroLog[];
  cloudSyncEnabled: boolean;
  examplesActive: boolean;
  onLoadExamples: () => void;
  onClearExamples: () => void;
}

export function Dashboard({
  onNavigate,
  onPracticeSubject,
  onReviewSubject,
  onReviewAll,
  flashcards,
  questions,
  attempts,
  notes,
  subjects,
  subjectManagementProps,
  exams,
  pomodoroLogs,
  cloudSyncEnabled,
  examplesActive,
  onLoadExamples,
  onClearExamples,
}: DashboardProps) {
  const [onboardingDismissed, setOnboardingDismissed] = useState(false);

  const dueCards = flashcards.filter(isDueToday).length;

  const latestAttempts = getLatestAttempts(attempts, new Set(questions.map((q) => q.id)));
  const answeredCount = latestAttempts.size;
  const correctCount = [...latestAttempts.values()].filter((a) => a.isCorrect).length;
  const wrongCount = answeredCount - correctCount;
  const accuracy = answeredCount > 0 ? Math.round((correctCount / answeredCount) * 100) : 0;
  const subjectProgress = getSubjectProgress(subjects, questions, attempts, flashcards, notes);

  const today = todayISO();
  const focusMinutesToday = pomodoroLogs
    .filter((l) => formatLocalISO(new Date(l.completedAt)) === today)
    .reduce((acc, l) => acc + l.minutes, 0);

  const upcomingExams = exams
    .filter((exam) => exam.examDate >= today)
    .sort((a, b) => a.examDate.localeCompare(b.examDate))
    .slice(0, 3);

  const daysUntil = (dateStr: string) => {
    const diff =
      (new Date(dateStr + 'T00:00:00').getTime() - new Date(today + 'T00:00:00').getTime()) /
      86400000;
    return Math.ceil(diff);
  };

  const shortcuts: { id: ModuleId; title: string; desc: string; icon: typeof Layers; color: string }[] = [
    { id: 'flashcards', title: 'Flashcards (FSRS)', desc: 'Revisão espaçada diária', icon: Layers, color: 'text-teal-600 bg-teal-50 dark:bg-teal-950/60 dark:text-teal-400' },
    { id: 'qbank', title: 'Banco de Questões', desc: 'Tutor e caderno de erros', icon: ListChecks, color: 'text-blue-600 bg-blue-50 dark:bg-blue-950/60 dark:text-blue-400' },
    { id: 'anatomia', title: 'Anatomia 3D', desc: 'Explorador interativo de sistemas', icon: Box, color: 'text-rose-600 bg-rose-50 dark:bg-rose-950/60 dark:text-rose-400' },
    { id: 'radiologia', title: 'Radioanatomia', desc: 'RX e TC esquemáticos + quiz', icon: Scan, color: 'text-indigo-600 bg-indigo-50 dark:bg-indigo-950/60 dark:text-indigo-400' },
    { id: 'calculadoras', title: 'Calculadoras', desc: 'Fórmulas e referências rápidas', icon: Calculator, color: 'text-amber-600 bg-amber-50 dark:bg-amber-950/60 dark:text-amber-400' },
    { id: 'simulacoes', title: 'Simulador PK/PD', desc: 'Curva concentração × tempo', icon: Activity, color: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/60 dark:text-emerald-400' },
    { id: 'notas', title: 'Notas Cornell', desc: 'Markdown + modo active recall', icon: BookOpen, color: 'text-purple-600 bg-purple-50 dark:bg-purple-950/60 dark:text-purple-400' },
    { id: 'planner', title: 'Planner & Pomodoro', desc: 'Provas, metas e foco', icon: CalendarClock, color: 'text-cyan-600 bg-cyan-50 dark:bg-cyan-950/60 dark:text-cyan-400' },
    { id: 'agenda', title: 'Agenda Acadêmica', desc: 'Atividades, provas e trabalhos', icon: CalendarDays, color: 'text-violet-600 bg-violet-50 dark:bg-violet-950/60 dark:text-violet-400' },
    { id: 'casos', title: 'Casos Clínicos', desc: 'Raciocínio fisiopatológico', icon: Stethoscope, color: 'text-red-600 bg-red-50 dark:bg-red-950/60 dark:text-red-400' },
    { id: 'ia', title: 'Estudo com IA', desc: 'Em breve · slot reservado', icon: Sparkles, color: 'text-violet-600 bg-violet-50 dark:bg-violet-950/60 dark:text-violet-400' },
  ];

  const onboardingSteps = [
    {
      title: 'Responder 1 questão',
      desc: `${questions.length} questões do ciclo básico e das aulas UFRB`,
      done: answeredCount > 0,
      onClick: () => onNavigate('qbank'),
    },
    {
      title: 'Criar 1 flashcard',
      desc: 'Monte seu próprio baralho de revisão espaçada',
      done: flashcards.length > 0,
      onClick: () => onNavigate('flashcards'),
    },
    {
      title: 'Cadastrar 1 prova',
      desc: 'Organize tópicos e confiança no Planner',
      done: exams.length > 0,
      onClick: () => onNavigate('planner'),
    },
  ];
  const showOnboarding =
    !examplesActive && !onboardingDismissed && onboardingSteps.some((step) => !step.done);

  return (
    <div className="space-y-6">
      <div className="rounded-2xl bg-gradient-to-br from-teal-600 to-cyan-700 text-white p-6 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <p className="text-teal-100 text-xs font-semibold uppercase tracking-wider">
              Painel do Ciclo Básico · Brasil
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold mt-1">
              Bem-vindo ao MedBasic Hub
            </h2>
            <p className="text-teal-50/90 text-sm mt-1 max-w-2xl">
              Flashcards, banco de questões, notas Cornell e ferramentas de apoio ao ciclo básico —{' '}
              {cloudSyncEnabled
                ? 'seus dados sincronizados com sua conta.'
                : 'tudo salvo apenas neste navegador.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onReviewAll}
            className="shrink-0 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white text-teal-800 font-semibold text-sm hover:bg-teal-50 transition-colors cursor-pointer"
          >
            {dueCards > 0 ? `Revisar agora (${dueCards})` : 'Abrir flashcards'}
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {examplesActive && (
        <div className="rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/30 p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-900 dark:text-amber-200">
          <span>
            <strong>Dados de exemplo carregados.</strong> Eles contam nas métricas até você removê-los.
          </span>
          <button
            type="button"
            onClick={onClearExamples}
            className="font-semibold underline underline-offset-2 cursor-pointer"
          >
            Remover dados de exemplo
          </button>
        </div>
      )}

      {showOnboarding && (
        <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <div className="flex items-start justify-between gap-3 mb-3">
            <div>
              <h3 className="font-semibold text-slate-900 dark:text-white">Primeiros passos</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Você começa com os dados zerados. Faça no seu ritmo —{' '}
                {cloudSyncEnabled
                  ? 'seus dados ficam sincronizados com sua conta.'
                  : 'tudo fica salvo só neste navegador.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOnboardingDismissed(true)}
              className="text-xs text-slate-500 hover:text-slate-700 dark:hover:text-slate-300 cursor-pointer shrink-0"
            >
              Agora não
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
            {onboardingSteps.map((step, index) => (
              <button
                key={step.title}
                type="button"
                onClick={step.onClick}
                className={`text-left p-3 rounded-xl border transition-colors cursor-pointer ${
                  step.done
                    ? 'border-teal-200 dark:border-teal-900 bg-teal-50/60 dark:bg-teal-950/30'
                    : 'border-slate-200 dark:border-slate-800 hover:border-teal-400 dark:hover:border-teal-600'
                }`}
              >
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
                  {step.done ? (
                    <CheckCircle2 className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" />
                  ) : (
                    <span className="w-5 h-5 rounded-full border border-slate-300 dark:border-slate-700 text-xs flex items-center justify-center text-slate-500 shrink-0">
                      {index + 1}
                    </span>
                  )}
                  {step.title}
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                  {step.done ? 'Concluído' : step.desc}
                </p>
              </button>
            ))}
          </div>
          <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>
              Quer só explorar antes? Carregue flashcards, notas e um plano de exemplo (dá para remover depois).
            </span>
            <button
              type="button"
              onClick={onLoadExamples}
              className="font-medium text-teal-700 dark:text-teal-400 hover:underline cursor-pointer"
            >
              Carregar dados de exemplo
            </button>
          </div>
        </section>
      )}

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={onReviewAll}
          className="text-left rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 hover:border-teal-400 dark:hover:border-teal-600 transition-colors cursor-pointer"
        >
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Cards para hoje</div>
          <div className="text-2xl font-bold mt-1 text-teal-600 dark:text-teal-400">{dueCards}</div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">de {flashcards.length} no total</div>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('qbank')}
          className="text-left rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 hover:border-teal-400 dark:hover:border-teal-600 transition-colors cursor-pointer"
        >
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Aproveitamento QBank</div>
          <div className="text-2xl font-bold mt-1 text-blue-600 dark:text-blue-400">{accuracy}%</div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            {answeredCount} de {questions.length} questões · {wrongCount} para revisar
          </div>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('planner')}
          className="text-left rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 hover:border-teal-400 dark:hover:border-teal-600 transition-colors cursor-pointer"
        >
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Foco hoje</div>
          <div className="text-2xl font-bold mt-1 text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
            <Clock className="w-5 h-5" />
            {focusMinutesToday} min
          </div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">Pomodoro registrado</div>
        </button>
        <button
          type="button"
          onClick={() => onNavigate('notas')}
          className="text-left rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 hover:border-teal-400 dark:hover:border-teal-600 transition-colors cursor-pointer"
        >
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Notas Cornell</div>
          <div className="text-2xl font-bold mt-1 text-purple-600 dark:text-purple-400">{notes.length}</div>
          <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
            {cloudSyncEnabled ? 'Sincronizadas na conta' : 'Salvas localmente'}
          </div>
        </button>
      </div>

      {/* Progress by subject */}
      <section className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-1">
          <h3 className="font-semibold text-slate-900 dark:text-white">Progresso por disciplina</h3>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Aproveitamento pelo último attempt de cada questão
            </span>
            <SubjectManager {...subjectManagementProps} subjects={subjects} />
          </div>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-3">
          Veja cobertura do banco, acertos e flashcards pendentes para decidir onde focar.
        </p>
        <ul className="divide-y divide-slate-100 dark:divide-slate-800">
          {subjectProgress.map((row) => {
            const subject = getSubject(row.subject, subjects);
            const pct =
              row.totalQuestions > 0 ? Math.round((row.answeredQuestions / row.totalQuestions) * 100) : 0;
            return (
              <li key={row.subject} className="py-3 flex flex-col sm:flex-row sm:items-center gap-2 sm:gap-4">
                <div className="sm:w-32 shrink-0 flex items-center gap-2">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: subject.accentHex }}
                    aria-hidden="true"
                  />
                  <span className="text-sm font-semibold text-slate-900 dark:text-white">
                    {subject.name}
                  </span>
                </div>
                <div className="flex-1 min-w-0">
                  {row.totalQuestions > 0 ? (
                    <>
                      <div className="flex items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
                        <span>
                          {row.answeredQuestions}/{row.totalQuestions} questões respondidas
                        </span>
                        <span className="font-medium">
                          {row.accuracy !== null ? `${row.accuracy}% de acerto` : 'Sem respostas'}
                        </span>
                      </div>
                      <div
                        className="mt-1.5 h-1.5 w-full bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden"
                        role="progressbar"
                        aria-label={`Questões respondidas de ${subject.name}`}
                        aria-valuemin={0}
                        aria-valuemax={row.totalQuestions}
                        aria-valuenow={row.answeredQuestions}
                      >
                        <div
                          className="h-full bg-teal-600 dark:bg-teal-500 rounded-full"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </>
                  ) : (
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      Sem questões no banco
                    </span>
                  )}
                  {row.totalCards > 0 && (
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                      Flashcards: {row.dueCards > 0 ? `${row.dueCards} para hoje` : 'em dia'} ·{' '}
                      {row.totalCards} no total
                    </div>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {row.totalQuestions > 0 && (
                    <button
                      type="button"
                      onClick={() => onPracticeSubject(row.subject)}
                      className="px-2.5 py-1.5 rounded-lg text-xs font-medium border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-teal-400 hover:text-teal-700 dark:hover:text-teal-300 cursor-pointer"
                    >
                      Questões
                    </button>
                  )}
                  {row.dueCards > 0 && (
                    <button
                      type="button"
                      onClick={() => onReviewSubject(row.subject)}
                      className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-teal-700 hover:bg-teal-800 text-white cursor-pointer"
                    >
                      Revisar {row.dueCards} {row.dueCards === 1 ? 'card' : 'cards'}
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      {/* Upcoming exams */}
      {upcomingExams.length === 0 && (
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 flex items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
          <span>Nenhuma prova futura cadastrada.</span>
          <button
            type="button"
            onClick={() => onNavigate('planner')}
            className="font-medium text-teal-600 dark:text-teal-400 hover:underline cursor-pointer"
          >
            Cadastrar no Planner →
          </button>
        </div>
      )}
      {upcomingExams.length > 0 && (
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-teal-600" />
              Próximas provas
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('planner')}
              className="text-xs font-medium text-teal-600 dark:text-teal-400 hover:underline cursor-pointer"
            >
              Ver planner →
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {upcomingExams.map((exam) => {
              const s = getSubject(exam.subject, subjects);
              const d = daysUntil(exam.examDate);
              const done = exam.topics.filter((t) => t.done).length;
              const pct = exam.topics.length ? Math.round((done / exam.topics.length) * 100) : 0;
              return (
                <div
                  key={exam.id}
                  className="p-3.5 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50"
                >
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${s.color}`}>
                      {s.name}
                    </span>
                    <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                      {d > 0 ? `em ${d}d` : d === 0 ? 'Hoje!' : 'Passou'}
                    </span>
                  </div>
                  <div className="text-sm font-semibold text-slate-900 dark:text-white line-clamp-1">
                    {exam.title}
                  </div>
                  <div className="mt-2 h-1.5 w-full bg-slate-200 dark:bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-teal-500 rounded-full transition-all"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                    {done}/{exam.topics.length} tópicos concluídos ({pct}%)
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* All modules grid */}
      <div>
        <h3 className="font-semibold text-slate-900 dark:text-white mb-3">Módulos</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3">
          {shortcuts.map((item) => {
            const Icon = item.icon;
            return (
              <button
                type="button"
                key={item.id}
                onClick={() => onNavigate(item.id)}
                className="text-left p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-teal-400 dark:hover:border-teal-600 hover:shadow-sm transition-all group cursor-pointer"
              >
                <div className={`w-9 h-9 rounded-lg flex items-center justify-center mb-3 ${item.color}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <div className="font-semibold text-sm text-slate-900 dark:text-white group-hover:text-teal-600 dark:group-hover:text-teal-400">
                  {item.title}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{item.desc}</div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
