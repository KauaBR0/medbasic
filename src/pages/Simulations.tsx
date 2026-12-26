import { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ReferenceLine,
} from 'recharts';
import { ModuleHeader } from '../components/ModuleHeader';
import { simulatePk, type PkParams } from '../lib/pkpd';

const PRESETS: { label: string; params: PkParams; mtc: number; mec: number }[] = [
  {
    label: 'Antibiótico IV (8/8h)',
    params: { doseMg: 500, intervalHours: 8, halfLifeHours: 4, vdLiters: 25, bioavailability: 1, kaPerHour: 1.5, numDoses: 8, route: 'IV' },
    mtc: 32,
    mec: 6,
  },
  {
    label: 'Analgésico Oral (6/6h)',
    params: { doseMg: 500, intervalHours: 6, halfLifeHours: 3, vdLiters: 50, bioavailability: 0.85, kaPerHour: 1.8, numDoses: 8, route: 'Oral' },
    mtc: 20,
    mec: 5,
  },
  {
    label: 'Fármaco Meia-vida Longa (24/24h)',
    params: { doseMg: 100, intervalHours: 24, halfLifeHours: 18, vdLiters: 35, bioavailability: 0.9, kaPerHour: 1.2, numDoses: 6, route: 'Oral' },
    mtc: 10,
    mec: 2.5,
  },
];

export function Simulations() {
  const [params, setParams] = useState<PkParams>(PRESETS[0].params);
  const [mtc, setMtc] = useState(PRESETS[0].mtc); // Concentração tóxica mínima
  const [mec, setMec] = useState(PRESETS[0].mec); // Concentração efetiva mínima

  const summary = useMemo(() => simulatePk(params), [params]);

  const applyPreset = (p: (typeof PRESETS)[number]) => {
    setParams(p.params);
    setMtc(p.mtc);
    setMec(p.mec);
  };

  return (
    <div>
      <ModuleHeader
        title="Simulador PK/PD Interativo"
        description="Modelo monocompartimental de concentração plasmática × tempo (inspirado em stanpumpR e gPKPDviz)."
      />

      <div className="mb-5 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 text-xs text-amber-800 dark:text-amber-200">
        Fins educacionais · não substitui julgamento clínico; revise sempre fontes e diretrizes.
      </div>

      <div className="flex flex-wrap gap-2 mb-5">
        {PRESETS.map((p) => (
          <button
            type="button"
            key={p.label}
            onClick={() => applyPreset(p)}
            className="px-3 py-1.5 rounded-lg text-xs font-medium bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:border-teal-500 cursor-pointer"
          >
            Preset: {p.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Controls */}
        <div className="lg:col-span-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">
          <div className="flex gap-2">
            {(['IV', 'Oral'] as const).map((route) => (
              <button
                type="button"
                key={route}
                onClick={() => setParams((p) => ({ ...p, route }))}
                className={`flex-1 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                  params.route === route
                    ? 'bg-teal-600 text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                Via {route}
              </button>
            ))}
          </div>

          <label className="block text-xs">
            <div className="flex justify-between mb-1">
              <span className="text-slate-600 dark:text-slate-400">Dose</span>
              <span className="font-semibold">{params.doseMg} mg</span>
            </div>
            <input
              type="range"
              min={50}
              max={1500}
              step={25}
              value={params.doseMg}
              onChange={(e) => setParams((p) => ({ ...p, doseMg: Number(e.target.value) }))}
              className="w-full accent-teal-600"
            />
          </label>

          <label className="block text-xs">
            <div className="flex justify-between mb-1">
              <span className="text-slate-600 dark:text-slate-400">Intervalo entre doses</span>
              <span className="font-semibold">{params.intervalHours} h</span>
            </div>
            <input
              type="range"
              min={2}
              max={24}
              step={1}
              value={params.intervalHours}
              onChange={(e) => setParams((p) => ({ ...p, intervalHours: Number(e.target.value) }))}
              className="w-full accent-teal-600"
            />
          </label>

          <label className="block text-xs">
            <div className="flex justify-between mb-1">
              <span className="text-slate-600 dark:text-slate-400">Meia-vida (t½)</span>
              <span className="font-semibold">{params.halfLifeHours} h</span>
            </div>
            <input
              type="range"
              min={1}
              max={24}
              step={0.5}
              value={params.halfLifeHours}
              onChange={(e) => setParams((p) => ({ ...p, halfLifeHours: Number(e.target.value) }))}
              className="w-full accent-teal-600"
            />
          </label>

          <label className="block text-xs">
            <div className="flex justify-between mb-1">
              <span className="text-slate-600 dark:text-slate-400">Volume de distribuição (Vd)</span>
              <span className="font-semibold">{params.vdLiters} L</span>
            </div>
            <input
              type="range"
              min={5}
              max={100}
              step={1}
              value={params.vdLiters}
              onChange={(e) => setParams((p) => ({ ...p, vdLiters: Number(e.target.value) }))}
              className="w-full accent-teal-600"
            />
          </label>

          {params.route === 'Oral' && (
            <label className="block text-xs">
              <div className="flex justify-between mb-1">
                <span className="text-slate-600 dark:text-slate-400">Biodisponibilidade (F)</span>
                <span className="font-semibold">{Math.round(params.bioavailability * 100)}%</span>
              </div>
              <input
                type="range"
                min={0.2}
                max={1}
                step={0.05}
                value={params.bioavailability}
                onChange={(e) => setParams((p) => ({ ...p, bioavailability: Number(e.target.value) }))}
                className="w-full accent-teal-600"
              />
            </label>
          )}

          <label className="block text-xs">
            <div className="flex justify-between mb-1">
              <span className="text-slate-600 dark:text-slate-400">Número de doses</span>
              <span className="font-semibold">{params.numDoses}</span>
            </div>
            <input
              type="range"
              min={1}
              max={12}
              step={1}
              value={params.numDoses}
              onChange={(e) => setParams((p) => ({ ...p, numDoses: Number(e.target.value) }))}
              className="w-full accent-teal-600"
            />
          </label>
        </div>

        {/* Chart & metrics */}
        <div className="lg:col-span-8 space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3.5">
              <div className="text-[11px] text-slate-500">Cmax (Pico)</div>
              <div className="text-lg font-bold text-teal-600 dark:text-teal-400">{summary.cmax} mg/L</div>
            </div>
            <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3.5">
              <div className="text-[11px] text-slate-500">Ctrough (pré-dose)</div>
              <div className="text-lg font-bold text-blue-600 dark:text-blue-400">{summary.ctrough} mg/L</div>
            </div>
            <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3.5">
              <div className="text-[11px] text-slate-500">Steady State (~4,5 t½)</div>
              <div className="text-lg font-bold text-amber-600 dark:text-amber-400">{summary.steadyStateTimeH} h</div>
            </div>
            <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3.5">
              <div className="text-[11px] text-slate-500">Constante Ke</div>
              <div className="text-lg font-bold text-slate-700 dark:text-slate-200">{summary.ke} h⁻¹</div>
            </div>
          </div>

          <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
            <div className="flex items-center justify-between mb-3 text-xs text-slate-500">
              <span className="font-semibold text-slate-800 dark:text-slate-200">
                Curva Concentração Plasmática (mg/L) × Tempo (h)
              </span>
              <span>Linha vermelha: CMT · Linha verde: CME</span>
            </div>
            <div className="h-[340px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={summary.points} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="pkGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#0d9488" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#0d9488" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.2} />
                  <XAxis
                    dataKey="hour"
                    tick={{ fontSize: 11, fill: '#94a3b8' }}
                    unit="h"
                  />
                  <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#0f172a',
                      border: '1px solid #334155',
                      borderRadius: 8,
                      color: '#f8fafc',
                      fontSize: 12,
                    }}
                    formatter={(v: unknown) => [`${v} mg/L`, 'Concentração']}
                    labelFormatter={(l) => `Tempo: ${l} h`}
                  />
                  <ReferenceLine y={mtc} stroke="#e11d48" strokeDasharray="5 5" label={{ value: 'CMT (tóxico)', fill: '#e11d48', fontSize: 11, position: 'insideTopRight' }} />
                  <ReferenceLine y={mec} stroke="#10b981" strokeDasharray="5 5" label={{ value: 'CME (efetivo)', fill: '#10b981', fontSize: 11, position: 'insideBottomRight' }} />
                  <Area
                    type="monotone"
                    dataKey="concMgL"
                    stroke="#0d9488"
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#pkGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
