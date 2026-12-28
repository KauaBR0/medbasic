import React, { useMemo, useState } from 'react';
import { Plus, RotateCcw, Trash2, CheckCircle2, Eye, Upload } from 'lucide-react';
import type { Flashcard, FsrsRating, Subject, SubjectId } from '../types';
import { isDueToday, previewIntervalLabel, scheduleCard, todayISO } from '../lib/fsrs';
import { formatDateBR } from '../lib/format';
import { ModuleHeader } from '../components/ModuleHeader';
import { SubjectBadge } from '../components/SubjectBadge';
import { SubjectManager, type SubjectManagementProps } from '../components/SubjectManager';
import { AnkiImportDialog } from '../components/AnkiImportDialog';

interface FlashcardsProps extends SubjectManagementProps {
  cards: Flashcard[];
  setCards: React.Dispatch<React.SetStateAction<Flashcard[]>>;
  subjects: Subject[];
  initialSubject?: SubjectId | null;
}

function createCardId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `fc-${crypto.randomUUID()}`;
  }
  return `fc-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function Flashcards({
  cards,
  setCards,
  subjects,
  initialSubject,
  ...subjectManagementProps
}: FlashcardsProps) {
  const [filterSubject, setFilterSubject] = useState<'all' | SubjectId>(
    initialSubject ?? 'all'
  );
  const [mode, setMode] = useState<'review' | 'browse' | 'create'>('review');
  const [showAnswer, setShowAnswer] = useState(false);
  const [ankiOpen, setAnkiOpen] = useState(false);

  // Create form
  const [subject, setSubject] = useState<SubjectId>(subjects[0]?.id ?? 'fisiologia');
  const [front, setFront] = useState('');
  const [back, setBack] = useState('');
  const [source, setSource] = useState('');

  const activeFilterSubject =
    filterSubject === 'all' || subjects.some((item) => item.id === filterSubject)
      ? filterSubject
      : 'all';
  const activeCreateSubject = subjects.some((item) => item.id === subject)
    ? subject
    : subjects[0]?.id ?? '';

  const filtered = useMemo(
    () =>
      activeFilterSubject === 'all'
        ? cards
        : cards.filter((card) => card.subject === activeFilterSubject),
    [cards, activeFilterSubject]
  );

  const dueQueue = useMemo(() => filtered.filter(isDueToday), [filtered]);
  const currentCard = dueQueue[0] ?? null;
  const filterLabel =
    activeFilterSubject === 'all'
      ? null
      : subjects.find((item) => item.id === activeFilterSubject)?.name ?? null;

  const selectFilter = (value: 'all' | SubjectId) => {
    setFilterSubject(value);
    setShowAnswer(false);
  };

  const handleRate = (rating: FsrsRating) => {
    if (!currentCard) return;
    const updated = scheduleCard(currentCard, rating);
    setCards((prev) => {
      if (rating !== 1) return prev.map((c) => (c.id === updated.id ? updated : c));
      // "Errei" keeps the card due today but moves it to the end of the queue,
      // so it is not shown again before the other due cards.
      return [...prev.filter((c) => c.id !== updated.id), updated];
    });
    setShowAnswer(false);
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!front.trim() || !back.trim() || !activeCreateSubject) return;
    const newCard: Flashcard = {
      id: createCardId(),
      subject: activeCreateSubject,
      front: front.trim(),
      back: back.trim(),
      source: source.trim() || undefined,
      tags: [],
      stability: 1,
      difficulty: 5,
      reps: 0,
      lapses: 0,
      dueDate: todayISO(),
    };
    setCards((prev) => [newCard, ...prev]);
    setFront('');
    setBack('');
    setSource('');
    setMode('review');
  };

  const handleDelete = (id: string) => {
    if (!confirm('Excluir este flashcard? Essa ação não pode ser desfeita.')) return;
    setCards((prev) => prev.filter((c) => c.id !== id));
  };

  const handleResetToday = () => {
    const scopeLabel = filterLabel
      ? `todos os flashcards de ${filterLabel}`
      : 'todos os flashcards';
    if (
      !confirm(
        `Reagendar ${scopeLabel} para hoje (prática livre)? Isso altera a data de revisão dos cards.`
      )
    ) {
      return;
    }
    const today = todayISO();
    const ids = new Set(filtered.map((c) => c.id));
    setCards((prev) => prev.map((c) => (ids.has(c.id) ? { ...c, dueDate: today } : c)));
    setShowAnswer(false);
  };

  const handleAnkiApply = (finalCards: Flashcard[], distinctSubjects: SubjectId[]) => {
    setCards(finalCards);
    setFilterSubject(distinctSubjects.length === 1 ? distinctSubjects[0] : 'all');
    setMode('browse');
    setShowAnswer(false);
  };

  const ratings: { value: FsrsRating; label: string; cls: string }[] = [
    { value: 1, label: 'Errei', cls: 'bg-rose-700 hover:bg-rose-800 text-white' },
    { value: 2, label: 'Difícil', cls: 'bg-amber-700 hover:bg-amber-800 text-white' },
    { value: 3, label: 'Bom', cls: 'bg-teal-700 hover:bg-teal-800 text-white' },
    { value: 4, label: 'Fácil', cls: 'bg-blue-700 hover:bg-blue-800 text-white' },
  ];

  return (
    <div>
      <ModuleHeader
        title="Flashcards (FSRS)"
        description="Revisão espaçada no estilo FSRS, organizada pelas disciplinas do ciclo básico."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-lg bg-slate-100 p-1 dark:bg-slate-800" role="group" aria-label="Modo de visualização dos flashcards">
              <button
                type="button"
                onClick={() => setMode('review')}
                aria-pressed={mode === 'review'}
                className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors cursor-pointer ${
                  mode === 'review'
                    ? 'bg-teal-700 text-white'
                    : 'text-slate-700 hover:bg-white dark:text-slate-300 dark:hover:bg-slate-900'
                }`}
              >
                Revisar ({dueQueue.length})
              </button>
              <button
                type="button"
                onClick={() => setMode('browse')}
                aria-pressed={mode === 'browse'}
                className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors cursor-pointer ${
                  mode === 'browse'
                    ? 'bg-teal-700 text-white'
                    : 'text-slate-700 hover:bg-white dark:text-slate-300 dark:hover:bg-slate-900'
                }`}
              >
                Todos ({filtered.length})
              </button>
            </div>
            <button
              type="button"
              onClick={() => setAnkiOpen(true)}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
            >
              <Upload className="h-4 w-4" />
              Importar do Anki
            </button>
            <button
              type="button"
              onClick={() => setMode('create')}
              aria-pressed={mode === 'create'}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-1.5 text-sm font-semibold text-white transition-colors hover:bg-teal-800 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Novo Card
            </button>
            <SubjectManager {...subjectManagementProps} subjects={subjects} />
          </div>
        }
      />

      {/* Subject filter */}
      <div className="mb-5 flex flex-wrap gap-1.5" role="group" aria-label="Filtrar flashcards por disciplina">
        <button
          type="button"
          onClick={() => selectFilter('all')}
          aria-pressed={activeFilterSubject === 'all'}
          className={`min-h-8 rounded-full px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
            activeFilterSubject === 'all'
              ? 'bg-teal-700 text-white'
              : 'border border-slate-200 bg-white text-slate-600 hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
          }`}
        >
          Todas
        </button>
        {subjects.map((s) => (
          <button
            type="button"
            key={s.id}
            onClick={() => selectFilter(s.id)}
            aria-pressed={activeFilterSubject === s.id}
            className={`min-h-8 rounded-full px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
              activeFilterSubject === s.id
                ? 'bg-teal-700 text-white'
                : 'border border-slate-200 bg-white text-slate-600 hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
            }`}
          >
            {s.name}
          </button>
        ))}
      </div>

      {mode === 'review' && (
        <div className="mx-auto max-w-2xl">
          {currentCard ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900 sm:p-8">
              <div className="mb-5 flex items-center justify-between gap-2">
                <SubjectBadge subject={currentCard.subject} subjects={subjects} />
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Fila restante: {dueQueue.length} · Repetições: {currentCard.reps}
                </span>
              </div>

              <div className="flex min-h-[120px] items-center justify-center text-center">
                <p className="text-lg font-medium leading-relaxed text-slate-900 dark:text-white sm:text-xl">
                  {currentCard.front}
                </p>
              </div>

              {showAnswer ? (
                <>
                  <div className="my-6 border-t border-slate-200 dark:border-slate-800" />
                  <div className="rounded-xl border border-teal-200/70 bg-teal-50/70 p-4 leading-relaxed text-slate-800 dark:border-teal-900 dark:bg-teal-950/30 dark:text-slate-100">
                    {currentCard.back}
                    {currentCard.source && (
                      <div className="mt-3 text-xs font-medium text-teal-700 dark:text-teal-400">
                        Fonte: {currentCard.source}
                      </div>
                    )}
                  </div>

                  <div className="mt-6 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    {ratings.map((r) => (
                      <button
                        type="button"
                        key={r.value}
                        onClick={() => handleRate(r.value)}
                        className={`rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors cursor-pointer ${r.cls}`}
                      >
                        <div>{r.label}</div>
                        <div className="text-xs font-normal text-white">
                          {previewIntervalLabel(currentCard, r.value)}
                        </div>
                      </button>
                    ))}
                  </div>
                </>
              ) : (
                <div className="mt-8 flex justify-center">
                  <button
                    type="button"
                    onClick={() => setShowAnswer(true)}
                    className="inline-flex items-center gap-2 rounded-xl bg-teal-700 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-teal-800 cursor-pointer"
                  >
                    <Eye className="h-4 w-4" />
                    Mostrar resposta
                  </button>
                </div>
              )}
            </div>
          ) : cards.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center dark:border-slate-800 dark:bg-slate-900">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                Nenhum flashcard ainda
              </h3>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Crie seu primeiro flashcard para começar a revisar. Seus dados começam zerados.
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setMode('create')}
                  className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 cursor-pointer"
                >
                  <Plus className="h-4 w-4" />
                  Criar primeiro flashcard
                </button>
                <button
                  type="button"
                  onClick={() => setAnkiOpen(true)}
                  className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <Upload className="h-4 w-4" />
                  Importar do Anki
                </button>
              </div>
            </div>
          ) : filtered.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center dark:border-slate-800 dark:bg-slate-900">
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                Nenhum card nesta disciplina
              </h3>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Escolha outra disciplina ou limpe o filtro.
              </p>
              <button
                type="button"
                onClick={() => selectFilter('all')}
                className="mt-5 min-h-10 rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
              >
                Ver todas as disciplinas
              </button>
            </div>
          ) : (
            <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center dark:border-slate-800 dark:bg-slate-900">
              <CheckCircle2 className="mx-auto mb-3 h-12 w-12 text-teal-600 dark:text-teal-400" />
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                Tudo revisado por hoje!
              </h3>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                {filterLabel
                  ? `Não há flashcards pendentes em ${filterLabel}.`
                  : 'Não há flashcards pendentes.'}
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={handleResetToday}
                  className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <RotateCcw className="h-4 w-4" />
                  {filterLabel ? 'Reagendar esta disciplina para hoje' : 'Reagendar todos para hoje'} (prática livre)
                </button>
                {filterLabel && (
                  <button
                    type="button"
                    onClick={() => selectFilter('all')}
                    className="min-h-10 rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Ver todas as disciplinas
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {mode === 'browse' && (
        <>
          {filtered.length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center dark:border-slate-800 dark:bg-slate-900">
              <p className="font-semibold text-slate-900 dark:text-white">
                {cards.length === 0
                  ? 'Nenhum flashcard criado ainda.'
                  : 'Nenhum card nesta disciplina.'}
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {cards.length === 0 ? (
                  <button
                    type="button"
                    onClick={() => setMode('create')}
                    className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 cursor-pointer"
                  >
                    <Plus className="h-4 w-4" />
                    Criar flashcard
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => selectFilter('all')}
                    className="min-h-10 rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    Ver todas as disciplinas
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {filtered.map((card) => (
                <div
                  key={card.id}
                  className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900"
                >
                  <div>
                    <div className="mb-2 flex items-center justify-between gap-2">
                      <SubjectBadge subject={card.subject} subjects={subjects} />
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        Próx.: {formatDateBR(card.dueDate, { short: true })}
                      </span>
                    </div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">{card.front}</p>
                    <p className="mt-2 line-clamp-3 text-xs text-slate-600 dark:text-slate-400">
                      {card.back}
                    </p>
                  </div>
                  <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2 dark:border-slate-800">
                    <span className="max-w-[80%] truncate text-xs text-slate-500 dark:text-slate-400">
                      {card.source || 'Sem fonte'}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDelete(card.id)}
                      aria-label={`Excluir flashcard: ${card.front.slice(0, 60)}`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-700 dark:text-slate-400 dark:hover:bg-rose-950/40 dark:hover:text-rose-300 cursor-pointer"
                      title="Excluir card"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      {mode === 'create' && (
        <form
          onSubmit={handleCreate}
          className="mx-auto max-w-xl space-y-4 rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
        >
          <h3 className="font-semibold text-slate-900 dark:text-white">Novo Flashcard</h3>
          <div>
            <label htmlFor="flashcard-subject" className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
              Disciplina
            </label>
            <select
              id="flashcard-subject"
              value={activeCreateSubject}
              onChange={(e) => setSubject(e.target.value as SubjectId)}
              className="field"
            >
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="flashcard-front" className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
              Frente (pergunta / estímulo)
            </label>
            <textarea
              id="flashcard-front"
              required
              rows={3}
              value={front}
              onChange={(e) => setFront(e.target.value)}
              placeholder="Ex.: Qual o mecanismo de ação da atropina?"
              className="field"
            />
          </div>
          <div>
            <label htmlFor="flashcard-back" className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
              Verso (resposta objetiva)
            </label>
            <textarea
              id="flashcard-back"
              required
              rows={4}
              value={back}
              onChange={(e) => setBack(e.target.value)}
              placeholder="Ex.: Antagonista competitivo reversível de receptores muscarínicos..."
              className="field"
            />
          </div>
          <div>
            <label htmlFor="flashcard-source" className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-400">
              Fonte / citação (opcional, recomendado)
            </label>
            <input
              id="flashcard-source"
              type="text"
              value={source}
              onChange={(e) => setSource(e.target.value)}
              placeholder="Ex.: Guyton Cap. 9 / Aula 4 Slide 12"
              className="field"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setMode('review')}
              className="min-h-10 rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="min-h-10 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 cursor-pointer"
            >
              Salvar Flashcard
            </button>
          </div>
        </form>
      )}

      {ankiOpen && (
        <AnkiImportDialog
          cards={cards}
          subjects={subjects}
          onApply={handleAnkiApply}
          onClose={() => setAnkiOpen(false)}
        />
      )}
    </div>
  );
}
