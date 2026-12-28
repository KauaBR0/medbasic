import React, { useMemo, useState } from 'react';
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

const INPUT_CLS =
  'w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white';

type OriginFilter = 'all' | 'aulas' | 'geral' | 'minhas';

function originOf(q: Question): Exclude<OriginFilter, 'all'> {
  if (q.id.startsWith('q-user-')) return 'minhas';
  if (q.id.startsWith('q-aufrb-')) return 'aulas';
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

  const handleAnswer = (idx: number) => {
    if (!q || answeredIndex !== null) return;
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
    setSelected(null);
    setCurrentIdx((i) => (i + 1) % Math.max(1, pool.length));
  };

  const handleClearHistory = () => {
    if (confirm('Limpar histórico de respostas?')) {
      setAttempts([]);
      setSelected(null);
      setCurrentIdx(0);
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
    if (filledOptionIndices.length < 4 || !newStem.trim() || !newExplanation.trim() || !newSource.trim()) return;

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
    setCurrentIdx(0);
    setSelected(null);
  };

  const handleDeleteUserQuestion = (id: string) => {
    if (!confirm('Excluir esta questão adicionada por você?')) return;
    setQuestions((prev) => prev.filter((item) => item.id !== id));
    setAttempts((prev) => prev.filter((a) => a.questionId !== id));
    setSelected(null);
    setCurrentIdx(0);
  };

  return (
    <div>
      <ModuleHeader
        title="Banco de Questões (QBank)"
        description={`Modo Tutor com gabarito comentado e caderno de erros · ${questions.length} questões disponíveis.`}
        actions={
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setViewMode('tutor');
                setCurrentIdx(0);
                setSelected(null);
              }}
              className={`px-3 py-1.5 text-sm rounded-lg font-medium cursor-pointer ${
                viewMode === 'tutor'
                  ? 'bg-teal-600 text-white'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700'
              }`}
            >
              Modo Tutor
            </button>
            <button
              type="button"
              onClick={() => {
                setViewMode('erros');
                setCurrentIdx(0);
                setSelected(null);
              }}
              className={`px-3 py-1.5 text-sm rounded-lg font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                viewMode === 'erros'
                  ? 'bg-rose-600 text-white'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700'
              }`}
            >
              <BookMarked className="w-4 h-4" />
              Erros ({wrongIds.size})
            </button>
            <button
              type="button"
              onClick={() => setShowCreate((v) => !v)}
              className="px-3 py-1.5 text-sm rounded-lg font-medium bg-slate-900 dark:bg-white text-white dark:text-slate-900 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Nova questão
            </button>
            <button
              type="button"
              onClick={handleClearHistory}
              aria-label="Limpar histórico de respostas"
              title="Limpar histórico"
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            <SubjectManager {...subjectManagementProps} subjects={subjects} />
          </div>
        }
      />

      <div className="mb-5 p-3 rounded-xl bg-teal-50/70 dark:bg-teal-950/30 border border-teal-200/70 dark:border-teal-900 text-xs text-teal-900 dark:text-teal-200 leading-relaxed flex items-start gap-2">
        <Info className="w-4 h-4 shrink-0 mt-0.5" />
        <p>
          <strong>Origem e uso:</strong> o banco reúne questões didáticas originais do ciclo básico e questões montadas a partir dos slides/resumos das suas aulas (filtro <strong>Minhas aulas · UFRB</strong>), todas com gabarito comentado e fonte.
          Para o dia a dia, adicione questões das próprias listas, resumos e grupos de estudo pelo botão <strong>Nova questão</strong>, ou restaure seu JSON via <strong>Backup / Restaurar</strong> no menu lateral.
          Não distribuímos nem incentivamos copiar bancos comerciais protegidos (UWorld/AMBOSS/etc.); use fontes que você tem direito de estudar e sempre confira o gabarito com o material oficial.
        </p>
      </div>

      {showCreate && (
        <form
          onSubmit={handleCreate}
          className="mb-5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 shadow-sm space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-bold text-slate-900 dark:text-white">Nova questão (adicionar ao seu banco)</h3>
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              aria-label="Fechar formulário de nova questão"
              className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
            >
              Fechar
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="text-xs text-slate-600 dark:text-slate-400">
              Disciplina
              <select
                value={activeCreateSubject}
                onChange={(e) => setNewSubject(e.target.value as SubjectId)}
                className={INPUT_CLS + ' mt-1'}
              >
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </label>
            <label className="text-xs text-slate-600 dark:text-slate-400">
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

          <label className="block text-xs text-slate-600 dark:text-slate-400">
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
            <div className="text-xs text-slate-600 dark:text-slate-400 mb-1.5">
              Alternativas (preencha de 4 a 5; a 5ª é opcional)
            </div>
            <div className="space-y-2">
              {newOptions.map((opt, i) => (
                <div key={i} className="flex items-center gap-2">
                  <span className="w-6 text-center text-xs font-bold text-slate-500">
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="text-xs text-slate-600 dark:text-slate-400">
              Gabarito
              <select
                value={filledOptionIndices.includes(newCorrectIndex) ? newCorrectIndex : (filledOptionIndices[0] ?? 0)}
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
            <label className="text-xs text-slate-600 dark:text-slate-400">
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

          <label className="block text-xs text-slate-600 dark:text-slate-400">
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
              className="px-4 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={filledOptionIndices.length < 4}
              className="px-4 py-2 text-sm rounded-lg bg-teal-600 hover:bg-teal-700 text-white font-semibold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Salvar questão
            </button>
          </div>
        </form>
      )}

      <div className="flex flex-wrap items-center gap-1.5 mb-3">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 mr-1">
          Origem
        </span>
        {(
          [
            ['all', 'Todas'],
            ['aulas', 'Minhas aulas · UFRB'],
            ['geral', 'Banco geral'],
            ['minhas', 'Adicionadas por mim'],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            onClick={() => {
              setFilterOrigin(value);
              setCurrentIdx(0);
              setSelected(null);
            }}
            className={`px-2.5 py-1 rounded-full text-xs font-medium cursor-pointer ${
              filterOrigin === value
                ? 'bg-indigo-600 text-white'
                : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap gap-1.5 mb-5">
        <button
          type="button"
          onClick={() => {
            setFilterSubject('all');
            setCurrentIdx(0);
            setSelected(null);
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
              setCurrentIdx(0);
              setSelected(null);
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

      {q ? (
        <div className="max-w-3xl mx-auto rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-sm">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div className="flex items-center gap-2">
              <SubjectBadge subject={q.subject} subjects={subjects} />
              <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-medium">
                {q.difficulty}
              </span>
              {q.id.startsWith('q-user-') && (
                <button
                  type="button"
                  onClick={() => handleDeleteUserQuestion(q.id)}
                  aria-label="Excluir questão adicionada"
                  title="Excluir questão adicionada"
                  className="p-1 text-slate-400 hover:text-rose-500 cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
            </div>
            <span className="text-xs text-slate-500">
              {selected && !pool.some((item) => item.id === q?.id)
                ? 'Revisão de erro'
                : `Questão ${(currentIdx % Math.max(1, pool.length)) + 1} de ${pool.length}`}
            </span>
          </div>

          <p className="text-base sm:text-lg font-medium text-slate-900 dark:text-white leading-relaxed mb-6">
            {q.stem}
          </p>

          <div className="space-y-2.5">
            {q.options.map((opt, idx) => {
              const letter = String.fromCharCode(65 + idx);
              const isChosen = answeredIndex === idx;
              const isCorrect = idx === q.correctIndex;

              let cls =
                'border-slate-200 dark:border-slate-700 hover:border-teal-400 dark:hover:border-teal-600 bg-white dark:bg-slate-950/40';
              if (answeredIndex !== null) {
                if (isCorrect) {
                  cls =
                    'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200';
                } else if (isChosen && !isCorrect) {
                  cls =
                    'border-rose-500 bg-rose-50 dark:bg-rose-950/40 text-rose-900 dark:text-rose-200';
                } else {
                  cls = 'border-slate-200 dark:border-slate-800 opacity-60';
                }
              }

              return (
                <button
                  type="button"
                  key={idx}
                  disabled={answeredIndex !== null}
                  onClick={() => handleAnswer(idx)}
                  className={`w-full text-left flex items-start gap-3 p-3.5 rounded-xl border transition-all cursor-pointer disabled:cursor-default ${cls}`}
                >
                  <span className="w-6 h-6 rounded-full border border-current/25 flex items-center justify-center text-xs font-bold shrink-0 mt-0.5">
                    {letter}
                  </span>
                  <span className="text-sm leading-relaxed flex-1">{opt}</span>
                  {answeredIndex !== null && isCorrect && (
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                  )}
                  {answeredIndex !== null && isChosen && !isCorrect && (
                    <XCircle className="w-5 h-5 text-rose-600 shrink-0" />
                  )}
                </button>
              );
            })}
          </div>

          {answeredIndex !== null && (
            <div className="mt-6 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-4">
              <div className="text-xs font-bold uppercase tracking-wider text-teal-600 dark:text-teal-400 mb-1">
                Comentário / Gabarito ({String.fromCharCode(65 + q.correctIndex)})
              </div>
              <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                {q.explanation}
              </p>
              {q.source && (
                <p className="text-xs text-slate-500 mt-2 font-medium">Fonte: {q.source}</p>
              )}
              <div className="mt-4 flex justify-end">
                <button
                  type="button"
                  onClick={handleNext}
                  className="px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold cursor-pointer"
                >
                  Próxima questão →
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-10 text-center">
          <CheckCircle2 className="w-10 h-10 text-teal-500 mx-auto mb-2" />
          <p className="font-semibold text-slate-900 dark:text-white">
            {viewMode === 'erros'
              ? 'Nenhum erro pendente neste filtro!'
              : 'Nenhuma questão encontrada para esta disciplina.'}
          </p>
        </div>
      )}
    </div>
  );
}
