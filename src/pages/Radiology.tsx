import { useState } from 'react';
import { Eye, EyeOff, CheckCircle2, XCircle } from 'lucide-react';
import { RADIOLOGY_ITEMS } from '../data/radiologyItems';
import { ModuleHeader } from '../components/ModuleHeader';
import type { RadiologyItem } from '../types';

function RadiologySVG({
  type,
  showLabels,
  activeStructureId,
}: {
  type: RadiologyItem['svgType'];
  showLabels: boolean;
  activeStructureId: string | null;
}) {
  const labelStyle = (id: string) =>
    `transition-opacity ${showLabels || activeStructureId === id ? 'opacity-100' : 'opacity-0'}`;

  if (type === 'rx-torax') {
    return (
      <svg viewBox="0 0 400 500" className="w-full h-full max-h-[520px]">
        <defs>
          <radialGradient id="lungGrad" cx="50%" cy="40%" r="60%">
            <stop offset="0%" stopColor="#1e293b" />
            <stop offset="100%" stopColor="#020617" />
          </radialGradient>
        </defs>
        <rect x="0" y="0" width="400" height="500" fill="#020617" rx="12" />
        {/* Lungs */}
        <ellipse cx="145" cy="260" rx="92" ry="150" fill="url(#lungGrad)" />
        <ellipse cx="255" cy="260" rx="92" ry="150" fill="url(#lungGrad)" />
        {/* Ribs hints */}
        {[140, 180, 220, 260, 300, 340].map((y, i) => (
          <path
            key={i}
            d={`M ${70 + i * 5} ${y} Q 200 ${y - 35} ${330 - i * 5} ${y}`}
            fill="none"
            stroke="#64748b"
            strokeWidth="2"
            opacity="0.35"
          />
        ))}
        {/* Trachea */}
        <rect x="186" y="60" width="28" height="90" rx="8" fill="#334155" opacity="0.8" />
        {/* Heart / mediastinum */}
        <path
          d="M 170 200 C 150 200 130 230 130 280 C 130 340 170 380 210 400 C 255 375 290 330 285 275 C 280 230 255 200 225 200 L 210 230 L 190 230 Z"
          fill="#94a3b8"
          opacity="0.35"
          stroke="#cbd5e1"
          strokeWidth="1.5"
        />
        {/* Aortic knob */}
        <path d="M 200 150 Q 235 145 245 165 Q 250 185 235 200" fill="none" stroke="#cbd5e1" strokeWidth="3" opacity="0.5" />
        {/* Diaphragm */}
        <path d="M 55 365 Q 140 320 195 365" fill="none" stroke="#e2e8f0" strokeWidth="3" opacity="0.7" />
        <path d="M 205 365 Q 270 335 345 370" fill="none" stroke="#e2e8f0" strokeWidth="3" opacity="0.7" />

        {/* Markers / labels */}
        <g className={labelStyle('t1')}>
          <circle cx="200" cy="100" r="4" fill="#2dd4bf" />
          <text x="214" y="104" fill="#2dd4bf" fontSize="11" fontWeight="600">Traqueia</text>
        </g>
        <g className={labelStyle('t2')}>
          <circle cx="235" cy="160" r="4" fill="#2dd4bf" />
          <text x="245" y="164" fill="#2dd4bf" fontSize="11" fontWeight="600">Botão aórtico</text>
        </g>
        <g className={labelStyle('t3')}>
          <circle cx="150" cy="290" r="4" fill="#2dd4bf" />
          <text x="60" y="294" fill="#2dd4bf" fontSize="11" fontWeight="600">Átrio Direito</text>
        </g>
        <g className={labelStyle('t4')}>
          <circle cx="260" cy="320" r="4" fill="#2dd4bf" />
          <text x="270" y="324" fill="#2dd4bf" fontSize="11" fontWeight="600">Ventrículo Esq.</text>
        </g>
        <g className={labelStyle('t5')}>
          <circle cx="85" cy="360" r="4" fill="#2dd4bf" />
          <text x="20" y="390" fill="#2dd4bf" fontSize="10" fontWeight="600">Seio costofrênico D</text>
        </g>
        <g className={labelStyle('t6')}>
          <circle cx="300" cy="355" r="4" fill="#2dd4bf" />
          <text x="260" y="390" fill="#2dd4bf" fontSize="10" fontWeight="600">Cúpula diafragmática E</text>
        </g>
      </svg>
    );
  }

  // TC Crânio axial schematic
  return (
    <svg viewBox="0 0 400 400" className="w-full h-full max-h-[520px]">
      <rect x="0" y="0" width="400" height="400" fill="#020617" rx="12" />
      {/* Skull */}
      <ellipse cx="200" cy="200" rx="160" ry="140" fill="#1e293b" stroke="#f8fafc" strokeWidth="10" opacity="0.9" />
      {/* Brain parenchyma */}
      <ellipse cx="200" cy="205" rx="145" ry="125" fill="#334155" />
      {/* Falx */}
      <line x1="200" y1="75" x2="200" y2="150" stroke="#e2e8f0" strokeWidth="3" opacity="0.7" />
      <line x1="200" y1="260" x2="200" y2="330" stroke="#e2e8f0" strokeWidth="2" opacity="0.4" />
      {/* Ventricles (CSF dark) */}
      <path d="M 170 160 C 165 145 180 135 195 140 L 195 175 C 185 180 170 175 170 160 Z" fill="#0f172a" />
      <path d="M 230 160 C 235 145 220 135 205 140 L 205 175 C 215 180 230 175 230 160 Z" fill="#0f172a" />
      {/* Posterior horns */}
      <ellipse cx="155" cy="250" rx="22" ry="14" fill="#0f172a" />
      <ellipse cx="245" cy="250" rx="22" ry="14" fill="#0f172a" />
      {/* Thalami */}
      <ellipse cx="178" cy="210" rx="18" ry="22" fill="#475569" />
      <ellipse cx="222" cy="210" rx="18" ry="22" fill="#475569" />
      {/* Third ventricle slit */}
      <rect x="198" y="185" width="4" height="45" rx="2" fill="#0f172a" />

      {/* Labels */}
      <g className={labelStyle('c1')}>
        <circle cx="182" cy="155" r="4" fill="#2dd4bf" />
        <text x="60" y="130" fill="#2dd4bf" fontSize="10" fontWeight="600">Corno anterior (LCR)</text>
        <line x1="120" y1="135" x2="178" y2="152" stroke="#2dd4bf" strokeWidth="1" />
      </g>
      <g className={labelStyle('c2')}>
        <circle cx="178" cy="210" r="4" fill="#2dd4bf" />
        <text x="55" y="220" fill="#2dd4bf" fontSize="11" fontWeight="600">Tálamo</text>
        <line x1="95" y1="218" x2="172" y2="212" stroke="#2dd4bf" strokeWidth="1" />
      </g>
      <g className={labelStyle('c3')}>
        <circle cx="245" cy="250" r="4" fill="#2dd4bf" />
        <text x="265" y="270" fill="#2dd4bf" fontSize="10" fontWeight="600">Corno posterior</text>
      </g>
      <g className={labelStyle('c4')}>
        <circle cx="200" cy="100" r="4" fill="#2dd4bf" />
        <text x="215" y="105" fill="#2dd4bf" fontSize="11" fontWeight="600">Foice do cérebro</text>
      </g>
      <g className={labelStyle('c5')}>
        <circle cx="70" cy="200" r="4" fill="#2dd4bf" />
        <text x="18" y="185" fill="#2dd4bf" fontSize="10" fontWeight="600">Tábua óssea</text>
      </g>
    </svg>
  );
}

export function Radiology() {
  const [selectedId, setSelectedId] = useState(RADIOLOGY_ITEMS[0].id);
  const [showLabels, setShowLabels] = useState(true);
  const [quizMode, setQuizMode] = useState(false);
  const [quizTargetId, setQuizTargetId] = useState<string | null>(null);
  const [quizAnswer, setQuizAnswer] = useState<string | null>(null);
  const [quizResult, setQuizResult] = useState<'correct' | 'wrong' | null>(null);

  const item = RADIOLOGY_ITEMS.find((r) => r.id === selectedId) ?? RADIOLOGY_ITEMS[0];

  const startQuiz = () => {
    const target = item.structures[Math.floor(Math.random() * item.structures.length)];
    setQuizTargetId(target.id);
    setQuizAnswer(null);
    setQuizResult(null);
    setQuizMode(true);
    setShowLabels(false);
  };

  const submitQuiz = (structureId: string) => {
    setQuizAnswer(structureId);
    setQuizResult(structureId === quizTargetId ? 'correct' : 'wrong');
  };

  const quizTarget = item.structures.find((s) => s.id === quizTargetId) ?? null;

  return (
    <div>
      <ModuleHeader
        title="Radioanatomia Básica"
        description="Identificação de estruturas em imagens esquemáticas de RX/TC com modo quiz (inspirado em DWV e RadioLogic). Uso educacional."
        actions={
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setShowLabels((v) => !v)}
              className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-sm inline-flex items-center gap-1.5 cursor-pointer"
            >
              {showLabels ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              {showLabels ? 'Ocultar labels' : 'Mostrar labels'}
            </button>
            <button
              type="button"
              onClick={startQuiz}
              className="px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold cursor-pointer"
            >
              Iniciar Quiz
            </button>
          </div>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-5">
          <div className="flex gap-2 mb-4 overflow-x-auto">
            {RADIOLOGY_ITEMS.map((r) => (
              <button
                type="button"
                key={r.id}
                onClick={() => {
                  setSelectedId(r.id);
                  setQuizMode(false);
                  setQuizResult(null);
                  setShowLabels(true);
                }}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer ${
                  selectedId === r.id
                    ? 'bg-teal-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {r.modality}
              </button>
            ))}
          </div>

          <div className="rounded-xl overflow-hidden border border-slate-800 bg-black">
            <RadiologySVG
              type={item.svgType}
              showLabels={showLabels && !quizMode}
              activeStructureId={quizMode && quizResult ? quizTargetId : null}
            />
          </div>
        </div>

        <div className="lg:col-span-5 space-y-4">
          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
            <div className="text-xs font-semibold uppercase tracking-wider text-teal-600 dark:text-teal-400">
              {item.modality}
            </div>
            <h3 className="text-lg font-bold text-slate-900 dark:text-white mt-1">{item.title}</h3>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-2 leading-relaxed">
              {item.teachingPoint}
            </p>
          </div>

          {quizMode && quizTarget ? (
            <div className="rounded-2xl bg-indigo-50 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-900 p-5">
              <div className="text-sm font-bold text-indigo-900 dark:text-indigo-200">
                Onde está: <span className="underline">{quizTarget.label}</span>?
              </div>
              <p className="text-xs text-indigo-700 dark:text-indigo-300 mt-1 mb-3">
                Dica: {quizTarget.hint}
              </p>
              <div className="space-y-2">
                {item.structures.map((s) => (
                  <button
                    type="button"
                    key={s.id}
                    disabled={quizResult !== null}
                    onClick={() => submitQuiz(s.id)}
                    className={`w-full text-left px-3 py-2 rounded-lg text-sm border cursor-pointer disabled:cursor-default ${
                      quizResult && s.id === quizTargetId
                        ? 'bg-emerald-100 dark:bg-emerald-950/50 border-emerald-500 text-emerald-900 dark:text-emerald-200'
                        : quizResult && quizAnswer === s.id && s.id !== quizTargetId
                        ? 'bg-rose-100 dark:bg-rose-950/50 border-rose-500 text-rose-900 dark:text-rose-200'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 hover:border-indigo-400'
                    }`}
                  >
                    <span className="flex items-center justify-between">
                      {s.label}
                      {quizResult && s.id === quizTargetId && <CheckCircle2 className="w-4 h-4 text-emerald-600" />}
                      {quizResult && quizAnswer === s.id && s.id !== quizTargetId && <XCircle className="w-4 h-4 text-rose-600" />}
                    </span>
                  </button>
                ))}
              </div>
              {quizResult && (
                <button
                  type="button"
                  onClick={startQuiz}
                  className="mt-4 w-full py-2 rounded-lg bg-indigo-600 text-white text-sm font-semibold cursor-pointer"
                >
                  Próxima pergunta
                </button>
              )}
            </div>
          ) : (
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">
                Estruturas para identificar
              </div>
              <ul className="space-y-2">
                {item.structures.map((s) => (
                  <li key={s.id} className="p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950/50 border border-slate-200 dark:border-slate-800">
                    <div className="text-sm font-medium text-slate-900 dark:text-white">{s.label}</div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{s.hint}</div>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <p className="text-[11px] text-slate-500 dark:text-slate-400 px-1">
            ⚠️ Imagens esquemáticas para fins educacionais (ciclo básico). Não usar para diagnóstico clínico.
          </p>
        </div>
      </div>
    </div>
  );
}
