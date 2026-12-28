import { useState, type Dispatch, type FormEvent, type SetStateAction } from 'react';
import { Check, Pencil, Plus, Settings2, Trash2, X } from 'lucide-react';
import { DEFAULT_SUBJECTS } from '../data/subjects';
import type { Subject, SubjectId } from '../types';

export interface SubjectManagementProps {
  subjects: Subject[];
  setSubjects: Dispatch<SetStateAction<Subject[]>>;
  subjectContentCounts: Record<SubjectId, number>;
  onDeleteSubject: (
    subjectId: SubjectId,
    keepContents: boolean,
    destinationSubjectId: SubjectId | null
  ) => void;
}

function shortName(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .map((word) => word[0])
    .join('')
    .slice(0, 7)
    .toLocaleUpperCase('pt-BR');
}

function createSubjectId(): SubjectId {
  const id =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
  return `custom-${id}`;
}

export function SubjectManager({
  subjects,
  setSubjects,
  subjectContentCounts,
  onDeleteSubject,
}: SubjectManagementProps) {
  const [open, setOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [editingId, setEditingId] = useState<SubjectId | null>(null);
  const [editName, setEditName] = useState('');
  const [deletingSubject, setDeletingSubject] = useState<Subject | null>(null);
  const [keepContents, setKeepContents] = useState(true);
  const [destinationSubjectId, setDestinationSubjectId] = useState<SubjectId>('');
  const [error, setError] = useState('');

  const isBuiltIn = (id: SubjectId) => DEFAULT_SUBJECTS.some((subject) => subject.id === id);
  const hasDuplicateName = (name: string, excludedId?: SubjectId) =>
    subjects.some(
      (subject) =>
        subject.id !== excludedId &&
        subject.name.trim().toLocaleLowerCase('pt-BR') === name.trim().toLocaleLowerCase('pt-BR')
    );

  const handleAdd = (event: FormEvent) => {
    event.preventDefault();
    const name = newName.trim();
    if (!name) {
      setError('Digite o nome da matéria.');
      return;
    }
    if (hasDuplicateName(name)) {
      setError('Já existe uma matéria com esse nome.');
      return;
    }
    setSubjects((current) => [
      ...current,
      {
        id: createSubjectId(),
        name,
        short: shortName(name),
        color: 'bg-slate-100 text-slate-800 dark:bg-slate-950/60 dark:text-slate-300',
        accentHex: '#64748b',
      },
    ]);
    setNewName('');
    setError('');
  };

  const beginEdit = (subject: Subject) => {
    setEditingId(subject.id);
    setEditName(subject.name);
    setError('');
  };

  const saveEdit = (subject: Subject) => {
    const name = editName.trim();
    if (!name) {
      setError('O nome da matéria não pode ficar vazio.');
      return;
    }
    if (hasDuplicateName(name, subject.id)) {
      setError('Já existe uma matéria com esse nome.');
      return;
    }
    setSubjects((current) =>
      current.map((item) =>
        item.id === subject.id ? { ...item, name, short: shortName(name) } : item
      )
    );
    setEditingId(null);
    setError('');
  };

  const beginDelete = (subject: Subject) => {
    setDeletingSubject(subject);
    setKeepContents(true);
    setDestinationSubjectId(subjects.find((item) => item.id !== subject.id)?.id ?? '');
    setError('');
  };

  const confirmDelete = () => {
    if (!deletingSubject) return;
    const count = subjectContentCounts[deletingSubject.id] ?? 0;
    const hasDestination = subjects.some(
      (subject) => subject.id === destinationSubjectId && subject.id !== deletingSubject.id
    );
    if (keepContents && count > 0 && !hasDestination) {
      setError('Escolha a matéria que receberá os conteúdos.');
      return;
    }

    onDeleteSubject(
      deletingSubject.id,
      keepContents,
      keepContents ? destinationSubjectId : null
    );
    setSubjects((current) => current.filter((subject) => subject.id !== deletingSubject.id));
    setDeletingSubject(null);
    setError('');
  };

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setOpen(true);
          setError('');
        }}
        aria-haspopup="dialog"
        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
      >
        <Settings2 className="h-4 w-4" />
        Matérias
      </button>

      {open && !deletingSubject && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/60 p-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="subject-manager-title"
            className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-700 dark:bg-slate-900"
          >
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <h2 id="subject-manager-title" className="text-lg font-bold text-slate-900 dark:text-white">
                  Gerenciar matérias
                </h2>
                <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
                  As alterações aparecem nos filtros e formulários dos módulos de estudo.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Fechar gerenciamento de matérias"
                className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleAdd} className="mb-4 flex gap-2">
              <input
                aria-label="Nome da nova matéria"
                value={newName}
                onChange={(event) => setNewName(event.target.value)}
                maxLength={48}
                placeholder="Nova matéria"
                className="field min-w-0 flex-1 px-3 py-2 text-sm"
              />
              <button
                type="submit"
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-teal-600 px-3 py-2 text-sm font-semibold text-white hover:bg-teal-700"
              >
                <Plus className="h-4 w-4" />
                Adicionar
              </button>
            </form>

            <ul className="space-y-2">
              {subjects.map((subject) => (
                <li
                  key={subject.id}
                  className="flex items-center gap-2 rounded-xl border border-slate-200 p-3 dark:border-slate-700"
                >
                  {editingId === subject.id ? (
                    <>
                      <input
                        aria-label={`Editar matéria ${subject.name}`}
                        value={editName}
                        onChange={(event) => setEditName(event.target.value)}
                        maxLength={48}
                        className="field min-w-0 flex-1 px-3 py-2 text-sm"
                      />
                      <button
                        type="button"
                        onClick={() => saveEdit(subject)}
                        aria-label={`Salvar matéria ${subject.name}`}
                        className="rounded-lg p-2 text-teal-700 hover:bg-teal-50 dark:text-teal-300 dark:hover:bg-teal-950/40"
                      >
                        <Check className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingId(null);
                          setError('');
                        }}
                        aria-label={`Cancelar edição de ${subject.name}`}
                        className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </>
                  ) : (
                    <>
                      <span className="min-w-0 flex-1 truncate text-sm font-medium text-slate-800 dark:text-slate-100">
                        {subject.name}
                      </span>
                      {isBuiltIn(subject.id) && (
                        <span className="text-xs text-slate-500 dark:text-slate-400">Padrão</span>
                      )}
                      <button
                        type="button"
                        onClick={() => beginEdit(subject)}
                        aria-label={`Renomear matéria ${subject.name}`}
                        className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      {!isBuiltIn(subject.id) && (
                        <button
                          type="button"
                          onClick={() => beginDelete(subject)}
                          aria-label={`Excluir matéria ${subject.name}`}
                          className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </>
                  )}
                </li>
              ))}
            </ul>

            {error && !deletingSubject && (
              <p role="alert" className="mt-3 text-sm text-rose-600 dark:text-rose-400">
                {error}
              </p>
            )}

            <p className="mt-4 text-xs text-slate-500 dark:text-slate-400">
              Matérias padrão não podem ser excluídas porque organizam o conteúdo integrado.
            </p>
          </section>
        </div>
      )}

      {deletingSubject && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-slate-950/70 p-4">
          <section
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="delete-subject-title"
            className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-5 shadow-xl dark:border-slate-700 dark:bg-slate-900"
          >
            <h2 id="delete-subject-title" className="text-lg font-bold text-slate-900 dark:text-white">
              Excluir “{deletingSubject.name}”?
            </h2>
            {(subjectContentCounts[deletingSubject.id] ?? 0) > 0 ? (
              <div className="mt-3 space-y-3 text-sm text-slate-700 dark:text-slate-300">
                <p>
                  Há {subjectContentCounts[deletingSubject.id]}{' '}
                  {subjectContentCounts[deletingSubject.id] === 1
                    ? 'item vinculado'
                    : 'itens vinculados'}
                  . Escolha se quer mantê-los ou apagá-los.
                </p>
                <label className="flex items-start gap-2">
                  <input
                    type="radio"
                    name="keep-subject-content"
                    checked={keepContents}
                    onChange={() => setKeepContents(true)}
                    className="mt-1"
                  />
                  <span>Manter os conteúdos e transferi-los para outra matéria</span>
                </label>
                {keepContents && (
                  <label className="block pl-6 text-xs">
                    Matéria de destino
                    <select
                      aria-label="Matéria de destino"
                      value={destinationSubjectId}
                      onChange={(event) => setDestinationSubjectId(event.target.value)}
                      className="field mt-1 px-3 py-2 text-sm"
                    >
                      {subjects
                        .filter((subject) => subject.id !== deletingSubject.id)
                        .map((subject) => (
                          <option key={subject.id} value={subject.id}>
                            {subject.name}
                          </option>
                        ))}
                    </select>
                  </label>
                )}
                <label className="flex items-start gap-2 text-rose-700 dark:text-rose-300">
                  <input
                    type="radio"
                    name="keep-subject-content"
                    checked={!keepContents}
                    onChange={() => setKeepContents(false)}
                    className="mt-1"
                  />
                  <span>
                    Não manter: apagar permanentemente flashcards, questões, histórico de respostas, notas, pastas, provas e registros de foco associados.
                  </span>
                </label>
              </div>
            ) : (
              <p className="mt-3 text-sm text-slate-600 dark:text-slate-400">
                Não há conteúdos vinculados a esta matéria.
              </p>
            )}
            {error && (
              <p role="alert" className="mt-3 text-sm text-rose-600 dark:text-rose-400">
                {error}
              </p>
            )}
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setDeletingSubject(null);
                  setError('');
                }}
                className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                className={`rounded-lg px-3 py-2 text-sm font-semibold text-white ${
                  keepContents
                    ? 'bg-teal-600 hover:bg-teal-700'
                    : 'bg-rose-600 hover:bg-rose-700'
                }`}
              >
                {(subjectContentCounts[deletingSubject.id] ?? 0) === 0
                  ? 'Excluir matéria'
                  : keepContents
                    ? 'Transferir e excluir'
                    : 'Excluir matéria e conteúdo'}
              </button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}
