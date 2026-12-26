import { useState } from 'react';
import { ModuleHeader } from '../components/ModuleHeader';
import {
  calcAnionGap,
  calcCalcioCorrigido,
  calcCockcroftGault,
  calcIMC,
  calcOsmolaridade,
  calcPAM,
  calcSuperficieCorporal,
  type CalcResult,
} from '../lib/calculators';

function ResultBox({ result, formula }: { result: CalcResult; formula: string }) {
  const cls =
    result.level === 'critico'
      ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-300 dark:border-rose-800 text-rose-800 dark:text-rose-200'
      : result.level === 'alerta'
      ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-800 text-amber-800 dark:text-amber-200'
      : 'bg-teal-50 dark:bg-teal-950/40 border-teal-300 dark:border-teal-800 text-teal-800 dark:text-teal-200';

  return (
    <div className={`mt-4 rounded-xl border p-4 ${cls}`}>
      <div className="flex items-baseline gap-2">
        <span className="text-3xl font-bold">{result.value}</span>
        <span className="text-sm font-medium opacity-80">{result.unit}</span>
      </div>
      <p className="text-sm font-medium mt-1">{result.interpretation}</p>
      <p className="text-xs font-mono opacity-75 mt-2">Fórmula: {formula}</p>
    </div>
  );
}

const INPUT_CLS =
  'w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-white';

/** Reject NaN / Infinity and clamp negative values to zero. */
function parseInput(raw: string): number {
  const n = Number(raw);
  return Number.isFinite(n) ? Math.max(0, n) : 0;
}

export function Calculators() {
  // IMC & BSA
  const [pesoImc, setPesoImc] = useState(70);
  const [alturaImc, setAlturaImc] = useState(175);

  // Cockcroft-Gault
  const [idadeCg, setIdadeCg] = useState(30);
  const [pesoCg, setPesoCg] = useState(70);
  const [crCg, setCrCg] = useState(0.9);
  const [sexoCg, setSexoCg] = useState<'M' | 'F'>('M');

  // Osmolaridade
  const [naOsm, setNaOsm] = useState(140);
  const [gliOsm, setGliOsm] = useState(90);
  const [ureiaOsm, setUreiaOsm] = useState(30);

  // Ânion Gap
  const [naAg, setNaAg] = useState(140);
  const [clAg, setClAg] = useState(104);
  const [hco3Ag, setHco3Ag] = useState(24);

  // Cálcio corrigido
  const [caCorr, setCaCorr] = useState(9.2);
  const [albCorr, setAlbCorr] = useState(4.0);

  // PAM
  const [pasPam, setPasPam] = useState(120);
  const [padPam, setPadPam] = useState(80);

  return (
    <div>
      <ModuleHeader
        title="Calculadoras & Fórmulas"
        description="Cálculos essenciais do ciclo básico sempre com fórmula, unidades e aviso educacional (inspirado em OpenMedCalc e Medimetry)."
      />

      <div className="mb-5 p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 text-xs text-amber-800 dark:text-amber-200">
        Uso estritamente educacional para estudo de fisiologia, bioquímica e farmacologia. Sempre confira diretrizes e valores antes de qualquer conduta clínica real.
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* IMC & BSA */}
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <h3 className="font-bold text-slate-900 dark:text-white mb-3">IMC e Superfície Corporal (Mosteller)</h3>
          <div className="grid grid-cols-2 gap-3">
            <label className="text-xs text-slate-600 dark:text-slate-400">
              Peso (kg)
              <input type="number" value={pesoImc} onChange={(e) => setPesoImc(parseInput(e.target.value))} className={INPUT_CLS + ' mt-1'} />
            </label>
            <label className="text-xs text-slate-600 dark:text-slate-400">
              Altura (cm)
              <input type="number" value={alturaImc} onChange={(e) => setAlturaImc(parseInput(e.target.value))} className={INPUT_CLS + ' mt-1'} />
            </label>
          </div>
          <ResultBox result={calcIMC(pesoImc, alturaImc)} formula="IMC = peso(kg) / altura(m)²" />
          <ResultBox result={calcSuperficieCorporal(pesoImc, alturaImc)} formula="SC = √[(peso × altura_cm) / 3600]" />
        </div>

        {/* Cockcroft-Gault */}
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <h3 className="font-bold text-slate-900 dark:text-white mb-3">Clearance de Creatinina (Cockcroft-Gault)</h3>
          <div className="grid grid-cols-2 gap-3">
            <label className="text-xs text-slate-600 dark:text-slate-400">
              Idade (anos)
              <input type="number" value={idadeCg} onChange={(e) => setIdadeCg(parseInput(e.target.value))} className={INPUT_CLS + ' mt-1'} />
            </label>
            <label className="text-xs text-slate-600 dark:text-slate-400">
              Peso (kg)
              <input type="number" value={pesoCg} onChange={(e) => setPesoCg(parseInput(e.target.value))} className={INPUT_CLS + ' mt-1'} />
            </label>
            <label className="text-xs text-slate-600 dark:text-slate-400">
              Creatinina (mg/dL)
              <input type="number" step="0.1" value={crCg} onChange={(e) => setCrCg(parseInput(e.target.value))} className={INPUT_CLS + ' mt-1'} />
            </label>
            <label className="text-xs text-slate-600 dark:text-slate-400">
              Sexo biológico
              <select value={sexoCg} onChange={(e) => setSexoCg(e.target.value as 'M' | 'F')} className={INPUT_CLS + ' mt-1'}>
                <option value="M">Masculino (× 1,0)</option>
                <option value="F">Feminino (× 0,85)</option>
              </select>
            </label>
          </div>
          <ResultBox
            result={calcCockcroftGault(idadeCg, pesoCg, crCg, sexoCg)}
            formula="[(140 - idade) × peso] / (72 × Cr) [× 0,85 se F]"
          />
        </div>

        {/* Osmolaridade */}
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <h3 className="font-bold text-slate-900 dark:text-white mb-3">Osmolaridade Plasmática Calculada</h3>
          <div className="grid grid-cols-3 gap-3">
            <label className="text-xs text-slate-600 dark:text-slate-400">
              Na⁺ (mEq/L)
              <input type="number" value={naOsm} onChange={(e) => setNaOsm(parseInput(e.target.value))} className={INPUT_CLS + ' mt-1'} />
            </label>
            <label className="text-xs text-slate-600 dark:text-slate-400">
              Glicose (mg/dL)
              <input type="number" value={gliOsm} onChange={(e) => setGliOsm(parseInput(e.target.value))} className={INPUT_CLS + ' mt-1'} />
            </label>
            <label className="text-xs text-slate-600 dark:text-slate-400">
              Ureia (mg/dL)
              <input type="number" value={ureiaOsm} onChange={(e) => setUreiaOsm(parseInput(e.target.value))} className={INPUT_CLS + ' mt-1'} />
            </label>
          </div>
          <ResultBox result={calcOsmolaridade(naOsm, gliOsm, ureiaOsm)} formula="2 × Na + (Glicose / 18) + (Ureia / 6)" />
        </div>

        {/* Anion Gap */}
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <h3 className="font-bold text-slate-900 dark:text-white mb-3">Ânion Gap (sem K⁺)</h3>
          <div className="grid grid-cols-3 gap-3">
            <label className="text-xs text-slate-600 dark:text-slate-400">
              Na⁺ (mEq/L)
              <input type="number" value={naAg} onChange={(e) => setNaAg(parseInput(e.target.value))} className={INPUT_CLS + ' mt-1'} />
            </label>
            <label className="text-xs text-slate-600 dark:text-slate-400">
              Cl⁻ (mEq/L)
              <input type="number" value={clAg} onChange={(e) => setClAg(parseInput(e.target.value))} className={INPUT_CLS + ' mt-1'} />
            </label>
            <label className="text-xs text-slate-600 dark:text-slate-400">
              HCO₃⁻ (mEq/L)
              <input type="number" value={hco3Ag} onChange={(e) => setHco3Ag(parseInput(e.target.value))} className={INPUT_CLS + ' mt-1'} />
            </label>
          </div>
          <ResultBox result={calcAnionGap(naAg, clAg, hco3Ag)} formula="Na⁺ - (Cl⁻ + HCO₃⁻)" />
        </div>

        {/* Cálcio corrigido */}
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <h3 className="font-bold text-slate-900 dark:text-white mb-3">Cálcio Sérico Corrigido pela Albumina</h3>
          <div className="grid grid-cols-2 gap-3">
            <label className="text-xs text-slate-600 dark:text-slate-400">
              Ca²⁺ total (mg/dL)
              <input type="number" step="0.1" value={caCorr} onChange={(e) => setCaCorr(parseInput(e.target.value))} className={INPUT_CLS + ' mt-1'} />
            </label>
            <label className="text-xs text-slate-600 dark:text-slate-400">
              Albumina (g/dL)
              <input type="number" step="0.1" value={albCorr} onChange={(e) => setAlbCorr(parseInput(e.target.value))} className={INPUT_CLS + ' mt-1'} />
            </label>
          </div>
          <ResultBox result={calcCalcioCorrigido(caCorr, albCorr)} formula="Ca_total + 0,8 × (4,0 - albumina)" />
        </div>

        {/* PAM */}
        <div className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5">
          <h3 className="font-bold text-slate-900 dark:text-white mb-3">Pressão Arterial Média (PAM)</h3>
          <div className="grid grid-cols-2 gap-3">
            <label className="text-xs text-slate-600 dark:text-slate-400">
              PAS — Sistólica (mmHg)
              <input type="number" value={pasPam} onChange={(e) => setPasPam(parseInput(e.target.value))} className={INPUT_CLS + ' mt-1'} />
            </label>
            <label className="text-xs text-slate-600 dark:text-slate-400">
              PAD — Diastólica (mmHg)
              <input type="number" value={padPam} onChange={(e) => setPadPam(parseInput(e.target.value))} className={INPUT_CLS + ' mt-1'} />
            </label>
          </div>
          <ResultBox result={calcPAM(pasPam, padPam)} formula="(PAS + 2 × PAD) / 3" />
        </div>
      </div>
    </div>
  );
}
