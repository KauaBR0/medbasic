export interface CalcResult {
  value: string;
  unit: string;
  interpretation: string;
  level: 'normal' | 'alerta' | 'critico';
}

const INVALID_RESULT: CalcResult = {
  value: '—',
  unit: '',
  interpretation: 'Verifique os valores informados',
  level: 'alerta',
};

function isFiniteNumber(n: number): boolean {
  return Number.isFinite(n);
}

/**
 * Parse decimal text from a form field (accepts comma or dot).
 * Empty, incomplete ("1.") or negative inputs return NaN so calculators show
 * "Verifique os valores informados" instead of silently treating missing data as 0.
 */
export function parseDecimal(raw: string): number {
  const normalized = raw.trim().replace(',', '.');
  if (!normalized || normalized === '.' || normalized === '-' || normalized.endsWith('.')) {
    return Number.NaN;
  }
  const n = Number(normalized);
  return Number.isFinite(n) && n >= 0 ? n : Number.NaN;
}

function isPositive(n: number): boolean {
  return Number.isFinite(n) && n > 0;
}

function buildResult(
  rawValue: number,
  decimals: number,
  unit: string,
  interpret: (v: number) => { interpretation: string; level: CalcResult['level'] }
): CalcResult {
  if (!isFiniteNumber(rawValue)) return INVALID_RESULT;
  const { interpretation, level } = interpret(rawValue);
  return { value: rawValue.toFixed(decimals), unit, interpretation, level };
}

export function calcIMC(pesoKg: number, alturaCm: number): CalcResult {
  if (!isPositive(pesoKg) || !isPositive(alturaCm)) return INVALID_RESULT;
  const h = alturaCm / 100;
  const imc = pesoKg / (h * h);
  return buildResult(imc, 1, 'kg/m²', (v) => {
    if (v < 18.5) return { interpretation: 'Baixo peso', level: 'alerta' };
    if (v >= 30) return { interpretation: 'Obesidade', level: 'critico' };
    if (v >= 25) return { interpretation: 'Sobrepeso', level: 'alerta' };
    return { interpretation: 'Eutrofia', level: 'normal' };
  });
}

export function calcSuperficieCorporal(pesoKg: number, alturaCm: number): CalcResult {
  if (!isPositive(pesoKg) || !isPositive(alturaCm)) return INVALID_RESULT;
  const bsa = Math.sqrt((pesoKg * alturaCm) / 3600);
  if (!isFiniteNumber(bsa)) return INVALID_RESULT;
  return {
    value: bsa.toFixed(2),
    unit: 'm²',
    interpretation: 'Referência média adulto ~1,73 m² (Fórmula de Mosteller)',
    level: 'normal',
  };
}

export function calcCockcroftGault(
  idade: number,
  pesoKg: number,
  creatininaMgDl: number,
  sexo: 'M' | 'F'
): CalcResult {
  if (!isFiniteNumber(idade) || idade < 0 || idade >= 140 || !isPositive(pesoKg) || !isPositive(creatininaMgDl)) {
    return INVALID_RESULT;
  }
  let clcr = ((140 - idade) * pesoKg) / (72 * creatininaMgDl);
  if (sexo === 'F') clcr *= 0.85;
  return buildResult(clcr, 1, 'mL/min', (v) => {
    if (v < 30) return { interpretation: 'Redução grave (< 30) — atenção para ajuste de dose', level: 'critico' };
    if (v < 60) return { interpretation: 'Redução moderada (30–59)', level: 'alerta' };
    if (v < 90) return { interpretation: 'Levemente reduzido (60–89)', level: 'normal' };
    return { interpretation: 'Função renal preservada (≥ 90)', level: 'normal' };
  });
}

export function calcOsmolaridade(na: number, glicoseMgDl: number, ureiaMgDl: number): CalcResult {
  if (!isFiniteNumber(na) || !isFiniteNumber(glicoseMgDl) || !isFiniteNumber(ureiaMgDl)) return INVALID_RESULT;
  const osm = 2 * na + glicoseMgDl / 18 + ureiaMgDl / 6;
  return buildResult(osm, 1, 'mOsm/kg', (v) => {
    if (v < 275) return { interpretation: 'Hiposmolar (< 275)', level: 'alerta' };
    if (v > 320) return { interpretation: 'Hiperosmolar grave (> 320 mOsm/kg)', level: 'critico' };
    if (v > 295) return { interpretation: 'Hiperosmolar (> 295)', level: 'alerta' };
    return { interpretation: 'Normal (275–295 mOsm/kg)', level: 'normal' };
  });
}

export function calcAnionGap(na: number, cl: number, hco3: number): CalcResult {
  if (!isFiniteNumber(na) || !isFiniteNumber(cl) || !isFiniteNumber(hco3)) return INVALID_RESULT;
  const ag = na - (cl + hco3);
  return buildResult(ag, 1, 'mEq/L', (v) => {
    const high = {
      interpretation: 'Ânion Gap aumentado (> 12) — pensar em MUDPILES (acidose lática, cetoacidose, etc.)',
      level: v > 20 ? ('critico' as const) : ('alerta' as const),
    };
    if (v > 12) return high;
    if (v < 8) return { interpretation: 'Ânion Gap reduzido (< 8) — avaliar hipoalbuminemia', level: 'alerta' };
    return { interpretation: 'Normal (8–12 mEq/L sem K⁺)', level: 'normal' };
  });
}

export function calcCalcioCorrigido(caTotal: number, albumina: number): CalcResult {
  if (!isFiniteNumber(caTotal) || !isFiniteNumber(albumina)) return INVALID_RESULT;
  const caCorr = caTotal + 0.8 * (4.0 - albumina);
  return buildResult(caCorr, 2, 'mg/dL', (v) => {
    if (v < 8.5) return { interpretation: 'Hipocalcemia (< 8,5 mg/dL)', level: 'alerta' };
    if (v > 10.5) {
      return { interpretation: 'Hipercalcemia (> 10,5 mg/dL)', level: v > 12 ? 'critico' : 'alerta' };
    }
    return { interpretation: 'Normal (8,5–10,5 mg/dL)', level: 'normal' };
  });
}

export function calcPAM(pas: number, pad: number): CalcResult {
  if (!isPositive(pas) || !isPositive(pad)) return INVALID_RESULT;
  const pam = (pas + 2 * pad) / 3;
  return buildResult(pam, 1, 'mmHg', (v) => {
    if (v < 65) return { interpretation: 'Hipotensão / risco de hipoperfusão (< 65 mmHg)', level: 'critico' };
    if (v > 110) return { interpretation: 'Elevada (> 110 mmHg)', level: 'alerta' };
    return { interpretation: 'Adequada para perfusão orgânica (65–110 mmHg)', level: 'normal' };
  });
}
