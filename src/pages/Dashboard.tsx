import {
  Layers,
  ListChecks,
  BookOpen,
  CalendarClock,
  Box,
  Scan,
  Calculator,
  Activity,
  Stethoscope,
  Sparkles,
  ArrowRight,
  Clock,
  AlertCircle,
} from 'lucide-react';
import type { ExamPlan, Flashcard, ModuleId, PomodoroLog, QuestionAttempt } from '../types';
import { formatLocalISO, isDueToday, todayISO } from '../lib/fsrs';
import { getSubject } from '../data/subjects';

interface DashboardProps {
  onNavigate: (id: ModuleId) => void;
  flashcards: Flashcard[];
  attempts: QuestionAttempt[];
  notesCount: number;
  exams: ExamPlan[];
  pomodoroLogs: PomodoroLog[];
}

export function Dashboard({
  onNavigate,
  flashcards,
  attempts,
  notesCount,
  exams,
  pomodoroLogs,
}: DashboardProps) {
  const dueCards = flashcards.filter(isDueToday).length;
  const totalAttempts = attempts.length;
  const correctAttempts = attempts.filter((a) => a.isCorrect).length;
  const accuracy = totalAttempts > 0 ? Math.round((correctAttempts / totalAttempts) * 100) : 0;
  const wrongCount = totalAttempts - correctAttempts;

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
    { id: 'qbank', title: 'Banco de Questões', desc: 'Simulados e caderno de erros', icon: ListChecks, color: 'text-blue-600 bg-blue-50 dark:bg-blue-950/60 dark:text-blue-400' },
    { id: 'anatomia', title: 'Anatomia 3D', desc: 'Explorador interativo de sistemas', icon: Box, color: 'text-rose-600 bg-rose-50 dark:bg-rose-950/60 dark:text-rose-400' },
    { id: 'radiologia', title: 'Radioanatomia', desc: 'RX e TC esquemáticos + quiz', icon: Scan, color: 'text-indigo-600 bg-indigo-50 dark:bg-indigo-950/60 dark:text-indigo-400' },
    { id: 'calculadoras', title: 'Calculadoras', desc: 'Fórmulas e referências rápidas', icon: Calculator, color: 'text-amber-600 bg-amber-50 dark:bg-amber-950/60 dark:text-amber-400' },
    { id: 'simulacoes', title: 'Simulador PK/PD', desc: 'Curva concentração × tempo', icon: Activity, color: 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/60 dark:text-emerald-400' },
    { id: 'notas', title: 'Notas Cornell', desc: 'Markdown + modo active recall', icon: BookOpen, color: 'text-purple-600 bg-purple-50 dark:bg-purple-950/60 dark:text-purple-400' },
    { id: 'planner', title: 'Planner & Pomodoro', desc: 'Provas, metas e foco', icon: CalendarClock, color: 'text-cyan-600 bg-cyan-50 dark:bg-cyan-950/60 dark:text-cyan-400' },
    { id: 'casos', title: 'Casos Clínicos', desc: 'Raciocínio fisiopatológico', icon: Stethoscope, color: 'text-red-600 bg-red-50 dark:bg-red-950/60 dark:text-red-400' },
    { id: 'ia', title: 'Estudo com IA', desc: 'Em breve · slot reservado', icon: Sparkles, color: 'text-violet-600 bg-violet-50 dark:bg-violet-950/60 dark:text-violet-400' },
  ];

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
              Todos os seus módulos de estudo em um só lugar: flashcards FSRS, questões, anatomia 3D,
              radioanatomia, calculadoras, PK/PD, notas Cornell, planner, casos clínicos e espaço reservado para IA.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('flashcards')}
            className="shrink-0 inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white text-teal-800 font-semibold text-sm hover:bg-teal-50 transition-colors cursor-pointer"
          >
            Revisar agora ({dueCards})
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Cards para hoje</div>
          <div className="text-2xl font-bold mt-1 text-teal-600 dark:text-teal-400">{dueCards}</div>
          <div className="text-[11px] text-slate-500 mt-1">de {flashcards.length} no total</div>
        </div>
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Aproveitamento QBank</div>
          <div className="text-2xl font-bold mt-1 text-blue-600 dark:text-blue-400">{accuracy}%</div>
          <div className="text-[11px] text-slate-500 mt-1">
            {totalAttempts} respondidas · {wrongCount} erros
          </div>
        </div>
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Foco hoje</div>
          <div className="text-2xl font-bold mt-1 text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
            <Clock className="w-5 h-5" />
            {focusMinutesToday} min
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Pomodoro registrado</div>
        </div>
        <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4">
          <div className="text-xs font-medium text-slate-500 dark:text-slate-400">Notas Cornell</div>
          <div className="text-2xl font-bold mt-1 text-purple-600 dark:text-purple-400">{notesCount}</div>
          <div className="text-[11px] text-slate-500 mt-1">Salvas localmente</div>
        </div>
      </div>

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
              const s = getSubject(exam.subject);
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
                  <div className="text-[11px] text-slate-500 mt-1">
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
        <h3 className="font-semibold text-slate-900 dark:text-white mb-3">
          Módulos integrados (1 ideia por frente)
        </h3>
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
