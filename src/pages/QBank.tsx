import React, { useEffect, useMemo, useRef, useState } from 'react';
import { CheckCircle2, XCircle, RotateCcw, BookMarked, Plus, Trash2, Info } from 'lucide-react';
import type { Question, QuestionAttempt, Subject, SubjectId } from '../types';
import { ModuleHeader } from '../components/ModuleHeader';
import { SubjectBadge } from '../components/SubjectBadge';
import { SubjectManager, type SubjectManagementProps } from '../components/SubjectManager';

interface QBankProps extends SubjectManagementProps {
  questions: Question[];
  setQuestions: React.Dispatch<React.SetStateAction<Question[]>>;
  attempts: QuestionAttempt[];
  setAttempts: React.Dispatch<React.SetStateAction<QuestionAttempt[]>>;
  subjects: Subject[];
  initialSubject?: SubjectId | null;
}

const INPUT_CLS = 'field';

type OriginFilter = 'all' | 'enamed' | 'aulas' | 'geral' | 'minhas';

function originOf(q: Question): Exclude<OriginFilter, 'all'> {
  if (q.id.startsWith('q-user-')) return 'minhas';
  if (q.id.startsWith('q-aufrb-')) return 'aulas';
  if (q.id.startsWith('q-enamed-')) return 'enamed';
  return 'geral';
}

export function QBank({
  questions,
  setQuestions,
  attempts,
  setAttempts,
  subjects,
  initialSubject,
  ...subjectManagementProps
}: QBankProps) {
  const [filterSubject, setFilterSubject] = useState<'all' | SubjectId>(
    initialSubject ?? 'all'
  );
  const [filterOrigin, setFilterOrigin] = useState<OriginFilter>('all');
  const [viewMode, setViewMode] = useState<'tutor' | 'erros'>('tutor');
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selected, setSelected] = useState<{ questionId: string; selectedIndex: number } | null>(null);
  const [showCreate, setShowCreate] = useState(false);

  const answerLockRef = useRef(false);
  const focusQuestionRef = useRef(false);
  const nextButtonRef = useRef<HTMLButtonElement>(null);
  const questionRef = useRef<HTMLParagraphElement>(null);

  // "Nova questão" form
  const [newSubject, setNewSubject] = useState<SubjectId>(subjects[0]?.id ?? 'fisiologia');
  const [newDifficulty, setNewDifficulty] = useState<Question['difficulty']>('Média');
  const [newStem, setNewStem] = useState('');
  const [newOptions, setNewOptions] = useState(['', '', '', '', '']);
  const [newCorrectIndex, setNewCorrectIndex] = useState(0);
  const [newExplanation, setNewExplanation] = useState('');
  const [newSource, setNewSource] = useState('');

  const questionIds = useMemo(() => new Set(questions.map((q) => q.id)), [questions]);

  const activeFilterSubject =
    filterSubject === 'all' || subjects.some((item) => item.id === filterSubject)
      ? filterSubject
      : 'all';
  const activeCreateSubject = subjects.some((item) => item.id === newSubject)
    ? newSubject
    : subjects[0]?.id ?? '';

  const wrongIds = useMemo(() => {
    const latest = new Map<string, QuestionAttempt>();
    [...attempts]
      .sort((a, b) => a.timestamp.localeCompare(b.timestamp))
      .forEach((a) => {
        if (questionIds.has(a.questionId)) latest.set(a.questionId, a);
      });
    return new Set([...latest.values()].filter((a) => !a.isCorrect).map((a) => a.questionId));
  }, [attempts, questionIds]);

  const pool = useMemo(() => {
    let list = questions;
    if (filterOrigin !== 'all') list = list.filter((q) => originOf(q) === filterOrigin);
    if (activeFilterSubject !== 'all') {
      list = list.filter((q) => q.subject === activeFilterSubject);
    }
    if (viewMode === 'erros') list = list.filter((q) => wrongIds.has(q.id));
    return list;
  }, [questions, filterOrigin, activeFilterSubject, viewMode, wrongIds]);

  const poolQuestion = pool[currentIdx % Math.max(1, pool.length)] ?? null;
  // Pin the answered question until "Próxima questão", even if it leaves the
  // "Erros" pool after being answered correctly.
  const q = selected
    ? questions.find((item) => item.id === selected.questionId) ?? poolQuestion
    : poolQuestion;
  const answeredIndex = selected?.questionId === q?.id ? selected.selectedIndex : null;

  // Move focus to the feedback button after answering, and back to the question
  // after advancing, so keyboard users never lose their place.
  useEffect(() => {
    if (answeredIndex !== null) nextButtonRef.current?.focus();
  }, [answeredIndex, q?.id]);

  useEffect(() => {
    if (!selected && focusQuestionRef.current) {
      focusQuestionRef.current = false;
      questionRef.current?.focus();
    }
  }, [selected, currentIdx]);

  const resetPosition = () => {
    answerLockRef.current = false;
    setCurrentIdx(0);
    setSelected(null);
  };

  const handleAnswer = (idx: number) => {
    if (!q || answeredIndex !== null || answerLockRef.current) return;
    answerLockRef.current = true;
    setSelected({ questionId: q.id, selectedIndex: idx });
    const attempt: QuestionAttempt = {
      questionId: q.id,
      selectedIndex: idx,
      isCorrect: idx === q.correctIndex,
      timestamp: new Date().toISOString(),
    };
    setAttempts((prev) => [...prev, attempt]);
  };

  const handleNext = () => {
    answerLockRef.current = false;
    focusQuestionRef.current = true;
    setSelected(null);
    setCurrentIdx((i) => (i + 1) % Math.max(1, pool.length));
  };

  const handleClearHistory = () => {
    if (
      confirm(
        'Limpar histórico de respostas? Os flashcards, notas e questões adicionadas não serão afetados.'
      )
    ) {
      setAttempts([]);
      resetPosition();
    }
  };

  const filledOptionIndices = newOptions
    .map((text, index) => (text.trim() ? index : -1))
    .filter((index) => index >= 0);
  const optionChoices = filledOptionIndices.length ? filledOptionIndices : [0, 1, 2, 3, 4];
  const safeCorrectIndex = filledOptionIndices.includes(newCorrectIndex)
    ? newCorrectIndex
    : (filledOptionIndices[0] ?? 0);

  const makeQuestionId = (): string => {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return `q-user-${crypto.randomUUID()}`;
    }
    return `q-user-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (
      filledOptionIndices.length < 4 ||
      !newStem.trim() ||
      !newExplanation.trim() ||
      !newSource.trim() ||
      !activeCreateSubject
    ) {
      return;
    }

    const created: Question = {
      id: makeQuestionId(),
      subject: activeCreateSubject,
      difficulty: newDifficulty,
      stem: newStem.trim(),
      options: filledOptionIndices.map((i) => newOptions[i].trim()),
      correctIndex: filledOptionIndices.indexOf(safeCorrectIndex),
      explanation: newExplanation.trim(),
      source: newSource.trim(),
    };
    setQuestions((prev) => [created, ...prev]);
    setNewStem('');
    setNewOptions(['', '', '', '', '']);
    setNewCorrectIndex(0);
    setNewExplanation('');
    setNewSource('');
    setShowCreate(false);
    setFilterSubject('all');
    setFilterOrigin('minhas');
    setViewMode('tutor');
    resetPosition();
  };

  const handleDeleteUserQuestion = (id: string) => {
    if (
      !confirm(
        'Excluir esta questão adicionada por você? O histórico de tentativas ligado a ela também será removido.'
      )
    ) {
      return;
    }
    setQuestions((prev) => prev.filter((item) => item.id !== id));
    setAttempts((prev) => prev.filter((a) => a.questionId !== id));
    resetPosition();
  };

  const handleSelectSubject = (value: 'all' | SubjectId) => {
    setFilterSubject(value);
    resetPosition();
  };

  const handleSelectOrigin = (value: OriginFilter) => {
    setFilterOrigin(value);
    resetPosition();
  };

  const handleSelectMode = (mode: 'tutor' | 'erros') => {
    setViewMode(mode);
    resetPosition();
  };

  const clearFilters = () => {
    setFilterSubject('all');
    setFilterOrigin('all');
    setViewMode('tutor');
    resetPosition();
  };

  const hasActiveFilters =
    activeFilterSubject !== 'all' || filterOrigin !== 'all' || viewMode !== 'tutor';

  return (
    <div className="mx-auto max-w-4xl">
      <ModuleHeader
        title="Banco de Questões (QBank)"
        description={`Modo Tutor com gabarito comentado e caderno de erros · ${questions.length} questões disponíveis.`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-lg bg-slate-100 p-1 dark:bg-slate-800" role="group" aria-label="Modo de prática">
              <button
                type="button"
                onClick={() => handleSelectMode('tutor')}
                aria-pressed={viewMode === 'tutor'}
                className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors cursor-pointer ${
                  viewMode === 'tutor'
                    ? 'bg-teal-700 text-white'
                    : 'text-slate-700 hover:bg-white dark:text-slate-300 dark:hover:bg-slate-900'
                }`}
              >
                Modo Tutor
              </button>
              <button
                type="button"
                onClick={() => handleSelectMode('erros')}
                aria-pressed={viewMode === 'erros'}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors cursor-pointer ${
                  viewMode === 'erros'
                    ? 'bg-rose-700 text-white'
                    : 'text-slate-700 hover:bg-white dark:text-slate-300 dark:hover:bg-slate-900'
                }`}
              >
                <BookMarked className="h-4 w-4" />
                Erros ({wrongIds.size})
              </button>
            </div>
            <button
              type="button"
              onClick={() => setShowCreate((v) => !v)}
              aria-expanded={showCreate}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-teal-700 px-3 py-1.5 text-sm font-semibold text-white transition-colors hover:bg-teal-800 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Nova questão
            </button>
            <button
              type="button"
              onClick={handleClearHistory}
              aria-label="Limpar histórico de respostas"
              title="Limpar histórico"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
            <SubjectManager {...subjectManagementProps} subjects={subjects} />
          </div>
        }
      />

      <details className="mb-5 rounded-xl border border-teal-200/70 bg-teal-50/70 text-xs leading-relaxed text-teal-900 dark:border-teal-900 dark:bg-teal-950/30 dark:text-teal-200">
        <summary className="flex cursor-pointer items-center gap-2 rounded-xl px-3 py-2.5 font-semibold">
          <Info className="h-4 w-4 shrink-0" aria-hidden="true" />
          Origem e uso do banco
        </summary>
        <p className="px-3 pb-3">
          O banco reúne questões didáticas originais do ciclo básico, questões montadas a partir dos
          slides/resumos das suas aulas (filtro <strong>Minhas aulas · UFRB</strong>) e casos inéditos
          sobre temas cobrados no Enamed (filtro <strong>Estilo Enamed</strong>), todas com
          gabarito comentado e fonte. Para o dia a dia, adicione questões das próprias listas,
          resumos e grupos de estudo pelo botão <strong>Nova questão</strong>, ou restaure seu JSON
          via <strong>Backup / Restaurar</strong> no menu lateral. Não distribuímos nem incentivamos
          copiar bancos comerciais protegidos (UWorld/AMBOSS/etc.); use fontes que você tem direito
          de estudar e sempre confira o gabarito com o material oficial.
        </p>
      </details>

      {showCreate && (
        <form
          onSubmit={handleCreate}
          className="mb-5 space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-bold text-slate-900 dark:text-white">
              Nova questão (adicionar ao seu banco)
            </h3>
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="inline-flex min-h-8 items-center rounded-lg px-2 text-xs text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white cursor-pointer"
            >
              Fechar
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Disciplina
              <select
                value={activeCreateSubject}
                onChange={(e) => setNewSubject(e.target.value as SubjectId)}
                className={INPUT_CLS + ' mt-1'}
              >
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Dificuldade
              <select
                value={newDifficulty}
                onChange={(e) => setNewDifficulty(e.target.value as Question['difficulty'])}
                className={INPUT_CLS + ' mt-1'}
              >
                <option value="Fácil">Fácil</option>
                <option value="Média">Média</option>
                <option value="Difícil">Difícil</option>
              </select>
            </label>
          </div>

          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
            Enunciado
            <textarea
              required
              rows={3}
              value={newStem}
              onChange={(e) => setNewStem(e.target.value)}
              placeholder="Escreva o enunciado da questão..."
              className={INPUT_CLS + ' mt-1'}
            />
          </label>

          <div>
            <div className="mb-1.5 text-xs font-medium text-slate-600 dark:text-slate-400">
              Alternativas (preencha de 4 a 5; a 5ª é opcional)
            </div>
            <div className="space-y-2">
              {newOptions.map((opt, i) => (
                <div key={i} className="flex items-center gap-2">
                  <span className="w-6 text-center text-xs font-bold text-slate-500 dark:text-slate-400">
                    {String.fromCharCode(65 + i)}
                  </span>
                  <input
                    type="text"
                    required={i < 4}
                    value={opt}
                    onChange={(e) =>
                      setNewOptions((prev) => prev.map((v, j) => (j === i ? e.target.value : v)))
                    }
                    placeholder={`Alternativa ${String.fromCharCode(65 + i)}`}
                    aria-label={`Alternativa ${String.fromCharCode(65 + i)}`}
                    className={INPUT_CLS}
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Gabarito
              <select
                value={
                  filledOptionIndices.includes(newCorrectIndex)
                    ? newCorrectIndex
                    : (filledOptionIndices[0] ?? 0)
                }
                onChange={(e) => setNewCorrectIndex(Number(e.target.value))}
                className={INPUT_CLS + ' mt-1'}
              >
                {optionChoices.map((idx) => (
                  <option key={idx} value={idx}>
                    {String.fromCharCode(65 + optionChoices.indexOf(idx))}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Fonte / referência
              <input
                type="text"
                required
                value={newSource}
                onChange={(e) => setNewSource(e.target.value)}
                placeholder="Ex.: Lista P1 Fisio 2026 / Guyton Cap. 15"
                className={INPUT_CLS + ' mt-1'}
              />
            </label>
          </div>

          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400">
            Comentário / gabarito comentado
            <textarea
              required
              rows={3}
              value={newExplanation}
              onChange={(e) => setNewExplanation(e.target.value)}
              placeholder="Explique por que a alternativa correta é a certa e por que as demais estão incorretas..."
              className={INPUT_CLS + ' mt-1'}
            />
          </label>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="min-h-10 rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={filledOptionIndices.length < 4}
              className="min-h-10 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
            >
              Salvar questão
            </button>
          </div>
        </form>
      )}

      <div className="mb-3 flex flex-wrap items-center gap-1.5" role="group" aria-label="Filtrar por origem">
        <span className="mr-1 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Origem
        </span>
        {(
          [
            ['all', 'Todas'],
            ['enamed', 'Estilo Enamed'],
            ['aulas', 'Minhas aulas · UFRB'],
            ['geral', 'Banco geral'],
            ['minhas', 'Adicionadas por mim'],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            aria-pressed={filterOrigin === value}
            onClick={() => handleSelectOrigin(value)}
            className={`min-h-8 rounded-full px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
              filterOrigin === value
                ? 'bg-teal-700 text-white'
                : 'border border-slate-200 bg-white text-slate-600 hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="mb-5 flex flex-wrap items-center gap-1.5" role="group" aria-label="Filtrar por disciplina">
        <span className="mr-1 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Disciplina
        </span>
        <button
          type="button"
          aria-pressed={activeFilterSubject === 'all'}
          onClick={() => handleSelectSubject('all')}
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
            aria-pressed={activeFilterSubject === s.id}
            onClick={() => handleSelectSubject(s.id)}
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

      {q ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <SubjectBadge subject={q.subject} subjects={subjects} />
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                {q.difficulty}
              </span>
              {q.id.startsWith('q-user-') && (
                <button
                  type="button"
                  onClick={() => handleDeleteUserQuestion(q.id)}
                  aria-label="Excluir questão adicionada"
                  title="Excluir questão adicionada"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-700 dark:text-slate-400 dark:hover:bg-rose-950/40 dark:hover:text-rose-300 cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
            <span className="shrink-0 text-xs text-slate-500 dark:text-slate-400">
              {selected && !pool.some((item) => item.id === q?.id)
                ? 'Revisão de erro'
                : `Questão ${(currentIdx % Math.max(1, pool.length)) + 1} de ${pool.length}`}
            </span>
          </div>

          <p
            ref={questionRef}
            tabIndex={-1}
            className="mb-6 text-base font-medium leading-relaxed text-slate-900 outline-none dark:text-white sm:text-lg"
          >
            {q.stem}
          </p>

          <div className="space-y-2.5">
            {q.options.map((opt, idx) => {
              const letter = String.fromCharCode(65 + idx);
              const isChosen = answeredIndex === idx;
              const isCorrect = idx === q.correctIndex;

              let cls =
                'border-slate-200 dark:border-slate-700 hover:border-teal-500 dark:hover:border-teal-500 bg-white dark:bg-slate-950/40';
              if (answeredIndex !== null) {
                if (isCorrect) {
                  cls =
                    'border-emerald-600 bg-emerald-50 dark:border-emerald-500 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200';
                } else if (isChosen && !isCorrect) {
                  cls =
                    'border-rose-600 bg-rose-50 dark:border-rose-500 dark:bg-rose-950/40 text-rose-900 dark:text-rose-200';
                } else {
                  cls =
                    'border-slate-200 bg-white text-slate-500 dark:border-slate-800 dark:bg-slate-950/20 dark:text-slate-400';
                }
              }

              return (
                <button
                  type="button"
                  key={idx}
                  aria-disabled={answeredIndex !== null}
                  onClick={() => handleAnswer(idx)}
                  className={`flex w-full items-start gap-3 rounded-xl border p-3.5 text-left transition-colors ${
                    answeredIndex === null ? 'cursor-pointer' : 'cursor-default'
                  } ${cls}`}
                >
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-current/25 text-xs font-bold">
                    {letter}
                  </span>
                  <span className="flex-1 text-sm leading-relaxed">{opt}</span>
                  {answeredIndex !== null && isCorrect && (
                    <>
                      <span className="sr-only">Resposta correta</span>
                      <CheckCircle2
                        className="h-5 w-5 shrink-0 text-emerald-700 dark:text-emerald-400"
                        aria-hidden="true"
                      />
                    </>
                  )}
                  {answeredIndex !== null && isChosen && !isCorrect && (
                    <>
                      <span className="sr-only">Sua resposta, incorreta</span>
                      <XCircle
                        className="h-5 w-5 shrink-0 text-rose-700 dark:text-rose-400"
                        aria-hidden="true"
                      />
                    </>
                  )}
                </button>
              );
            })}
          </div>

          {answeredIndex !== null && (
            <div
              role="status"
              aria-live="polite"
              className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950"
            >
              <div className="mb-1 text-xs font-bold uppercase tracking-wider text-teal-700 dark:text-teal-400">
                Comentário / Gabarito ({String.fromCharCode(65 + q.correctIndex)})
              </div>
              <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-300">
                {q.explanation}
              </p>
              {q.source && (
                <p className="mt-2 text-xs font-medium text-slate-500 dark:text-slate-400">
                  Fonte: {q.source}
                </p>
              )}
              <div className="mt-4 flex justify-end">
                <button
                  ref={nextButtonRef}
                  type="button"
                  onClick={handleNext}
                  className="min-h-10 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 cursor-pointer"
                >
                  Próxima questão →
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center dark:border-slate-800 dark:bg-slate-900">
          <CheckCircle2
            className="mx-auto mb-2 h-10 w-10 text-teal-600 dark:text-teal-400"
            aria-hidden="true"
          />
          <p className="font-semibold text-slate-900 dark:text-white">
            {viewMode === 'erros'
              ? 'Nenhum erro pendente neste filtro!'
              : filterOrigin === 'minhas'
              ? 'Você ainda não adicionou questões.'
              : 'Nenhuma questão encontrada para estes filtros.'}
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="min-h-10 rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
              >
                Limpar filtros
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowCreate(true)}
              className="inline-flex min-h-10 items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-800 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Nova questão
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
