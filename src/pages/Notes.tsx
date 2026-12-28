import React, { useEffect, useRef, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import {
  Plus,
  Trash2,
  Eye,
  EyeOff,
  Edit3,
  BookOpen,
  Folder,
  FolderPlus,
  Mic,
  Square,
  Download,
} from 'lucide-react';
import type { CornellNote, NoteFolder, Subject, SubjectId } from '../types';
import { formatLocalISO } from '../lib/fsrs';
import { formatDateBR } from '../lib/format';
import { ModuleHeader } from '../components/ModuleHeader';
import { SubjectBadge } from '../components/SubjectBadge';
import { SubjectManager, type SubjectManagementProps } from '../components/SubjectManager';
import {
  createLocalSpeechRecognition,
  getLocalSpeechAvailability,
  installLocalSpeechLanguage,
  prepareTranscript,
  type LocalSpeechAvailability,
  type LocalSpeechRecognition,
  type TranscriptRefiner,
} from '../lib/transcription';

interface NotesProps extends SubjectManagementProps {
  notes: CornellNote[];
  setNotes: React.Dispatch<React.SetStateAction<CornellNote[]>>;
  folders: NoteFolder[];
  setFolders: React.Dispatch<React.SetStateAction<NoteFolder[]>>;
  subjects: Subject[];
  isActive: boolean;
  transcriptRefiner?: TranscriptRefiner;
}

function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export function Notes({
  notes,
  setNotes,
  folders,
  setFolders,
  subjects,
  isActive,
  transcriptRefiner,
  ...subjectManagementProps
}: NotesProps) {
  const [selectedId, setSelectedId] = useState<string>(notes[0]?.id ?? '');
  const [editing, setEditing] = useState(false);
  const [recallBlur, setRecallBlur] = useState(false);
  const [folderFilter, setFolderFilter] = useState('all');
  const [folderFormOpen, setFolderFormOpen] = useState(false);
  const [folderName, setFolderName] = useState('');
  const [folderSubject, setFolderSubject] = useState<SubjectId>(subjects[0]?.id ?? 'anatomia');
  const [folderError, setFolderError] = useState('');
  const [speechAvailability, setSpeechAvailability] = useState<
    'checking' | LocalSpeechAvailability
  >(() => (window.isSecureContext ? 'checking' : 'unavailable'));
  const [isInstallingLanguage, setIsInstallingLanguage] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [transcriptionDraft, setTranscriptionDraft] = useState('');
  const [transcriptionNoteId, setTranscriptionNoteId] = useState<string | null>(null);
  const [transcriptionError, setTranscriptionError] = useState('');
  const [isPreparingTranscript, setIsPreparingTranscript] = useState(false);
  const recognitionRef = useRef<LocalSpeechRecognition | null>(null);

  const activeFolderFilter =
    folderFilter === 'all' ||
    folderFilter === 'unfiled' ||
    folders.some((folder) => folder.id === folderFilter)
      ? folderFilter
      : 'all';
  const activeFolderSubject = subjects.some((subject) => subject.id === folderSubject)
    ? folderSubject
    : subjects[0]?.id ?? '';
  const visibleNotes = notes
    .filter((note) => {
      if (activeFolderFilter === 'all') return true;
      if (activeFolderFilter === 'unfiled') return !note.folderId;
      return note.folderId === activeFolderFilter;
    })
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const active = visibleNotes.find((note) => note.id === selectedId) ?? visibleNotes[0] ?? null;
  const activeFolder = active?.folderId
    ? folders.find((folder) => folder.id === active.folderId)
    : undefined;
  const subjectsWithFolders = subjects.filter((subject) =>
    folders.some((folder) => folder.subject === subject.id)
  );
  const transcriptionTargetNote = transcriptionNoteId
    ? notes.find((note) => note.id === transcriptionNoteId) ?? null
    : active;

  useEffect(() => {
    if (!window.isSecureContext) return;
    let isCurrent = true;
    getLocalSpeechAvailability()
      .then((availability) => {
        if (isCurrent) setSpeechAvailability(availability);
      })
      .catch((error: unknown) => {
        if (!isCurrent) return;
        setSpeechAvailability('unavailable');
        setTranscriptionError(
          error instanceof Error
            ? `Não foi possível verificar o suporte local: ${error.message}`
            : 'Não foi possível verificar o suporte à transcrição local.'
        );
      });
    return () => {
      isCurrent = false;
      recognitionRef.current?.abort();
      recognitionRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!isActive) recognitionRef.current?.stop();
  }, [isActive]);

  const updateActive = (patch: Partial<CornellNote>) => {
    if (!active) return;
    setNotes((prev) =>
      prev.map((n) =>
        n.id === active.id
          ? { ...n, ...patch, updatedAt: formatLocalISO(new Date()) }
          : n
      )
    );
  };

  const handleNew = () => {
    const targetFolder = folders.find((folder) => folder.id === activeFolderFilter);
    const id = createId('note');
    const note: CornellNote = {
      id,
      subject: targetFolder?.subject ?? active?.subject ?? subjects[0]?.id ?? 'anatomia',
      folderId: targetFolder?.id,
      title: 'Nova nota Cornell',
      cues: 'Pergunta-chave 1?\nPergunta-chave 2?',
      content: '### Tópico\n- Escreva suas anotações em **Markdown** aqui.',
      summary: 'Resumo curto com as 1–2 ideias centrais.',
      tags: [],
      updatedAt: formatLocalISO(new Date()),
    };
    setNotes((prev) => [note, ...prev]);
    setSelectedId(id);
    setRecallBlur(false);
    setEditing(true);
  };

  const handleCreateFolder = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedName = folderName.trim();
    if (!trimmedName) {
      setFolderError('Digite um nome para a pasta.');
      return;
    }
    const duplicate = folders.some(
      (folder) =>
        folder.subject === activeFolderSubject &&
        folder.name.trim().toLocaleLowerCase() === trimmedName.toLocaleLowerCase()
    );
    if (duplicate) {
      setFolderError('Já existe uma pasta com esse nome nesta matéria.');
      return;
    }

    const folder: NoteFolder = {
      id: createId('folder'),
      name: trimmedName,
      subject: activeFolderSubject,
    };
    setFolders((current) => [folder, ...current]);
    setFolderFilter(folder.id);
    setFolderName('');
    setFolderError('');
    setFolderFormOpen(false);
  };

  const handleDeleteFolder = (folder: NoteFolder) => {
    if (!confirm(`Excluir a pasta “${folder.name}”? As notas serão mantidas sem pasta.`)) return;
    setFolders((current) => current.filter((entry) => entry.id !== folder.id));
    setNotes((current) =>
      current.map((note) =>
        note.folderId === folder.id
          ? { ...note, folderId: undefined, updatedAt: formatLocalISO(new Date()) }
          : note
      )
    );
    if (activeFolderFilter === folder.id) setFolderFilter('unfiled');
  };

  const handleSubjectChange = (subject: SubjectId) => {
    if (!active) return;
    const folder = folders.find((entry) => entry.id === active.folderId);
    const folderId = folder?.subject === subject ? folder.id : undefined;
    updateActive({ subject, folderId });
    if (!folderId && activeFolderFilter !== 'all' && activeFolderFilter !== 'unfiled') {
      setFolderFilter('unfiled');
    }
  };

  const handleFolderChange = (folderId: string) => {
    if (!active) return;
    const folder = folders.find((entry) => entry.id === folderId);
    if (folderId && (!folder || folder.subject !== active.subject)) return;
    updateActive({ folderId: folderId || undefined });
    if (activeFolderFilter !== 'all') setFolderFilter(folderId || 'unfiled');
  };

  const handleInstallLanguage = async () => {
    setIsInstallingLanguage(true);
    setTranscriptionError('');
    try {
      const installed = await installLocalSpeechLanguage();
      const availability = await getLocalSpeechAvailability();
      setSpeechAvailability(availability);
      if (!installed) {
        setTranscriptionError('Não foi possível preparar o pacote local de português.');
      }
    } catch (error) {
      setTranscriptionError(
        error instanceof Error
          ? `Não foi possível preparar o pacote de idioma: ${error.message}`
          : 'Não foi possível preparar o pacote local de português.'
      );
      setSpeechAvailability('downloadable');
    } finally {
      setIsInstallingLanguage(false);
    }
  };

  const handleStartTranscription = () => {
    if (!active || speechAvailability !== 'available') return;
    if (transcriptionDraft.trim()) {
      setTranscriptionError('Anexe ou descarte o rascunho atual antes de iniciar outra transcrição.');
      return;
    }
    const recognition = createLocalSpeechRecognition();
    if (!recognition) {
      setSpeechAvailability('unavailable');
      setTranscriptionError('Este navegador não oferece reconhecimento de fala local.');
      return;
    }

    setTranscriptionError('');
    setTranscriptionNoteId(active.id);
    recognition.onresult = (event) => {
      const parts: string[] = [];
      for (let index = 0; index < event.results.length; index += 1) {
        const transcript = event.results[index]?.[0]?.transcript;
        if (transcript) parts.push(transcript);
      }
      setTranscriptionDraft(parts.join(''));
    };
    recognition.onerror = (event) => {
      const messages: Record<string, string> = {
        'audio-capture': 'Não foi possível acessar o microfone.',
        'language-not-supported': 'O pacote local de português não está disponível.',
        'not-allowed': 'Permita o acesso ao microfone para iniciar a transcrição.',
        'service-not-allowed': 'O reconhecimento local foi bloqueado pelo navegador.',
        'no-speech': 'Nenhuma fala foi detectada. Verifique o microfone e o ambiente.',
      };
      setTranscriptionError(
        messages[event.error] ??
          (event.message || `A transcrição foi interrompida (${event.error}).`)
      );
      setIsTranscribing(false);
      if (recognitionRef.current === recognition) recognitionRef.current = null;
    };
    recognition.onend = () => {
      setIsTranscribing(false);
      if (recognitionRef.current === recognition) recognitionRef.current = null;
    };
    recognitionRef.current = recognition;
    try {
      recognition.start();
      setIsTranscribing(true);
    } catch (error) {
      recognitionRef.current = null;
      setTranscriptionError(
        error instanceof Error
          ? `Não foi possível iniciar a transcrição: ${error.message}`
          : 'Não foi possível iniciar a transcrição local.'
      );
    }
  };

  const handleAppendTranscript = async () => {
    if (!transcriptionTargetNote || !transcriptionDraft.trim()) return;
    const targetId = transcriptionTargetNote.id;
    setIsPreparingTranscript(true);
    setTranscriptionError('');
    try {
      const preparedTranscript = await prepareTranscript(transcriptionDraft, transcriptRefiner);
      setNotes((current) =>
        current.map((note) => {
          if (note.id !== targetId) return note;
          const content = note.content.trimEnd();
          return {
            ...note,
            content: `${content}${content ? '\n\n' : ''}${preparedTranscript}`,
            updatedAt: formatLocalISO(new Date()),
          };
        })
      );
      setTranscriptionDraft('');
      setTranscriptionNoteId(null);
    } catch (error) {
      setTranscriptionError(
        error instanceof Error
          ? `Não foi possível preparar a transcrição: ${error.message}`
          : 'Não foi possível preparar a transcrição para a nota.'
      );
    } finally {
      setIsPreparingTranscript(false);
    }
  };

  const handleClearTranscript = () => {
    setTranscriptionDraft('');
    setTranscriptionNoteId(null);
    setTranscriptionError('');
  };

  const handleDelete = (id: string, title: string) => {
    if (!confirm(`Excluir a nota "${title}"? Essa ação não pode ser desfeita.`)) return;
    const remaining = visibleNotes.filter((n) => n.id !== id);
    setNotes((prev) => prev.filter((n) => n.id !== id));
    if (active?.id === id || selectedId === id) {
      setSelectedId(remaining[0]?.id ?? '');
      setEditing(false);
      setRecallBlur(false);
    }
  };

  return (
    <div>
      <ModuleHeader
        title="Notas Cornell (Markdown)"
        description="Estrutura Cues + Notas + Resumo com modo active recall (inspirado em cornell-marginalia e Foam)."
        actions={
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setFolderFormOpen((current) => !current);
                  setFolderSubject(active?.subject ?? subjects[0]?.id ?? 'anatomia');
                setFolderError('');
              }}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-sm font-semibold text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <FolderPlus className="h-4 w-4" />
              Nova pasta
            </button>
            <SubjectManager {...subjectManagementProps} subjects={subjects} />
            <button
              type="button"
              onClick={handleNew}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-teal-600 px-3 py-2 text-sm font-semibold text-white transition-colors hover:bg-teal-700"
            >
              <Plus className="h-4 w-4" />
              Nova Nota
            </button>
          </div>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-4 space-y-4">
          <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-semibold text-slate-900 dark:text-white">Pastas</h3>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {folders.length} {folders.length === 1 ? 'pasta' : 'pastas'}
              </span>
            </div>

            <nav aria-label="Pastas de notas" className="space-y-1">
              <button
                type="button"
                aria-pressed={activeFolderFilter === 'all'}
                onClick={() => {
                  setFolderFilter('all');
                  setEditing(false);
                }}
                className={`flex min-h-10 w-full cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-sm ${
                  activeFolderFilter === 'all'
                    ? 'bg-teal-50 font-semibold text-teal-800 dark:bg-teal-950/40 dark:text-teal-200'
                    : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                <span>Todas as notas</span>
                <span className="text-xs tabular-nums">{notes.length}</span>
              </button>
              <button
                type="button"
                aria-pressed={activeFolderFilter === 'unfiled'}
                onClick={() => {
                  setFolderFilter('unfiled');
                  setEditing(false);
                }}
                className={`flex min-h-10 w-full cursor-pointer items-center justify-between rounded-lg px-3 py-2 text-sm ${
                  activeFolderFilter === 'unfiled'
                    ? 'bg-teal-50 font-semibold text-teal-800 dark:bg-teal-950/40 dark:text-teal-200'
                    : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                <span>Sem pasta</span>
                <span className="text-xs tabular-nums">
                  {notes.filter((note) => !note.folderId).length}
                </span>
              </button>

              {subjectsWithFolders.map((subject) => (
                <div key={subject.id} className="pt-2">
                  <div className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {subject.name}
                  </div>
                  {folders
                    .filter((folder) => folder.subject === subject.id)
                    .map((folder) => {
                      const isSelected = activeFolderFilter === folder.id;
                      return (
                        <div key={folder.id} className="flex items-center gap-1">
                          <button
                            type="button"
                            aria-pressed={isSelected}
                            onClick={() => {
                              setFolderFilter(folder.id);
                              setEditing(false);
                            }}
                            className={`flex min-h-10 min-w-0 flex-1 cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-left text-sm ${
                              isSelected
                                ? 'bg-teal-50 font-semibold text-teal-800 dark:bg-teal-950/40 dark:text-teal-200'
                                : 'text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                            }`}
                          >
                            <Folder className="h-4 w-4 shrink-0" />
                            <span className="truncate">{folder.name}</span>
                            <span className="ml-auto text-xs tabular-nums">
                              {notes.filter((note) => note.folderId === folder.id).length}
                            </span>
                          </button>
                          <button
                            type="button"
                            aria-label={`Excluir pasta ${folder.name}`}
                            onClick={() => handleDeleteFolder(folder)}
                            className="inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-300"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      );
                    })}
                </div>
              ))}
            </nav>

            {folderFormOpen && (
              <form
                onSubmit={handleCreateFolder}
                className="space-y-3 border-t border-slate-200 pt-3 dark:border-slate-800"
              >
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                  Nome da pasta
                  <input
                    required
                    maxLength={60}
                    autoFocus
                    value={folderName}
                    onChange={(event) => setFolderName(event.target.value)}
                    className="field mt-1"
                    placeholder="Ex.: Revisão para a P1"
                  />
                </label>
                <label className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                  Matéria
                  <select
                    value={activeFolderSubject}
                    onChange={(event) => setFolderSubject(event.target.value as SubjectId)}
                    className="field mt-1"
                  >
                    {subjects.map((subject) => (
                      <option key={subject.id} value={subject.id}>
                        {subject.name}
                      </option>
                    ))}
                  </select>
                </label>
                {folderError && (
                  <p role="alert" className="text-xs text-rose-700 dark:text-rose-300">
                    {folderError}
                  </p>
                )}
                <div className="flex gap-2">
                  <button
                    type="submit"
                    className="min-h-10 flex-1 cursor-pointer rounded-lg bg-teal-700 px-3 py-2 text-sm font-semibold text-white hover:bg-teal-800"
                  >
                    Criar pasta
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setFolderFormOpen(false);
                      setFolderError('');
                    }}
                    className="min-h-10 cursor-pointer rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    Cancelar
                  </button>
                </div>
              </form>
            )}
          </section>

          <section className="space-y-2">
            <h3 className="px-1 text-sm font-semibold text-slate-800 dark:text-slate-200">
              Notas ({visibleNotes.length})
            </h3>
            {visibleNotes.map((note) => (
              <button
                type="button"
                key={note.id}
                onClick={() => {
                  setSelectedId(note.id);
                  setEditing(false);
                  setRecallBlur(false);
                }}
                aria-current={active?.id === note.id ? 'true' : undefined}
                className={`w-full cursor-pointer rounded-xl border p-3.5 text-left transition-all ${
                  active?.id === note.id
                    ? 'border-teal-500 bg-teal-50 dark:border-teal-500 dark:bg-teal-950/40'
                    : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700'
                }`}
              >
                <div className="mb-1 flex items-center justify-between gap-2">
                  <SubjectBadge subject={note.subject} subjects={subjects} />
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    {formatDateBR(note.updatedAt)}
                  </span>
                </div>
                <div className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                  {note.title}
                </div>
                <div className="mt-0.5 line-clamp-1 text-xs text-slate-500 dark:text-slate-400">
                  {note.summary}
                </div>
              </button>
            ))}
            {visibleNotes.length === 0 && (
              <div className="rounded-xl border border-dashed border-slate-300 p-6 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
                {notes.length === 0
                  ? 'Nenhuma nota criada. Clique em “Nova Nota”.'
                  : 'Nenhuma nota nesta pasta. Crie uma nota ou escolha outra pasta.'}
              </div>
            )}
          </section>
        </div>

        {/* Cornell viewer/editor */}
        <div className="lg:col-span-8">
          {active ? (
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
              <div className="p-4 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                {editing ? (
                  <div className="flex flex-1 flex-wrap gap-2">
                    <input
                      aria-label="Título da nota"
                      value={active.title}
                      onChange={(e) => updateActive({ title: e.target.value })}
                      className="field flex-1 min-w-[180px] py-1.5 font-semibold"
                    />
                    <select
                      aria-label="Disciplina da nota"
                      value={active.subject}
                      onChange={(e) => handleSubjectChange(e.target.value as SubjectId)}
                      className="field w-auto py-1.5 text-xs"
                    >
                      {subjects.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                    <select
                      aria-label="Pasta da nota"
                      value={active.folderId ?? ''}
                      onChange={(event) => handleFolderChange(event.target.value)}
                      className="field w-auto py-1.5 text-xs"
                    >
                      <option value="">Sem pasta</option>
                      {folders
                        .filter((folder) => folder.subject === active.subject)
                        .map((folder) => (
                          <option key={folder.id} value={folder.id}>
                            {folder.name}
                          </option>
                        ))}
                    </select>
                  </div>
                ) : (
                  <div className="flex min-w-0 flex-wrap items-center gap-2.5">
                    <SubjectBadge subject={active.subject} subjects={subjects} />
                    {activeFolder && (
                      <span className="max-w-40 truncate rounded-full bg-slate-100 px-2 py-1 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        {activeFolder.name}
                      </span>
                    )}
                    <h3 className="truncate text-base font-bold text-slate-900 dark:text-white sm:text-lg">
                      {active.title}
                    </h3>
                  </div>
                )}
                <div className="flex items-center gap-1.5">
                  {!editing && (
                    <button
                      type="button"
                      onClick={() => setRecallBlur((v) => !v)}
                      aria-pressed={recallBlur}
                      className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                      title="Ocultar anotações para tentar lembrar pelas perguntas"
                    >
                      {recallBlur ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                      {recallBlur ? 'Mostrar' : 'Recall'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setEditing((v) => !v)}
                    className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                  >
                    {editing ? <BookOpen className="h-3.5 w-3.5" /> : <Edit3 className="h-3.5 w-3.5" />}
                    {editing ? 'Visualizar' : 'Editar'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(active.id, active.title)}
                    aria-label={`Excluir nota: ${active.title}`}
                    title="Excluir nota"
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 hover:bg-rose-50 hover:text-rose-700 dark:text-slate-400 dark:hover:bg-rose-950/40 dark:hover:text-rose-300 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-12 divide-y md:divide-y-0 md:divide-x divide-slate-200 dark:divide-slate-800">
                {/* Cues column */}
                <div className="md:col-span-4 p-4 bg-amber-50/40 dark:bg-amber-950/15">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400 mb-2">
                    Perguntas / Cues
                  </div>
                  {editing ? (
                    <textarea
                      rows={10}
                      aria-label="Perguntas e cues"
                      value={active.cues}
                      onChange={(e) => updateActive({ cues: e.target.value })}
                      className="field p-2.5"
                    />
                  ) : (
                    <ul className="space-y-2 text-sm font-medium text-slate-800 dark:text-slate-200">
                      {active.cues
                        .split('\n')
                        .filter(Boolean)
                        .map((line, i) => (
                          <li key={i} className="p-2 rounded-lg bg-white/80 dark:bg-slate-900/60 border border-amber-200/60 dark:border-amber-900/40">
                            {line}
                          </li>
                        ))}
                    </ul>
                  )}
                </div>

                {/* Main notes column */}
                <div className="md:col-span-8 p-4">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-teal-700 dark:text-teal-400 mb-2">
                    Anotações Principais (Markdown)
                  </div>
                  <section className="mb-4 rounded-xl border border-teal-200 dark:border-teal-900/60 bg-teal-50/60 dark:bg-teal-950/20 p-3">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                          Transcrição local
                        </h3>
                        <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                          O áudio é processado neste dispositivo. O texto só entra na nota quando você confirmar.
                        </p>
                      </div>
                      {speechAvailability === 'available' && (
                        <button
                          type="button"
                          onClick={isTranscribing ? () => recognitionRef.current?.stop() : handleStartTranscription}
                          disabled={isPreparingTranscript || Boolean(transcriptionDraft.trim() && !isTranscribing)}
                          className="btn-primary inline-flex items-center gap-1.5 px-3 py-2 text-xs disabled:opacity-50"
                        >
                          {isTranscribing ? (
                            <>
                              <Square className="w-3.5 h-3.5" /> Parar
                            </>
                          ) : (
                            <>
                              <Mic className="w-3.5 h-3.5" /> Iniciar transcrição
                            </>
                          )}
                        </button>
                      )}
                      {speechAvailability === 'downloadable' && (
                        <button
                          type="button"
                          onClick={handleInstallLanguage}
                          disabled={isInstallingLanguage}
                          className="btn-primary inline-flex items-center gap-1.5 px-3 py-2 text-xs disabled:opacity-50"
                        >
                          <Download className="w-3.5 h-3.5" />
                          {isInstallingLanguage ? 'Preparando português...' : 'Preparar português no dispositivo'}
                        </button>
                      )}
                    </div>

                    {speechAvailability === 'checking' && (
                      <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                        Verificando suporte à transcrição local...
                      </p>
                    )}
                    {speechAvailability === 'downloading' && (
                      <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                        O pacote local de português está sendo preparado.
                      </p>
                    )}
                    {speechAvailability === 'unavailable' && (
                      <p className="mt-3 text-xs text-amber-700 dark:text-amber-400" role="status">
                        Este navegador não oferece transcrição local em português ou o recurso exige uma conexão segura.
                      </p>
                    )}
                    {transcriptionDraft.trim() && !isTranscribing && (
                      <p className="mt-3 text-xs text-slate-600 dark:text-slate-400">
                        Anexe ou descarte este rascunho antes de iniciar outra transcrição.
                      </p>
                    )}
                    {transcriptionError && (
                      <p className="mt-3 text-xs text-red-600 dark:text-red-400" role="alert">
                        {transcriptionError}
                      </p>
                    )}
                    {transcriptionDraft.trim() && (
                      <div className="mt-3 space-y-2">
                        <label
                          htmlFor="transcription-draft"
                          className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
                        >
                          Rascunho editável
                        </label>
                        <textarea
                          id="transcription-draft"
                          rows={5}
                          value={transcriptionDraft}
                          onChange={(event) => setTranscriptionDraft(event.target.value)}
                          disabled={isTranscribing || isPreparingTranscript}
                          className="field p-2.5 text-sm disabled:opacity-70"
                        />
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="mr-auto text-xs text-slate-500 dark:text-slate-400">
                            Destino: {transcriptionTargetNote?.title ?? 'nota removida'}
                          </span>
                          <button
                            type="button"
                            onClick={handleClearTranscript}
                            disabled={isTranscribing || isPreparingTranscript}
                            className="btn-secondary px-3 py-2 text-xs disabled:opacity-50"
                          >
                            Descartar rascunho
                          </button>
                          <button
                            type="button"
                            onClick={handleAppendTranscript}
                            disabled={
                              isTranscribing ||
                              isPreparingTranscript ||
                              !transcriptionTargetNote ||
                              !transcriptionDraft.trim()
                            }
                            className="btn-primary px-3 py-2 text-xs disabled:opacity-50"
                          >
                            {isPreparingTranscript ? 'Preparando...' : 'Anexar à nota'}
                          </button>
                        </div>
                      </div>
                    )}
                  </section>
                  {editing ? (
                    <textarea
                      rows={10}
                      aria-label="Anotações principais em Markdown"
                      value={active.content}
                      onChange={(e) => updateActive({ content: e.target.value })}
                      className="field font-mono p-2.5 text-xs"
                    />
                  ) : (
                    <div
                      onClick={() => {
                        if (recallBlur) setRecallBlur(false);
                      }}
                      onKeyDown={(event) => {
                        if (recallBlur && (event.key === 'Enter' || event.key === ' ')) {
                          event.preventDefault();
                          setRecallBlur(false);
                        }
                      }}
                      role={recallBlur ? 'button' : undefined}
                      tabIndex={recallBlur ? 0 : undefined}
                      aria-label={recallBlur ? 'Anotações ocultas. Pressione para revelar.' : undefined}
                      title={recallBlur ? 'Clique ou toque para revelar' : undefined}
                      className={`note-md rounded-md transition-all ${
                        recallBlur ? 'cursor-pointer select-none blur-md hover:blur-none focus-visible:blur-none' : ''
                      }`}
                    >
                      <ReactMarkdown>{active.content}</ReactMarkdown>
                    </div>
                  )}
                </div>
              </div>

              {/* Summary footer */}
              <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-1.5">
                  Resumo
                </div>
                {editing ? (
                  <textarea
                    rows={2}
                    aria-label="Resumo da nota"
                    value={active.summary}
                    onChange={(e) => updateActive({ summary: e.target.value })}
                    className="field p-2 text-sm"
                  />
                ) : (
                  <p
                    onClick={() => {
                      if (recallBlur) setRecallBlur(false);
                    }}
                    className={`rounded-md text-sm text-slate-700 transition-all dark:text-slate-300 ${
                      recallBlur ? 'cursor-pointer select-none blur-md hover:blur-none' : ''
                    }`}
                  >
                    {active.summary}
                  </p>
                )}
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-12 text-center">
              <BookOpen className="w-10 h-10 text-teal-500 mx-auto mb-3" />
              <h3 className="text-lg font-bold text-slate-900 dark:text-white">Nenhuma nota selecionada</h3>
              <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                Crie uma nota Cornell para organizar cues, anotações em Markdown e resumo.
              </p>
              <button
                type="button"
                onClick={handleNew}
                className="mt-5 inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Criar primeira nota
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
