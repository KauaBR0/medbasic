import { useState, useMemo, type KeyboardEvent } from 'react';
import { Search, RotateCw, Eye, EyeOff, BookOpen } from 'lucide-react';
import { ANATOMY_STRUCTURES } from '../data/anatomyStructures';
import { ModuleHeader } from '../components/ModuleHeader';

interface ModelProps {
  visibleParts: Set<string>;
  activeId: string | null;
  onSelect: (id: string) => void;
}

function SimplifiedBodyModel({ visibleParts, activeId, onSelect }: ModelProps) {
  const isVis = (k: string) => visibleParts.has(k);
  const isActive = (k: string) => activeId === k;

  const partClass = (key: string, base: string) =>
    `${base} cursor-pointer transition-all duration-200 ${
      isVis(key) ? 'opacity-90 hover:opacity-100' : 'opacity-10 hover:opacity-30'
    } ${isActive(key) ? 'stroke-teal-400 stroke-[2.5]' : 'stroke-slate-900/20 dark:stroke-white/20 stroke-[0.5]'}`;

  const interactive = (key: string, label: string) => ({
    role: 'button' as const,
    tabIndex: 0,
    'aria-label': label,
    'aria-pressed': isActive(key),
    onClick: () => onSelect(key),
    onKeyDown: (e: KeyboardEvent<SVGGElement>) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onSelect(key);
      }
    },
  });

  return (
    <svg viewBox="0 0 300 500" className="w-full h-full max-h-[520px] drop-shadow-xl select-none">
      {/* Silhouette */}
      <g fill="#cbd5e1" className="dark:fill-slate-800" stroke="#94a3b8" strokeWidth="1">
        <circle cx="150" cy="52" r="34" />
        <path d="M 132 82 L 168 82 L 172 105 L 128 105 Z" />
        <path d="M 108 105 L 192 105 L 202 150 L 206 240 L 195 340 L 185 390 L 160 390 L 150 280 L 140 390 L 115 390 L 105 340 L 94 240 L 98 150 Z" />
        <path d="M 108 105 L 94 150 L 82 230 L 78 290 L 96 290 L 106 220 L 110 160 Z" />
        <path d="M 192 105 L 206 150 L 218 230 L 222 290 L 204 290 L 194 220 L 190 160 Z" />
        <path d="M 115 390 L 140 390 L 138 455 L 142 495 L 114 495 L 112 450 Z" />
        <path d="M 160 390 L 185 390 L 188 450 L 186 495 L 158 495 L 162 455 Z" />
      </g>

      {/* Brain */}
      <g
        {...interactive('brain', 'Selecionar encéfalo')}
        className={partClass('brain', 'fill-yellow-400')}
      >
        <path d="M 124 40 C 124 24 136 18 150 18 C 164 18 176 24 176 40 C 178 56 170 68 160 72 L 140 72 C 130 68 122 56 124 40 Z" />
        <path d="M 150 20 L 150 70" fill="none" />
        <path d="M 136 30 Q 150 36 164 30 M 134 46 Q 150 54 166 46 M 136 60 Q 150 66 164 60" fill="none" />
      </g>

      {/* Trachea */}
      <g {...interactive('trachea', 'Selecionar traqueia')} className={partClass('trachea', 'fill-cyan-300')}>
        <rect x="144" y="80" width="12" height="52" rx="3" />
        <line x1="144" y1="86" x2="156" y2="86" />
        <line x1="144" y1="92" x2="156" y2="92" />
        <line x1="144" y1="98" x2="156" y2="98" />
        <line x1="144" y1="104" x2="156" y2="104" />
        <line x1="144" y1="110" x2="156" y2="110" />
        <line x1="144" y1="116" x2="156" y2="116" />
      </g>

      {/* Lungs */}
      <g {...interactive('lung_r', 'Selecionar pulmão direito')} className={partClass('lung_r', 'fill-pink-300')}>
        <path d="M 145 130 C 128 130 114 140 110 165 C 106 190 108 220 118 235 C 130 240 142 230 146 210 Z" />
        <path d="M 112 170 L 142 175 M 114 200 L 140 200" fill="none" />
      </g>
      <g {...interactive('lung_l', 'Selecionar pulmão esquerdo')} className={partClass('lung_l', 'fill-pink-400')}>
        <path d="M 155 130 C 172 130 186 140 190 165 C 194 190 192 220 182 235 C 170 240 158 230 154 210 Z" />
        <path d="M 158 175 L 188 170 M 160 200 L 186 200" fill="none" />
        <path d="M 154 210 Q 160 225 168 235" fill="none" />
      </g>

      {/* Aorta */}
      <g {...interactive('aorta', 'Selecionar aorta')} className={partClass('aorta', 'fill-red-500')}>
        <path d="M 158 145 C 176 140 182 125 176 112 C 170 102 156 100 150 106 L 154 114 C 160 110 166 114 168 122 C 170 132 164 140 154 145 Z" />
      </g>

      {/* Heart */}
      <g {...interactive('heart', 'Selecionar coração')} className={partClass('heart', 'fill-rose-500')}>
        <path d="M 150 162 C 140 150 126 154 124 168 C 122 186 138 206 150 218 C 162 206 178 186 176 168 C 174 154 160 150 150 162 Z" />
        <path d="M 150 162 L 150 218" fill="none" />
        <path d="M 136 170 Q 150 178 164 170" fill="none" />
      </g>

      {/* Liver */}
      <g {...interactive('liver', 'Selecionar fígado')} className={partClass('liver', 'fill-orange-800')}>
        <path d="M 112 238 C 112 224 130 218 152 222 C 172 226 184 240 180 258 C 176 272 158 278 138 274 C 120 270 112 256 112 238 Z" />
        <path d="M 150 224 L 146 272" fill="none" />
      </g>

      {/* Stomach */}
      <g {...interactive('stomach', 'Selecionar estômago')} className={partClass('stomach', 'fill-amber-400')}>
        <path d="M 152 246 C 166 242 184 246 188 264 C 192 284 180 298 162 296 C 148 294 144 278 146 262 Z" />
      </g>

      {/* Kidneys */}
      <g {...interactive('kidney_r', 'Selecionar rim direito')} className={partClass('kidney_r', 'fill-violet-500')}>
        <path d="M 122 282 C 112 282 106 294 108 310 C 110 326 122 332 132 328 C 140 324 142 308 138 294 C 136 286 130 282 122 282 Z M 134 300 L 146 295" />
      </g>
      <g {...interactive('kidney_l', 'Selecionar rim esquerdo')} className={partClass('kidney_l', 'fill-violet-400')}>
        <path d="M 178 282 C 188 282 194 294 192 310 C 190 326 178 332 168 328 C 160 324 158 308 162 294 C 164 286 170 282 178 282 Z M 166 300 L 154 295" />
      </g>

      {/* Labels hint */}
      <text x="150" y="485" textAnchor="middle" fontSize="9" fill="#94a3b8">
        Clique em uma estrutura para ver detalhes
      </text>
    </svg>
  );
}

export function Anatomy3D() {
  const [query, setQuery] = useState('');
  const [activeId, setActiveId] = useState<string | null>(ANATOMY_STRUCTURES[0]?.meshKey ?? null);
  const [visibleSystems, setVisibleSystems] = useState<Set<string>>(
    new Set(ANATOMY_STRUCTURES.map((s) => s.meshKey))
  );
  const [quizMode, setQuizMode] = useState(false);
  const [quizReveal, setQuizReveal] = useState(false);
  const [quizDeck, setQuizDeck] = useState<string[]>([]);

  const filtered = useMemo(() => {
    const q = query.toLowerCase().trim();
    if (!q) return ANATOMY_STRUCTURES;
    return ANATOMY_STRUCTURES.filter(
      (s) =>
        s.name.toLowerCase().includes(q) ||
        s.latinName.toLowerCase().includes(q) ||
        s.system.toLowerCase().includes(q) ||
        s.region.toLowerCase().includes(q)
    );
  }, [query]);

  const active = ANATOMY_STRUCTURES.find((s) => s.meshKey === activeId) ?? null;

  const toggleVisibility = (meshKey: string) => {
    setVisibleSystems((prev) => {
      const next = new Set(prev);
      if (next.has(meshKey)) next.delete(meshKey);
      else next.add(meshKey);
      return next;
    });
  };

  const showAll = () => setVisibleSystems(new Set(ANATOMY_STRUCTURES.map((s) => s.meshKey)));

  const handleSelect = (meshKey: string) => {
    setActiveId(meshKey);
    setQuizReveal(false);
  };

  /** Shuffle remaining structures into a deck so a quiz round never repeats until exhausted. */
  const shuffleKeys = (keys: string[]): string[] => {
    const arr = [...keys];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  };

  const randomQuiz = () => {
    const allKeys = ANATOMY_STRUCTURES.map((s) => s.meshKey);
    let deck = quizDeck.filter((k) => k !== activeId && allKeys.includes(k));
    if (deck.length === 0) {
      deck = shuffleKeys(allKeys.filter((k) => k !== activeId));
    }
    const [next, ...rest] = deck;
    setQuizDeck(rest);
    if (next) setActiveId(next);
    setQuizReveal(false);
    setQuizMode(true);
  };

  return (
    <div>
      <ModuleHeader
        title="Anatomia 3D (Explorador Didático)"
        description="Modelo 3D web simplificado e interativo para revisar estruturas do ciclo básico (inspirado em Open Anatomy 3D e Human Atlas)."
        actions={
          <div className="flex gap-2">
            <button
              type="button"
              onClick={randomQuiz}
              className="px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-sm font-semibold cursor-pointer"
            >
              Quiz: Identificar
            </button>
            <button
              type="button"
              onClick={() => {
                setQuizMode(false);
                setQuizReveal(false);
              }}
              className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-sm cursor-pointer"
            >
              Modo Estudo
            </button>
          </div>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* 3D Viewer */}
        <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-4 sm:p-6 shadow-sm">
          <div className="flex items-center justify-between mb-3">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Visualização esquemática interativa (clique para selecionar)
            </div>
            <button
              type="button"
              onClick={showAll}
              className="text-xs inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              <RotateCw className="w-3.5 h-3.5" />
              Mostrar tudo
            </button>
          </div>

          <div className="bg-slate-100 dark:bg-slate-950/70 rounded-xl border border-slate-200 dark:border-slate-800 p-4 min-h-[420px] flex items-center justify-center">
            <SimplifiedBodyModel
              visibleParts={visibleSystems}
              activeId={activeId}
              onSelect={handleSelect}
            />
          </div>

          {quizMode && active && (
            <div className="mt-4 p-4 rounded-xl bg-indigo-50 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-900">
              <div className="text-sm font-semibold text-indigo-900 dark:text-indigo-200">
                Qual é a estrutura destacada em cor/seleção?
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {quizReveal ? (
                  <span className="text-sm text-indigo-800 dark:text-indigo-100">
                    <strong>Resposta:</strong> {active.name} ({active.latinName})
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => setQuizReveal(true)}
                    className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white text-xs font-semibold cursor-pointer"
                  >
                    Revelar resposta
                  </button>
                )}
                <button
                  type="button"
                  onClick={randomQuiz}
                  className="px-3 py-1.5 rounded-lg border border-indigo-300 dark:border-indigo-700 text-indigo-800 dark:text-indigo-200 text-xs font-semibold cursor-pointer"
                >
                  Próxima estrutura →
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Structure list + details */}
        <div className="lg:col-span-5 space-y-4">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar estrutura, sistema ou região..."
              aria-label="Buscar estrutura, sistema ou região"
              className="w-full rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 pl-9 pr-3 py-2.5 text-sm"
            />
          </div>

          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-hidden">
            <div className="max-h-[260px] overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.map((s) => (
                <div
                  key={s.id}
                  className={`flex items-center gap-2 px-3 py-2.5 ${
                    activeId === s.meshKey ? 'bg-teal-50 dark:bg-teal-950/40' : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => toggleVisibility(s.meshKey)}
                    aria-label={visibleSystems.has(s.meshKey) ? `Ocultar ${s.name}` : `Mostrar ${s.name}`}
                    className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                    title={visibleSystems.has(s.meshKey) ? 'Ocultar' : 'Mostrar'}
                  >
                    {visibleSystems.has(s.meshKey) ? <Eye className="w-4 h-4" /> : <EyeOff className="w-4 h-4" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSelect(s.meshKey)}
                    className="min-w-0 flex-1 flex items-center gap-2 text-left cursor-pointer"
                  >
                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: s.color }} />
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-medium text-slate-900 dark:text-white truncate">{s.name}</div>
                      <div className="text-[11px] text-slate-500 truncate">
                        {s.system} · {s.region}
                      </div>
                    </div>
                  </button>
                </div>
              ))}
            </div>
          </div>

          {active && (
            <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wider text-teal-600 dark:text-teal-400">
                    {active.system}
                  </div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white mt-0.5">
                    {active.name}
                  </h3>
                  <p className="text-xs italic text-slate-500">{active.latinName}</p>
                </div>
                <span className="w-4 h-4 rounded-full shrink-0 mt-1" style={{ backgroundColor: active.color }} />
              </div>
              <p className="text-sm text-slate-700 dark:text-slate-300 mt-3 leading-relaxed">
                {active.description}
              </p>
              <div className="mt-4 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900">
                <div className="flex items-center gap-1.5 text-xs font-bold text-amber-700 dark:text-amber-400 mb-1">
                  <BookOpen className="w-3.5 h-3.5" />
                  Pérola Clínica / Anatômica
                </div>
                <p className="text-xs text-amber-900 dark:text-amber-100 leading-relaxed">
                  {active.clinicalPearl}
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
