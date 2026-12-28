import { useEffect, useMemo, useRef, useState, type ChangeEvent } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileText,
  Loader2,
  RefreshCw,
  Upload,
  X,
} from 'lucide-react';
import type { Flashcard, Subject, SubjectId } from '../types';
import { todayISO } from '../lib/fsrs';
import {
  buildAnkiImportPlan,
  guessSubjectId,
  type AnkiParseResult,
} from '../lib/ankiCore';

interface AnkiImportDialogProps {
  cards: Flashcard[];
  subjects: Subject[];
  onApply: (finalCards: Flashcard[], distinctSubjects: SubjectId[]) => void;
  onClose: () => void;
}

type Stage = 'pick' | 'loading' | 'preview' | 'done';

interface DoneResult {
  newCount: number;
  updatedCount: number;
  unchangedCount: number;
  keptExistingCount: number;
  selectedCount: number;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} KB`;
  }
  return `${(bytes / (1024 * 1024)).toLocaleString('pt-BR', { maximumFractionDigits: 2 })} MB`;
}

function countCards(n: number): string {
  return `${n.toLocaleString('pt-BR')} ${n === 1 ? 'card' : 'cards'}`;
}

export function AnkiImportDialog({ cards, subjects, onApply, onClose }: AnkiImportDialogProps) {
  const [stage, setStage] = useState<Stage>('pick');
  const [fileName, setFileName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [parsed, setParsed] = useState<AnkiParseResult | null>(null);
  const [mapping, setMapping] = useState<Record<string, SubjectId>>({});
  const [defaultSubject, setDefaultSubject] = useState<SubjectId>(subjects[0]?.id ?? '');
  const [selectedDecks, setSelectedDecks] = useState<Set<string>>(new Set());
  const [updateExisting, setUpdateExisting] = useState(true);
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [result, setResult] = useState<DoneResult | null>(null);
  const [dragging, setDragging] = useState(false);
  const today = useMemo(() => todayISO(), []);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const requestRef = useRef(0);
  const closeRef = useRef(onClose);
  const canClose = stage !== 'loading' && !importing;
  const canCloseRef = useRef(canClose);

  useEffect(() => {
    closeRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    canCloseRef.current = canClose;
  }, [canClose]);

  const requestClose = () => {
    if (!canCloseRef.current) return;
    onClose();
  };

  // Focus the dialog, lock background scroll, close on Escape and keep Tab inside it.
  useEffect(() => {
    const previouslyFocused = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const panel = dialogRef.current;
    panel?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (canCloseRef.current) {
          event.preventDefault();
          closeRef.current();
        }
        return;
      }
      if (event.key !== 'Tab' || !panel) return;
      const focusables = Array.from(
        panel.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      ).filter((element) => element.offsetParent !== null);
      if (!focusables.length) {
        event.preventDefault();
        panel.focus();
        return;
      }
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement;
      const outside = !panel.contains(active);
      if (event.shiftKey) {
        if (active === first || active === panel || outside) {
          event.preventDefault();
          last.focus();
        }
      } else if (active === last || outside) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
      previouslyFocused?.focus?.();
    };
  }, []);

  // When the stage changes, the control that was focused may unmount (e.g. the
  // file picker or Import button). Bring focus back into the dialog so Tab and
  // screen readers never fall into the page behind it.
  useEffect(() => {
    const panel = dialogRef.current;
    if (panel && !panel.contains(document.activeElement)) panel.focus();
  }, [stage]);

  const effectiveMapping = useMemo(() => {
    const map: Record<string, SubjectId> = {};
    if (!parsed) return map;
    const valid = new Set(subjects.map((subject) => subject.id));
    const fallback = valid.has(defaultSubject) ? defaultSubject : subjects[0]?.id ?? '';
    for (const deck of parsed.decks) {
      const chosen = mapping[deck.name];
      map[deck.name] = chosen && valid.has(chosen) ? chosen : fallback;
    }
    return map;
  }, [parsed, mapping, defaultSubject, subjects]);

  const plan = useMemo(() => {
    if (!parsed) return null;
    const fallbackSubject = subjects.some((subject) => subject.id === defaultSubject)
      ? defaultSubject
      : subjects[0]?.id ?? '';
    return buildAnkiImportPlan(cards, parsed, {
      mapping: effectiveMapping,
      selectedDecks: [...selectedDecks],
      updateExisting,
      defaultSubject: fallbackSubject,
      today,
    });
  }, [cards, parsed, effectiveMapping, selectedDecks, updateExisting, defaultSubject, subjects, today]);

  const resetToPick = () => {
    requestRef.current += 1;
    setStage('pick');
    setFileName('');
    setError(null);
    setImportError(null);
    setParsed(null);
    setResult(null);
    setMapping({});
    setSelectedDecks(new Set());
    setUpdateExisting(true);
    setDragging(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleFile = async (file: File) => {
    const token = requestRef.current + 1;
    requestRef.current = token;
    setFileName(file.name);
    setError(null);
    setImportError(null);
    setParsed(null);
    setResult(null);
    setStage('loading');
    try {
      const { parseAnkiFile } = await import('../lib/ankiRuntime');
      const parsedResult = await parseAnkiFile(file);
      if (requestRef.current !== token) return;

      const guesses: Record<string, SubjectId> = {};
      const weights = new Map<SubjectId, number>();
      for (const deck of parsedResult.decks) {
        const guess = guessSubjectId(deck.name, subjects);
        if (guess) {
          guesses[deck.name] = guess;
          weights.set(guess, (weights.get(guess) ?? 0) + deck.count);
        }
      }
      let fallback = subjects[0]?.id ?? '';
      let bestWeight = 0;
      for (const [id, weight] of weights) {
        if (weight > bestWeight) {
          bestWeight = weight;
          fallback = id;
        }
      }
      setMapping(guesses);
      setDefaultSubject(fallback);
      setSelectedDecks(new Set(parsedResult.decks.map((deck) => deck.name)));
      setUpdateExisting(true);
      setParsed(parsedResult);
      setStage('preview');
    } catch (caught) {
      if (requestRef.current !== token) return;
      setError(caught instanceof Error ? caught.message : 'Não foi possível ler o arquivo do Anki.');
      setStage('pick');
    }
  };

  const onInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (file) void handleFile(file);
  };

  const toggleDeck = (name: string) => {
    setSelectedDecks((previous) => {
      const next = new Set(previous);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  };

  const actionableCount = (plan?.newCount ?? 0) + (plan?.updatedCount ?? 0);

  const handleImport = () => {
    if (!parsed || !plan || importing) return;
    if (plan.selectedCount === 0) {
      setImportError('Selecione ao menos um baralho com cards para importar.');
      return;
    }
    if (actionableCount === 0) {
      setImportError('Nada para importar: os cards selecionados já existem e estão iguais aos atuais.');
      return;
    }
    if (!subjects.length) {
      setImportError('Crie uma disciplina antes de importar os flashcards.');
      return;
    }
    setImportError(null);
    const probeKey = '__medbasic_anki_import_probe__';
    try {
      localStorage.setItem(probeKey, JSON.stringify(plan.finalCards));
      localStorage.removeItem(probeKey);
    } catch {
      try {
        localStorage.removeItem(probeKey);
      } catch {
        // ignore
      }
      setImportError(
        'Não há espaço suficiente no armazenamento local do navegador para esses cards. Desmarque alguns baralhos ou remova cards antigos e tente novamente. Nada foi alterado.'
      );
      return;
    }
    setImporting(true);
    try {
      onApply(plan.finalCards, plan.distinctSubjects);
      setResult({
        newCount: plan.newCount,
        updatedCount: plan.updatedCount,
        unchangedCount: plan.unchangedCount,
        keptExistingCount: plan.keptExistingCount,
        selectedCount: plan.selectedCount,
      });
      setStage('done');
    } catch {
      setImportError('Não foi possível concluir a importação. Nenhum dado foi alterado.');
    } finally {
      setImporting(false);
    }
  };

  const totalSkipped = parsed ? parsed.skipped.reduce((sum, item) => sum + item.count, 0) : 0;
  const unmappedDecks = parsed
    ? parsed.decks.filter((deck) => {
        const chosen = mapping[deck.name];
        return !chosen || !subjects.some((subject) => subject.id === chosen);
      })
    : [];

  const summaryTiles = (
    <dl className="grid grid-cols-3 gap-2.5 sm:gap-3">
      <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
        <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">Cards encontrados</dt>
        <dd className="mt-1 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
          {parsed?.cards.length.toLocaleString('pt-BR') ?? 0}
        </dd>
      </div>
      <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
        <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">Baralhos</dt>
        <dd className="mt-1 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
          {parsed?.decks.length.toLocaleString('pt-BR') ?? 0}
        </dd>
      </div>
      <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
        <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">Ignorados</dt>
        <dd className="mt-1 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
          {totalSkipped.toLocaleString('pt-BR')}
        </dd>
      </div>
    </dl>
  );

  const skippedNotice =
    parsed && (parsed.warnings.length > 0 || parsed.skipped.length > 0) ? (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200">
        <div className="flex items-start gap-2">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div className="min-w-0 space-y-1.5">
            {parsed.warnings.map((warning) => (
              <p key={warning}>{warning}</p>
            ))}
            {parsed.skipped.length > 0 && (
              <ul className="space-y-0.5">
                {parsed.skipped.map((item) => (
                  <li key={item.reason}>
                    {item.message}: <span className="font-semibold tabular-nums">{item.count}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    ) : null;

  const panel = (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 sm:p-6"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) requestClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="anki-import-title"
        tabIndex={-1}
        className="relative flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl outline-none dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4 dark:border-slate-800 sm:px-6">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wide text-teal-700 dark:text-teal-400">
              Flashcards
            </p>
            <h2
              id="anki-import-title"
              className="mt-0.5 text-lg font-bold text-slate-900 dark:text-white"
            >
              Importar do Anki
            </h2>
            {fileName && stage !== 'done' && (
              <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400" title={fileName}>
                Arquivo: {fileName}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={requestClose}
            disabled={!canClose}
            aria-label="Fechar importação do Anki"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 disabled:cursor-not-allowed disabled:opacity-40 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto p-5 sm:p-6">
          {stage === 'pick' && (
            <div className="space-y-4">
              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-200"
                >
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <p>{error}</p>
                </div>
              )}

              <div
                role="group"
                aria-label="Selecionar arquivo exportado do Anki"
                onDragOver={(event) => {
                  event.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(event) => {
                  event.preventDefault();
                  setDragging(false);
                  const file = event.dataTransfer.files?.[0];
                  if (file) void handleFile(file);
                }}
                className={`flex flex-col items-center justify-center rounded-2xl border-2 border-dashed px-4 py-8 text-center transition-colors sm:py-10 ${
                  dragging
                    ? 'border-teal-600 bg-teal-50 dark:border-teal-400 dark:bg-teal-950/30'
                    : 'border-slate-300 bg-slate-50/70 dark:border-slate-700 dark:bg-slate-950/40'
                }`}
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-teal-100 text-teal-700 dark:bg-teal-950/60 dark:text-teal-300">
                  <Upload className="h-5 w-5" />
                </div>
                <p className="mt-3 text-base font-semibold text-slate-900 dark:text-white">
                  Arraste o arquivo do Anki aqui
                </p>
                <p className="mt-1 max-w-md text-sm text-slate-600 dark:text-slate-400">
                  Ou escolha um arquivo <span className="font-semibold">.apkg</span> (baralho exportado)
                  ou <span className="font-semibold">.txt</span> (Notas em texto simples).
                </p>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-teal-800 cursor-pointer"
                >
                  <FileText className="h-4 w-4" />
                  Escolher arquivo
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".apkg,.txt,.tsv,application/zip,text/plain"
                  className="hidden"
                  onChange={onInputChange}
                />
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-700 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
                <h3 className="font-semibold text-slate-900 dark:text-white">
                  Tudo é processado neste navegador
                </h3>
                <p className="mt-1 text-slate-600 dark:text-slate-400">
                  O arquivo não é enviado para nenhum servidor. Você verá uma prévia para escolher os
                  baralhos e a disciplina de cada um antes de importar.
                </p>
                <ul className="mt-3 list-disc space-y-1 pl-5 text-xs text-slate-600 dark:text-slate-400">
                  <li>Imagens e áudios não são importados; os cards mantêm os marcadores [imagem] e [som].</li>
                  <li>Image Occlusion é ignorado e aparece no relatório da importação.</li>
                  <li>Cloze vira cards de frente/verso (uma lacuna por card), com a dica entre colchetes.</li>
                  <li>Cards novos entram com revisão para hoje; reimportar atualiza pelo mesmo ID em vez de duplicar.</li>
                  <li>Limites: até 20.000 cards e 100 MB por pacote (.txt até 25 MB), além do espaço do armazenamento local (~5 MB).</li>
                </ul>
              </div>
            </div>
          )}

          {stage === 'loading' && (
            <div className="flex flex-col items-center justify-center py-12 text-center" role="status" aria-live="polite">
              <Loader2 className="h-9 w-9 animate-spin text-teal-700 dark:text-teal-400" />
              <p className="mt-4 text-base font-semibold text-slate-900 dark:text-white">
                Lendo “{fileName}”…
              </p>
              <p className="mt-1 max-w-sm text-sm text-slate-600 dark:text-slate-400">
                Descompactando e convertendo os cards no seu navegador. Pacotes grandes podem levar alguns
                segundos.
              </p>
            </div>
          )}

          {stage === 'preview' && parsed && (
            <div className="space-y-5">
              {parsed.cards.length === 0 ? (
                <div className="space-y-4">
                  {summaryTiles}
                  {skippedNotice}
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-700 dark:border-slate-800 dark:bg-slate-950/40 dark:text-slate-300">
                    <p className="font-semibold text-slate-900 dark:text-white">
                      Nenhum card compatível encontrado neste arquivo.
                    </p>
                    <p className="mt-1 text-slate-600 dark:text-slate-400">
                      Verifique se o arquivo é uma exportação de baralho do Anki (.apkg) ou de notas em texto
                      simples (.txt) com pelo menos frente e verso.
                    </p>
                  </div>
                </div>
              ) : (
                <>
                  {summaryTiles}
                  {skippedNotice}

                  <section aria-labelledby="anki-decks-heading" className="space-y-3">
                    <div className="flex flex-wrap items-end justify-between gap-2">
                      <div>
                        <h3
                          id="anki-decks-heading"
                          className="text-sm font-semibold text-slate-900 dark:text-white"
                        >
                          Baralhos e disciplinas
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Desmarque o que não quiser importar e ajuste a disciplina de destino.
                        </p>
                      </div>
                      {parsed.decks.length > 1 && (
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() => setSelectedDecks(new Set(parsed.decks.map((deck) => deck.name)))}
                            className="min-h-8 rounded-lg px-2.5 py-1 text-xs font-medium text-teal-700 hover:bg-teal-50 dark:text-teal-300 dark:hover:bg-teal-950/40 cursor-pointer"
                          >
                            Selecionar todos
                          </button>
                          <button
                            type="button"
                            onClick={() => setSelectedDecks(new Set())}
                            className="min-h-8 rounded-lg px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
                          >
                            Limpar seleção
                          </button>
                        </div>
                      )}
                    </div>

                    {unmappedDecks.length > 0 && (
                      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-950/40">
                        <label
                          htmlFor="anki-default-subject"
                          className="text-xs font-medium text-slate-700 dark:text-slate-300"
                        >
                          Disciplina padrão para {unmappedDecks.length}{' '}
                          {unmappedDecks.length === 1 ? 'baralho sem correspondência' : 'baralhos sem correspondência'}
                        </label>
                        <select
                          id="anki-default-subject"
                          value={defaultSubject}
                          onChange={(event) => setDefaultSubject(event.target.value)}
                          className="field sm:w-56"
                        >
                          {subjects.map((subject) => (
                            <option key={subject.id} value={subject.id}>
                              {subject.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
                      {parsed.decks.map((deck, index) => {
                        const checked = selectedDecks.has(deck.name);
                        const checkboxId = `anki-deck-${index}`;
                        const mapped = mapping[deck.name];
                        const hasOwnMapping = Boolean(mapped && subjects.some((s) => s.id === mapped));
                        return (
                          <li key={deck.name} className="flex flex-wrap items-center gap-x-3 gap-y-2 p-3">
                            <input
                              id={checkboxId}
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleDeck(deck.name)}
                              className="h-4 w-4 shrink-0 accent-teal-700 dark:accent-teal-500"
                            />
                            <label htmlFor={checkboxId} className="min-w-0 flex-1 cursor-pointer">
                              <span
                                className={`block truncate text-sm font-medium ${
                                  checked
                                    ? 'text-slate-900 dark:text-white'
                                    : 'text-slate-500 line-through dark:text-slate-500'
                                }`}
                                title={deck.name}
                              >
                                {deck.name}
                              </span>
                              <span className="text-xs text-slate-500 tabular-nums dark:text-slate-400">
                                {countCards(deck.count)}
                                {!hasOwnMapping && checked && subjects.length > 0
                                  ? ' · usando a disciplina padrão'
                                  : ''}
                              </span>
                            </label>
                            <select
                              value={effectiveMapping[deck.name] ?? ''}
                              onChange={(event) =>
                                setMapping((previous) => ({
                                  ...previous,
                                  [deck.name]: event.target.value,
                                }))
                              }
                              disabled={!checked || subjects.length === 0}
                              aria-label={`Disciplina de destino para o baralho ${deck.name}`}
                              className="field w-full disabled:opacity-50 sm:w-48"
                            >
                              {subjects.map((subject) => (
                                <option key={subject.id} value={subject.id}>
                                  {subject.name}
                                </option>
                              ))}
                            </select>
                          </li>
                        );
                      })}
                    </ul>
                  </section>

                  <section aria-labelledby="anki-options-heading" className="space-y-3">
                    <h3
                      id="anki-options-heading"
                      className="text-sm font-semibold text-slate-900 dark:text-white"
                    >
                      Opções e resumo
                    </h3>
                    <label
                      htmlFor="anki-update-existing"
                      className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900"
                    >
                      <input
                        id="anki-update-existing"
                        type="checkbox"
                        checked={updateExisting}
                        onChange={(event) => setUpdateExisting(event.target.checked)}
                        className="mt-0.5 h-4 w-4 shrink-0 accent-teal-700 dark:accent-teal-500"
                      />
                      <span className="min-w-0">
                        <span className="block text-sm font-medium text-slate-900 dark:text-white">
                          Atualizar cards já existentes (mesmo ID)
                        </span>
                        <span className="mt-0.5 block text-xs text-slate-500 dark:text-slate-400">
                          Mantém o progresso de revisão (FSRS) e atualiza frente, verso, fonte, tags e
                          disciplina. Desmarcado, os cards já existentes ficam como estão.
                        </span>
                      </span>
                    </label>

                    <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/40">
                      <dl className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                        <div>
                          <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">Novos</dt>
                          <dd className="text-xl font-bold tabular-nums text-teal-700 dark:text-teal-400">
                            {plan?.newCount.toLocaleString('pt-BR') ?? 0}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">
                            Atualizados
                          </dt>
                          <dd className="text-xl font-bold tabular-nums text-blue-700 dark:text-blue-400">
                            {plan?.updatedCount.toLocaleString('pt-BR') ?? 0}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">
                            Já iguais (ignorados)
                          </dt>
                          <dd className="text-xl font-bold tabular-nums text-slate-700 dark:text-slate-200">
                            {plan?.unchangedCount.toLocaleString('pt-BR') ?? 0}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">
                            Mantidos sem atualizar
                          </dt>
                          <dd className="text-xl font-bold tabular-nums text-slate-700 dark:text-slate-200">
                            {plan?.keptExistingCount.toLocaleString('pt-BR') ?? 0}
                          </dd>
                        </div>
                      </dl>
                      <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                        Selecionados: <span className="font-semibold tabular-nums text-slate-700 dark:text-slate-200">
                          {plan?.selectedCount.toLocaleString('pt-BR') ?? 0} de {parsed.cards.length.toLocaleString('pt-BR')}
                        </span>{' '}
                        cards · Tamanho estimado no navegador:{' '}
                        <span className="font-semibold tabular-nums text-slate-700 dark:text-slate-200">
                          {formatBytes(plan?.estimatedBytes ?? 0)}
                        </span>
                        . Cards novos entram com revisão para hoje e sem histórico anterior.
                      </p>
                      {plan && plan.estimatedBytes > 4.5 * 1024 * 1024 && (
                        <p className="mt-2 flex items-start gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-300">
                          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                          Perto do limite típico do armazenamento local (~5 MB). Se faltar espaço, importe
                          menos baralhos por vez.
                        </p>
                      )}
                    </div>
                    {!subjects.length && (
                      <p className="text-sm font-medium text-amber-700 dark:text-amber-300">
                        Crie uma disciplina antes de importar os flashcards.
                      </p>
                    )}
                    {importError && (
                      <div
                        role="alert"
                        className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-rose-200"
                      >
                        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                        <p>{importError}</p>
                      </div>
                    )}
                  </section>
                </>
              )}
            </div>
          )}

          {stage === 'done' && result && (
            <div className="py-2 text-center">
              <CheckCircle2 className="mx-auto h-12 w-12 text-teal-600 dark:text-teal-400" />
              <h3 className="mt-3 text-lg font-bold text-slate-900 dark:text-white">
                Importação concluída
              </h3>
              <p className="mx-auto mt-1 max-w-md text-sm text-slate-600 dark:text-slate-400">
                Os cards do Anki já estão nos seus flashcards. Os cards novos ficaram disponíveis para
                revisão hoje.
              </p>
              <dl className="mx-auto mt-5 grid max-w-lg grid-cols-2 gap-2.5 sm:grid-cols-4">
                <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
                  <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">Novos</dt>
                  <dd className="mt-0.5 text-2xl font-bold tabular-nums text-teal-700 dark:text-teal-400">
                    {result.newCount.toLocaleString('pt-BR')}
                  </dd>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
                  <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">Atualizados</dt>
                  <dd className="mt-0.5 text-2xl font-bold tabular-nums text-blue-700 dark:text-blue-400">
                    {result.updatedCount.toLocaleString('pt-BR')}
                  </dd>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
                  <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">Já iguais</dt>
                  <dd className="mt-0.5 text-2xl font-bold tabular-nums text-slate-700 dark:text-slate-200">
                    {result.unchangedCount.toLocaleString('pt-BR')}
                  </dd>
                </div>
                <div className="rounded-xl border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900">
                  <dt className="text-xs font-medium text-slate-500 dark:text-slate-400">Sem atualizar</dt>
                  <dd className="mt-0.5 text-2xl font-bold tabular-nums text-slate-700 dark:text-slate-200">
                    {result.keptExistingCount.toLocaleString('pt-BR')}
                  </dd>
                </div>
              </dl>
              <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
                {countCards(result.selectedCount)} selecionados. Os cards importados já aparecem em “Todos” e
                os novos estão disponíveis na fila de revisão de hoje.
              </p>
            </div>
          )}
        </div>

        {stage === 'preview' && parsed && parsed.cards.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 px-5 py-4 dark:border-slate-800 sm:px-6">
            <button
              type="button"
              onClick={resetToPick}
              disabled={importing}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-300 px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
            >
              <RefreshCw className="h-4 w-4" />
              Escolher outro arquivo
            </button>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={requestClose}
                disabled={importing}
                className="min-h-10 rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleImport}
                disabled={importing || !plan || actionableCount === 0 || !subjects.length}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-teal-800 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
              >
                {importing ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Upload className="h-4 w-4" />
                )}
                {importing
                  ? 'Importando…'
                  : actionableCount > 0
                    ? `Importar ${countCards(actionableCount)}`
                    : 'Nada para importar'}
              </button>
            </div>
          </div>
        )}

        {stage === 'preview' && parsed && parsed.cards.length === 0 && (
          <div className="flex flex-wrap justify-end gap-2 border-t border-slate-200 px-5 py-4 dark:border-slate-800 sm:px-6">
            <button
              type="button"
              onClick={resetToPick}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-300 px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
            >
              <RefreshCw className="h-4 w-4" />
              Escolher outro arquivo
            </button>
            <button
              type="button"
              onClick={requestClose}
              className="min-h-10 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-teal-800 cursor-pointer"
            >
              Fechar
            </button>
          </div>
        )}

        {stage === 'done' && (
          <div className="flex flex-wrap justify-end gap-2 border-t border-slate-200 px-5 py-4 dark:border-slate-800 sm:px-6">
            <button
              type="button"
              onClick={resetToPick}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-300 px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
            >
              <RefreshCw className="h-4 w-4" />
              Importar outro arquivo
            </button>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-teal-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-teal-800 cursor-pointer"
            >
              Ver meus flashcards
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );

  return createPortal(panel, document.body);
}
