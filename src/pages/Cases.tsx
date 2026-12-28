import { useState } from 'react';
import { Eye, Lightbulb, CheckCircle2 } from 'lucide-react';
import { SEED_CASES } from '../data/seedCases';
import { ModuleHeader } from '../components/ModuleHeader';
import { SubjectBadge } from '../components/SubjectBadge';
import type { Subject } from '../types';

export function Cases({ subjects }: { subjects: Subject[] }) {
  const [selectedId, setSelectedId] = useState(SEED_CASES[0].id);
  const [studentHypothesis, setStudentHypothesis] = useState('');
  const [studentMechanism, setStudentMechanism] = useState('');
  const [showClues, setShowClues] = useState(false);
  const [showFeedback, setShowFeedback] = useState(false);

  const active = SEED_CASES.find((c) => c.id === selectedId) ?? SEED_CASES[0];

  const handleSelect = (id: string) => {
    setSelectedId(id);
    setStudentHypothesis('');
    setStudentMechanism('');
    setShowClues(false);
    setShowFeedback(false);
  };

  return (
    <div>
      <ModuleHeader
        title="Casos Clínicos (Raciocínio Fisiopatológico)"
        description="Treino em etapas: vinheta → hipóteses → mecanismo esperado → feedback (inspirado em Stanford MedCaseReasoning)."
      />

      <div className="mb-5 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 text-xs text-amber-800 dark:text-amber-200">
        Fins educacionais · não substitui julgamento clínico; revise sempre fontes e diretrizes.
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-4 space-y-2.5">
          {SEED_CASES.map((c) => (
            <button
              type="button"
              key={c.id}
              onClick={() => handleSelect(c.id)}
              className={`w-full text-left p-4 rounded-xl border transition-all cursor-pointer ${
                active.id === c.id
                  ? 'bg-teal-50 dark:bg-teal-950/40 border-teal-500'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              <SubjectBadge subject={c.subject} subjects={subjects} />
              <div className="font-semibold text-sm text-slate-900 dark:text-white mt-2">
                {c.title}
              </div>
            </button>
          ))}
        </div>

        <div className="lg:col-span-8 space-y-4">
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 shadow-sm">
            <div className="flex items-center gap-2 mb-2">
              <SubjectBadge subject={active.subject} subjects={subjects} />
            </div>
            <h3 className="text-xl font-bold text-slate-900 dark:text-white">{active.title}</h3>
            <p className="text-sm sm:text-base text-slate-700 dark:text-slate-300 leading-relaxed mt-3">
              {active.vignette}
            </p>
            {active.vitals && (
              <div className="mt-4 p-3 rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 font-mono text-xs text-slate-700 dark:text-slate-300">
                {active.vitals}
              </div>
            )}

            <div className="mt-5 grid grid-cols-1 gap-4">
              <div>
                <label htmlFor="case-hypothesis" className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  1. Quais suas principais hipóteses diagnósticas?
                </label>
                <textarea
                  id="case-hypothesis"
                  rows={2}
                  value={studentHypothesis}
                  onChange={(e) => setStudentHypothesis(e.target.value)}
                  placeholder="Escreva 2–3 diferenciais antes de revelar..."
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 p-3 text-sm"
                />
              </div>
              <div>
                <label htmlFor="case-mechanism" className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                  2. Explique o mecanismo fisiopatológico provável:
                </label>
                <textarea
                  id="case-mechanism"
                  rows={3}
                  value={studentMechanism}
                  onChange={(e) => setStudentMechanism(e.target.value)}
                  placeholder="Tente explicar o 'porquê' dos sintomas usando anatomia, fisiologia ou bioquímica..."
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 p-3 text-sm"
                />
              </div>
            </div>

            <div className="mt-5 flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => setShowClues((v) => !v)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-amber-400 text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 text-sm font-medium cursor-pointer"
              >
                <Lightbulb className="w-4 h-4" />
                {showClues ? 'Ocultar pistas' : 'Ver pistas'}
              </button>
              <button
                type="button"
                onClick={() => setShowFeedback(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold cursor-pointer"
              >
                <Eye className="w-4 h-4" />
                Revelar raciocínio esperado
              </button>
            </div>

            {showClues && (
              <div className="mt-4 p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900">
                <div className="text-xs font-bold uppercase text-amber-700 dark:text-amber-400 mb-2">
                  Pistas-chave
                </div>
                <ul className="list-disc pl-5 space-y-1 text-sm text-amber-900 dark:text-amber-100">
                  {active.keyClues.map((clue, i) => (
                    <li key={i}>{clue}</li>
                  ))}
                </ul>
              </div>
            )}

            {showFeedback && (
              <div className="mt-4 p-5 rounded-xl bg-teal-50/70 dark:bg-teal-950/30 border border-teal-200 dark:border-teal-900 space-y-3">
                <div className="flex items-center gap-2 text-teal-800 dark:text-teal-300 font-bold">
                  <CheckCircle2 className="w-5 h-5" />
                  Diagnóstico mais provável: {active.finalDiagnosis}
                </div>
                <div>
                  <div className="text-xs font-semibold uppercase text-slate-500 mb-1">
                    Diferenciais relevantes
                  </div>
                  <p className="text-sm text-slate-700 dark:text-slate-300">
                    {active.differentialList.join(' · ')}
                  </p>
                </div>
                <div>
                  <div className="text-xs font-semibold uppercase text-slate-500 mb-1">
                    Mecanismo Fisiopatológico Esperado
                  </div>
                  <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                    {active.expectedMechanism}
                  </p>
                </div>
                <div className="pt-2 border-t border-teal-200/70 dark:border-teal-900 text-xs text-teal-900 dark:text-teal-200">
                  <strong>Dica de integração:</strong> {active.feedback}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
