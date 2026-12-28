import React, { useMemo, useState } from 'react';
import { Plus, RotateCcw, Trash2, CheckCircle2, Eye } from 'lucide-react';
import type { Flashcard, FsrsRating, Subject, SubjectId } from '../types';
import { isDueToday, previewIntervalLabel, scheduleCard, todayISO } from '../lib/fsrs';
import { ModuleHeader } from '../components/ModuleHeader';
import { SubjectBadge } from '../components/SubjectBadge';
import { SubjectManager, type SubjectManagementProps } from '../components/SubjectManager';

interface FlashcardsProps extends SubjectManagementProps {
  cards: Flashcard[];
  setCards: React.Dispatch<React.SetStateAction<Flashcard[]>>;
  subjects: Subject[];
  initialSubject?: SubjectId | null;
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

  const handleRate = (rating: FsrsRating) => {
    if (!currentCard) return;
    const updated = scheduleCard(currentCard, rating);
    setCards((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
    setShowAnswer(false);
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!front.trim() || !back.trim()) return;
    const newCard: Flashcard = {
      id: `fc-${Date.now()}`,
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
    setCards((prev) => prev.filter((c) => c.id !== id));
  };

  const handleResetToday = () => {
    const today = todayISO();
    setCards((prev) => prev.map((c) => ({ ...c, dueDate: today })));
    setShowAnswer(false);
  };

  const ratings: { value: FsrsRating; label: string; cls: string }[] = [
    { value: 1, label: 'Errei', cls: 'bg-rose-600 hover:bg-rose-700 text-white' },
    { value: 2, label: 'Difícil', cls: 'bg-amber-500 hover:bg-amber-600 text-white' },
    { value: 3, label: 'Bom', cls: 'bg-teal-600 hover:bg-teal-700 text-white' },
    { value: 4, label: 'Fácil', cls: 'bg-blue-600 hover:bg-blue-700 text-white' },
  ];

  return (
    <div>
      <ModuleHeader
        title="Flashcards (FSRS)"
        description="Revisão espaçada inspirada no FSRS4Anki e StudyOS, organizada pelas disciplinas do ciclo básico."
        actions={
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setMode('review')}
              className={`px-3 py-1.5 text-sm rounded-lg font-medium cursor-pointer ${
                mode === 'review'
                  ? 'bg-teal-600 text-white'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
              }`}
            >
              Revisar ({dueQueue.length})
            </button>
            <button
              type="button"
              onClick={() => setMode('browse')}
              className={`px-3 py-1.5 text-sm rounded-lg font-medium cursor-pointer ${
                mode === 'browse'
                  ? 'bg-teal-600 text-white'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
              }`}
            >
              Todos ({filtered.length})
            </button>
            <button
              type="button"
              onClick={() => setMode('create')}
              className="px-3 py-1.5 text-sm rounded-lg font-medium bg-slate-900 dark:bg-white text-white dark:text-slate-900 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Novo Card
            </button>
            <SubjectManager {...subjectManagementProps} subjects={subjects} />
          </div>
        }
      />

      {/* Subject filter */}
      <div className="flex flex-wrap gap-1.5 mb-5">
        <button
          type="button"
          onClick={() => {
            setFilterSubject('all');
            setShowAnswer(false);
          }}
          className={`px-2.5 py-1 rounded-full text-xs font-medium cursor-pointer ${
            activeFilterSubject === 'all'
              ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
              : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
          }`}
        >
          Todas
        </button>
        {subjects.map((s) => (
          <button
            type="button"
            key={s.id}
            onClick={() => {
              setFilterSubject(s.id);
              setShowAnswer(false);
            }}
            className={`px-2.5 py-1 rounded-full text-xs font-medium cursor-pointer ${
              activeFilterSubject === s.id
                ? 'bg-teal-600 text-white'
                : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            {s.name}
          </button>
        ))}
      </div>

      {mode === 'review' && (
        <div className="max-w-2xl mx-auto">
          {currentCard ? (
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 sm:p-8 shadow-sm">
              <div className="flex items-center justify-between mb-5">
                <SubjectBadge subject={currentCard.subject} subjects={subjects} />
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Fila restante: {dueQueue.length} · Reps: {currentCard.reps}
                </span>
              </div>

              <div className="min-h-[120px] flex items-center justify-center text-center">
                <p className="text-lg sm:text-xl font-medium text-slate-900 dark:text-white leading-relaxed">
                  {currentCard.front}
                </p>
              </div>

              {showAnswer ? (
                <>
                  <div className="my-6 border-t border-slate-200 dark:border-slate-800" />
                  <div className="bg-teal-50/70 dark:bg-teal-950/30 border border-teal-200/70 dark:border-teal-900 rounded-xl p-4 text-slate-800 dark:text-slate-100 leading-relaxed">
                    {currentCard.back}
                    {currentCard.source && (
                      <div className="mt-3 text-xs text-teal-700 dark:text-teal-400 font-medium">
                        Fonte: {currentCard.source}
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mt-6">
                    {ratings.map((r) => (
                      <button
                        type="button"
                        key={r.value}
                        onClick={() => handleRate(r.value)}
                        className={`py-2.5 px-3 rounded-xl text-sm font-semibold transition-colors cursor-pointer ${r.cls}`}
                      >
                        <div>{r.label}</div>
                        <div className="text-[11px] font-normal opacity-90">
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
                    className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-semibold text-sm transition-colors cursor-pointer"
                  >
                    <Eye className="w-4 h-4" />
                    Mostrar resposta
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-10 text-center">
              <CheckCircle2 className="w-12 h-12 text-teal-500 mx-auto mb-3" />
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">
                Tudo revisado por hoje!
              </h3>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                Não há flashcards pendentes nesse filtro.
              </p>
              <button
                type="button"
                onClick={handleResetToday}
                className="mt-5 inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
                Reagendar todos para hoje (prática livre)
              </button>
            </div>
          )}
        </div>
      )}

      {mode === 'browse' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filtered.map((card) => (
            <div
              key={card.id}
              className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <SubjectBadge subject={card.subject} subjects={subjects} />
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    Próx.: {card.dueDate}
                  </span>
                </div>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">{card.front}</p>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-2 line-clamp-3">
                  {card.back}
                </p>
              </div>
              <div className="mt-3 pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                <span className="text-[11px] text-slate-400 truncate max-w-[80%]">
                  {card.source || 'Sem fonte'}
                </span>
                <button
                  type="button"
                  onClick={() => handleDelete(card.id)}
                  aria-label="Excluir card"
                  className="p-1 text-slate-400 hover:text-rose-500 cursor-pointer"
                  title="Excluir card"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {mode === 'create' && (
        <form
          onSubmit={handleCreate}
          className="max-w-xl mx-auto rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4"
        >
          <h3 className="font-semibold text-slate-900 dark:text-white">Novo Flashcard</h3>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Disciplina
            </label>
            <select
              value={activeCreateSubject}
              onChange={(e) => setSubject(e.target.value as SubjectId)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
            >
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Frente (pergunta / estímulo)
            </label>
            <textarea
              required
              rows={3}
              value={front}
              onChange={(e) => setFront(e.target.value)}
              placeholder="Ex.: Qual o mecanismo de ação da atropina?"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Verso (resposta objetiva)
            </label>
            <textarea
              required
              rows={4}
              value={back}
              onChange={(e) => setBack(e.target.value)}
              placeholder="Ex.: Antagonista competitivo reversível de receptores muscarínicos..."
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
              Fonte / citação (opcional, recomendado)
            </label>
            <input
              type="text"
              value={source}
              onChange={(e) => setSource(e.target.value)}
              placeholder="Ex.: Guyton Cap. 9 / Aula 4 Slide 12"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setMode('review')}
              className="px-4 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-2 text-sm rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-semibold cursor-pointer"
            >
              Salvar Flashcard
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
