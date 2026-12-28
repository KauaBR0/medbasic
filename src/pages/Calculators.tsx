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
  parseDecimal,
  type CalcResult,
} from '../lib/calculators';

function ResultBox({ result, formula }: { result: CalcResult; formula: string }) {
  const cls =
    result.level === 'critico'
      ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-300 dark:border-rose-800 text-rose-900 dark:text-rose-100'
      : result.level === 'alerta'
      ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-100'
      : 'bg-teal-50 dark:bg-teal-950/40 border-teal-300 dark:border-teal-800 text-teal-900 dark:text-teal-100';

  const formulaCls =
    result.level === 'critico'
      ? 'text-rose-800 dark:text-rose-200'
      : result.level === 'alerta'
      ? 'text-amber-800 dark:text-amber-200'
      : 'text-teal-800 dark:text-teal-200';

  return (
    <div className={`mt-4 rounded-xl border p-4 ${cls}`} role="status" aria-live="polite">
      <div className="flex items-baseline gap-2">
        <span className="text-3xl font-bold tabular-nums">{result.value}</span>
        {result.unit && <span className={`text-sm font-medium ${formulaCls}`}>{result.unit}</span>}
      </div>
      <p className="mt-1 text-sm font-medium">{result.interpretation}</p>
      <p className={`mt-2 font-mono text-xs ${formulaCls}`}>Fórmula: {formula}</p>
    </div>
  );
}

export function Calculators() {
  // IMC & BSA
  const [pesoImc, setPesoImc] = useState('70');
  const [alturaImc, setAlturaImc] = useState('175');

  // Cockcroft-Gault
  const [idadeCg, setIdadeCg] = useState('30');
  const [pesoCg, setPesoCg] = useState('70');
  const [crCg, setCrCg] = useState('0.9');
  const [sexoCg, setSexoCg] = useState<'M' | 'F'>('M');

  // Osmolaridade
  const [naOsm, setNaOsm] = useState('140');
  const [gliOsm, setGliOsm] = useState('90');
  const [ureiaOsm, setUreiaOsm] = useState('30');

  // Ânion Gap
  const [naAg, setNaAg] = useState('140');
  const [clAg, setClAg] = useState('104');
  const [hco3Ag, setHco3Ag] = useState('24');

  // Cálcio corrigido
  const [caCorr, setCaCorr] = useState('9.2');
  const [albCorr, setAlbCorr] = useState('4.0');

  // PAM
  const [pasPam, setPasPam] = useState('120');
  const [padPam, setPadPam] = useState('80');

  const pesoImcNum = parseDecimal(pesoImc);
  const alturaImcNum = parseDecimal(alturaImc);

  return (
    <div>
      <ModuleHeader
        title="Calculadoras & Fórmulas"
        description="Cálculos essenciais do ciclo básico sempre com fórmula, unidades e aviso educacional (inspirado em OpenMedCalc e Medimetry)."
      />

      <div className="mb-5 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
        Uso estritamente educacional para estudo de fisiologia, bioquímica e farmacologia. Sempre confira diretrizes e valores antes de qualquer conduta clínica real.
      </div>

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {/* IMC & BSA */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="mb-3 font-bold text-slate-900 dark:text-white">IMC e Superfície Corporal (Mosteller)</h3>
          <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2">
            <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Peso (kg)
              <input
                type="text"
                inputMode="decimal"
                value={pesoImc}
                onChange={(e) => setPesoImc(e.target.value)}
                className="field mt-1"
              />
            </label>
            <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Altura (cm)
              <input
                type="text"
                inputMode="decimal"
                value={alturaImc}
                onChange={(e) => setAlturaImc(e.target.value)}
                className="field mt-1"
              />
            </label>
          </div>
          <ResultBox result={calcIMC(pesoImcNum, alturaImcNum)} formula="IMC = peso(kg) / altura(m)²" />
          <ResultBox
            result={calcSuperficieCorporal(pesoImcNum, alturaImcNum)}
            formula="SC = √[(peso × altura_cm) / 3600]"
          />
        </div>

        {/* Cockcroft-Gault */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="mb-3 font-bold text-slate-900 dark:text-white">Clearance de Creatinina (Cockcroft-Gault)</h3>
          <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2">
            <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Idade (anos)
              <input
                type="text"
                inputMode="decimal"
                value={idadeCg}
                onChange={(e) => setIdadeCg(e.target.value)}
                className="field mt-1"
              />
            </label>
            <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Peso (kg)
              <input
                type="text"
                inputMode="decimal"
                value={pesoCg}
                onChange={(e) => setPesoCg(e.target.value)}
                className="field mt-1"
              />
            </label>
            <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Creatinina (mg/dL)
              <input
                type="text"
                inputMode="decimal"
                value={crCg}
                onChange={(e) => setCrCg(e.target.value)}
                className="field mt-1"
              />
            </label>
            <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Sexo biológico
              <select
                value={sexoCg}
                onChange={(e) => setSexoCg(e.target.value as 'M' | 'F')}
                className="field mt-1"
              >
                <option value="M">Masculino (× 1,0)</option>
                <option value="F">Feminino (× 0,85)</option>
              </select>
            </label>
          </div>
          <ResultBox
            result={calcCockcroftGault(parseDecimal(idadeCg), parseDecimal(pesoCg), parseDecimal(crCg), sexoCg)}
            formula="[(140 - idade) × peso] / (72 × Cr) [× 0,85 se F]"
          />
        </div>

        {/* Osmolaridade */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="mb-3 font-bold text-slate-900 dark:text-white">Osmolaridade Plasmática Calculada</h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Na⁺ (mEq/L)
              <input
                type="text"
                inputMode="decimal"
                value={naOsm}
                onChange={(e) => setNaOsm(e.target.value)}
                className="field mt-1"
              />
            </label>
            <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Glicose (mg/dL)
              <input
                type="text"
                inputMode="decimal"
                value={gliOsm}
                onChange={(e) => setGliOsm(e.target.value)}
                className="field mt-1"
              />
            </label>
            <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Ureia (mg/dL)
              <input
                type="text"
                inputMode="decimal"
                value={ureiaOsm}
                onChange={(e) => setUreiaOsm(e.target.value)}
                className="field mt-1"
              />
            </label>
          </div>
          <ResultBox
            result={calcOsmolaridade(parseDecimal(naOsm), parseDecimal(gliOsm), parseDecimal(ureiaOsm))}
            formula="2 × Na + (Glicose / 18) + (Ureia / 6)"
          />
        </div>

        {/* Anion Gap */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="mb-3 font-bold text-slate-900 dark:text-white">Ânion Gap (sem K⁺)</h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Na⁺ (mEq/L)
              <input
                type="text"
                inputMode="decimal"
                value={naAg}
                onChange={(e) => setNaAg(e.target.value)}
                className="field mt-1"
              />
            </label>
            <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Cl⁻ (mEq/L)
              <input
                type="text"
                inputMode="decimal"
                value={clAg}
                onChange={(e) => setClAg(e.target.value)}
                className="field mt-1"
              />
            </label>
            <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
              HCO₃⁻ (mEq/L)
              <input
                type="text"
                inputMode="decimal"
                value={hco3Ag}
                onChange={(e) => setHco3Ag(e.target.value)}
                className="field mt-1"
              />
            </label>
          </div>
          <ResultBox
            result={calcAnionGap(parseDecimal(naAg), parseDecimal(clAg), parseDecimal(hco3Ag))}
            formula="Na⁺ - (Cl⁻ + HCO₃⁻)"
          />
        </div>

        {/* Cálcio corrigido */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="mb-3 font-bold text-slate-900 dark:text-white">Cálcio Sérico Corrigido pela Albumina</h3>
          <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2">
            <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Ca²⁺ total (mg/dL)
              <input
                type="text"
                inputMode="decimal"
                value={caCorr}
                onChange={(e) => setCaCorr(e.target.value)}
                className="field mt-1"
              />
            </label>
            <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Albumina (g/dL)
              <input
                type="text"
                inputMode="decimal"
                value={albCorr}
                onChange={(e) => setAlbCorr(e.target.value)}
                className="field mt-1"
              />
            </label>
          </div>
          <ResultBox
            result={calcCalcioCorrigido(parseDecimal(caCorr), parseDecimal(albCorr))}
            formula="Ca_total + 0,8 × (4,0 - albumina)"
          />
        </div>

        {/* PAM */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="mb-3 font-bold text-slate-900 dark:text-white">Pressão Arterial Média (PAM)</h3>
          <div className="grid grid-cols-1 gap-3 min-[420px]:grid-cols-2">
            <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
              PAS — Sistólica (mmHg)
              <input
                type="text"
                inputMode="decimal"
                value={pasPam}
                onChange={(e) => setPasPam(e.target.value)}
                className="field mt-1"
              />
            </label>
            <label className="text-xs font-medium text-slate-600 dark:text-slate-400">
              PAD — Diastólica (mmHg)
              <input
                type="text"
                inputMode="decimal"
                value={padPam}
                onChange={(e) => setPadPam(e.target.value)}
                className="field mt-1"
              />
            </label>
          </div>
          <ResultBox
            result={calcPAM(parseDecimal(pasPam), parseDecimal(padPam))}
            formula="(PAS + 2 × PAD) / 3"
          />
        </div>
      </div>
    </div>
  );
}
