import React, { useState } from 'react';
import ReactMarkdown from 'react-markdown';
import { Plus, Trash2, Eye, EyeOff, Edit3, BookOpen } from 'lucide-react';
import type { CornellNote, SubjectId } from '../types';
import { SUBJECTS } from '../data/subjects';
import { formatLocalISO } from '../lib/fsrs';
import { ModuleHeader } from '../components/ModuleHeader';
import { SubjectBadge } from '../components/SubjectBadge';

interface NotesProps {
  notes: CornellNote[];
  setNotes: React.Dispatch<React.SetStateAction<CornellNote[]>>;
}

export function Notes({ notes, setNotes }: NotesProps) {
  const [selectedId, setSelectedId] = useState<string>(notes[0]?.id ?? '');
  const [editing, setEditing] = useState(false);
  const [recallBlur, setRecallBlur] = useState(false);

  const active = notes.find((n) => n.id === selectedId) ?? notes[0] ?? null;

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
    const id = `note-${Date.now()}`;
    const note: CornellNote = {
      id,
      subject: 'anatomia',
      title: 'Nova nota Cornell',
      cues: 'Pergunta-chave 1?\nPergunta-chave 2?',
      content: '### Tópico\n- Escreva suas anotações em **Markdown** aqui.',
      summary: 'Resumo curto com as 1–2 ideias centrais.',
      tags: [],
      updatedAt: formatLocalISO(new Date()),
    };
    setNotes((prev) => [note, ...prev]);
    setSelectedId(id);
    setEditing(true);
  };

  const handleDelete = (id: string) => {
    setNotes((prev) => prev.filter((n) => n.id !== id));
    if (selectedId === id) {
      setSelectedId(notes.find((n) => n.id !== id)?.id ?? '');
    }
  };

  return (
    <div>
      <ModuleHeader
        title="Notas Cornell (Markdown)"
        description="Estrutura Cues + Notas + Resumo com modo active recall (inspirado em cornell-marginalia e Foam)."
        actions={
          <button
            type="button"
            onClick={handleNew}
            className="px-3.5 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Nova Nota
          </button>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Note list */}
        <div className="lg:col-span-4 space-y-2">
          {notes.map((n) => (
            <button
              type="button"
              key={n.id}
              onClick={() => {
                setSelectedId(n.id);
                setEditing(false);
              }}
              className={`w-full text-left p-3.5 rounded-xl border transition-all cursor-pointer ${
                active?.id === n.id
                  ? 'bg-teal-50 dark:bg-teal-950/40 border-teal-500'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-1">
                <SubjectBadge subject={n.subject} />
                <span className="text-[11px] text-slate-400">{n.updatedAt}</span>
              </div>
              <div className="font-semibold text-sm text-slate-900 dark:text-white truncate">
                {n.title}
              </div>
              <div className="text-xs text-slate-500 line-clamp-1 mt-0.5">{n.summary}</div>
            </button>
          ))}
          {notes.length === 0 && (
            <div className="p-6 text-center rounded-xl border border-dashed border-slate-300 dark:border-slate-700 text-sm text-slate-500">
              Nenhuma nota criada. Clique em “Nova Nota”.
            </div>
          )}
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
                      className="flex-1 min-w-[180px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-sm font-semibold"
                    />
                    <select
                      aria-label="Disciplina da nota"
                      value={active.subject}
                      onChange={(e) => updateActive({ subject: e.target.value as SubjectId })}
                      className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs"
                    >
                      {SUBJECTS.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div className="flex items-center gap-2.5">
                    <SubjectBadge subject={active.subject} />
                    <h3 className="font-bold text-slate-900 dark:text-white">{active.title}</h3>
                  </div>
                )}
                <div className="flex items-center gap-1.5">
                  {!editing && (
                    <button
                      type="button"
                      onClick={() => setRecallBlur((v) => !v)}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium inline-flex items-center gap-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                      title="Ocultar anotações para tentar lembrar pelas perguntas"
                    >
                      {recallBlur ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                      {recallBlur ? 'Mostrar' : 'Recall'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setEditing((v) => !v)}
                    className="px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {editing ? <BookOpen className="w-3.5 h-3.5" /> : <Edit3 className="w-3.5 h-3.5" />}
                    {editing ? 'Visualizar' : 'Editar'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(active.id)}
                    aria-label="Excluir nota"
                    className="p-1.5 rounded-lg text-slate-400 hover:text-rose-500 cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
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
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 p-2.5 text-sm"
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
                  {editing ? (
                    <textarea
                      rows={10}
                      aria-label="Anotações principais em Markdown"
                      value={active.content}
                      onChange={(e) => updateActive({ content: e.target.value })}
                      className="w-full font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 p-2.5 text-xs"
                    />
                  ) : (
                    <div
                      className={`text-sm leading-relaxed space-y-2 transition-all [&_h3]:font-bold [&_h3]:text-base [&_h3]:mt-2 [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:space-y-1 [&_strong]:text-slate-900 dark:[&_strong]:text-white ${
                        recallBlur ? 'blur-md select-none hover:blur-none' : ''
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
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 p-2 text-sm"
                  />
                ) : (
                  <p className={`text-sm text-slate-700 dark:text-slate-300 ${recallBlur ? 'blur-md select-none' : ''}`}>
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
