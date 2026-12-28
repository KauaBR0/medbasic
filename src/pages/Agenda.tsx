import { useEffect, useState } from 'react';
import { Bell, CalendarDays, Clock3, Plus, Trash2 } from 'lucide-react';
import type { AgendaCategory, AgendaItem } from '../types';
import { AGENDA_REMINDER_LABELS } from '../lib/agenda';
import { formatLocalDateTime } from '../lib/fsrs';
import { ModuleHeader } from '../components/ModuleHeader';

interface AgendaProps {
  items: AgendaItem[];
  setItems: React.Dispatch<React.SetStateAction<AgendaItem[]>>;
}

const CATEGORY_LABELS: Record<AgendaCategory, string> = {
  atividade: 'Atividade',
  prova: 'Prova',
  trabalho: 'Trabalho',
  outro: 'Outro',
};

const CATEGORY_STYLES: Record<AgendaCategory, string> = {
  atividade: 'bg-blue-50 text-blue-700 dark:bg-blue-950/50 dark:text-blue-300',
  prova: 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300',
  trabalho: 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300',
  outro: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
};

function defaultStartsAt(): string {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  date.setHours(9, 0, 0, 0);
  return formatLocalDateTime(date).slice(0, 16);
}

function formatStartsAt(value: string): string {
  return new Intl.DateTimeFormat('pt-BR', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value));
}

function createAgendaId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `agenda-${crypto.randomUUID()}`;
  }
  return `agenda-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function Agenda({ items, setItems }: AgendaProps) {
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<AgendaCategory>('atividade');
  const [startsAt, setStartsAt] = useState(defaultStartsAt);
  const [details, setDetails] = useState('');
  const [showPast, setShowPast] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const [permission, setPermission] = useState<NotificationPermission | 'unsupported'>(() =>
    typeof Notification === 'undefined' ? 'unsupported' : Notification.permission
  );
  const [permissionMessage, setPermissionMessage] = useState('');

  useEffect(() => {
    const intervalId = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(intervalId);
  }, []);

  const notificationsAvailable = typeof Notification !== 'undefined' && window.isSecureContext;

  const handleRequestPermission = async () => {
    if (!notificationsAvailable) {
      setPermissionMessage('Notificações não estão disponíveis neste navegador ou endereço.');
      return;
    }

    setPermissionMessage('');
    try {
      const nextPermission = await Notification.requestPermission();
      setPermission(nextPermission);
      if (nextPermission !== 'granted') {
        setPermissionMessage(
          nextPermission === 'denied'
            ? 'Permissão negada. Altere a permissão de notificações nas configurações do navegador.'
            : 'Permissão não concedida. Você pode ativá-la quando quiser.'
        );
      }
    } catch (error) {
      setPermissionMessage(
        error instanceof Error
          ? `Não foi possível solicitar permissão: ${error.message}`
          : 'Não foi possível solicitar permissão para notificações.'
      );
    }
  };

  const handleAdd = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle || !startsAt) return;

    const item: AgendaItem = {
      id: createAgendaId(),
      title: trimmedTitle,
      category,
      startsAt,
      details: details.trim(),
      remindersSent: [],
    };
    setItems((current) => [...current, item]);
    setTitle('');
    setCategory('atividade');
    setStartsAt(defaultStartsAt());
    setDetails('');
    setShowPast(false);
  };

  const visibleItems = items
    .filter((item) => (showPast ? new Date(item.startsAt) < now : new Date(item.startsAt) >= now))
    .sort((a, b) => {
      const difference = new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime();
      return showPast ? -difference : difference;
    });

  return (
    <div>
      <ModuleHeader
        title="Agenda acadêmica"
        description="Organize atividades, provas, trabalhos e outros compromissos da sua rotina."
      />

      <section className="mb-6 rounded-2xl border border-teal-200 bg-teal-50/70 p-4 dark:border-teal-900/60 dark:bg-teal-950/25">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            <Bell className="mt-0.5 h-5 w-5 shrink-0 text-teal-700 dark:text-teal-300" />
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Lembretes no navegador
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                3, 2 e 1 dia antes às 9h; no dia, 1 hora antes. O site precisa permanecer aberto e
                ter permissão para notificar.
              </p>
              {permissionMessage && (
                <p role="status" className="mt-2 text-xs text-rose-700 dark:text-rose-300">
                  {permissionMessage}
                </p>
              )}
            </div>
          </div>

          {permission === 'granted' ? (
            <span className="inline-flex min-h-10 items-center gap-2 text-sm font-medium text-teal-800 dark:text-teal-200">
              <Bell className="h-4 w-4" />
              Notificações ativadas
            </span>
          ) : notificationsAvailable && permission !== 'denied' ? (
            <button
              type="button"
              onClick={handleRequestPermission}
              className="inline-flex min-h-10 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-lg bg-teal-700 px-3 py-2 text-sm font-semibold text-white transition-colors hover:bg-teal-800"
            >
              <Bell className="h-4 w-4" />
              Ativar notificações
            </button>
          ) : (
            <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
              {permission === 'denied'
                ? 'Permissão bloqueada no navegador'
                : 'Notificações indisponíveis'}
            </span>
          )}
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="lg:col-span-5">
          <form
            onSubmit={handleAdd}
            className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
          >
            <div>
              <h2 className="font-semibold text-slate-900 dark:text-white">Novo compromisso</h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Os lembretes são calculados automaticamente a partir da data e hora.
              </p>
            </div>

            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
              Nome
              <input
                required
                maxLength={120}
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                className="field mt-1"
                placeholder="Ex.: Entrega do trabalho de Bioquímica"
              />
            </label>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                Tipo
                <select
                  value={category}
                  onChange={(event) => setCategory(event.target.value as AgendaCategory)}
                  className="field mt-1"
                >
                  {Object.entries(CATEGORY_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                Data e hora
                <input
                  required
                  type="datetime-local"
                  min={formatLocalDateTime(now).slice(0, 16)}
                  value={startsAt}
                  onChange={(event) => setStartsAt(event.target.value)}
                  className="field mt-1"
                />
              </label>
            </div>

            <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
              Observações <span className="font-normal text-slate-400">(opcional)</span>
              <textarea
                rows={3}
                maxLength={1000}
                value={details}
                onChange={(event) => setDetails(event.target.value)}
                className="field mt-1 resize-y"
                placeholder="Local, materiais ou outros detalhes"
              />
            </label>

            <button
              type="submit"
              className="inline-flex min-h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-teal-800"
            >
              <Plus className="h-4 w-4" />
              Adicionar à agenda
            </button>
          </form>
        </section>

        <section className="lg:col-span-7">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-semibold text-slate-900 dark:text-white">
                {showPast ? 'Compromissos passados' : 'Próximos compromissos'}
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {visibleItems.length} {visibleItems.length === 1 ? 'compromisso' : 'compromissos'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowPast((current) => !current)}
              className="min-h-10 cursor-pointer rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              {showPast ? 'Ver próximos' : 'Ver passados'}
            </button>
          </div>

          {visibleItems.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center dark:border-slate-700 dark:bg-slate-900">
              <CalendarDays className="mx-auto mb-3 h-8 w-8 text-teal-600 dark:text-teal-400" />
              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                {showPast ? 'Nenhum compromisso passado.' : 'Sua agenda está livre por enquanto.'}
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                {showPast
                  ? 'Os compromissos anteriores aparecerão aqui.'
                  : 'Adicione uma atividade, prova ou trabalho para começar.'}
              </p>
            </div>
          ) : (
            <ul className="space-y-3">
              {visibleItems.map((item) => (
                <li
                  key={item.id}
                  className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="mb-2 flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-full px-2.5 py-1 text-xs font-semibold ${CATEGORY_STYLES[item.category]}`}
                        >
                          {CATEGORY_LABELS[item.category]}
                        </span>
                        <span className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                          <Clock3 className="h-3.5 w-3.5" />
                          {formatStartsAt(item.startsAt)}
                        </span>
                      </div>
                      <h3 className="break-words font-semibold text-slate-900 dark:text-white">
                        {item.title}
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setItems((current) => current.filter((entry) => entry.id !== item.id))}
                      aria-label={`Excluir ${item.title}`}
                      className="inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-rose-50 hover:text-rose-700 dark:text-slate-400 dark:hover:bg-rose-950/40 dark:hover:text-rose-300"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                  {item.details && (
                    <p className="mt-2 whitespace-pre-wrap break-words text-sm text-slate-600 dark:text-slate-300">
                      {item.details}
                    </p>
                  )}
                  {!showPast && (
                    <p className="mt-3 border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                      Lembretes: {Object.values(AGENDA_REMINDER_LABELS).join(' · ')}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
