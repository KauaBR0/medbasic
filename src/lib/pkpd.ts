export interface PkParams {
  doseMg: number;
  intervalHours: number;
  halfLifeHours: number;
  vdLiters: number;
  bioavailability: number; // 0.1..1.0 (1.0 = IV bolus)
  kaPerHour: number; // absorption rate constant (used when F < 1 or oral)
  numDoses: number;
  route: 'IV' | 'Oral';
}

export interface PkPoint {
  hour: number;
  concMgL: number;
}

export interface PkSummary {
  points: PkPoint[];
  cmax: number;
  ctrough: number;
  steadyStateTimeH: number;
  ke: number;
}

export function simulatePk(params: PkParams): PkSummary {
  const {
    doseMg,
    intervalHours,
    halfLifeHours,
    vdLiters,
    bioavailability,
    kaPerHour,
    numDoses,
    route,
  } = params;

  // Guard against invalid or zero parameters to avoid division by zero / NaN
  const clamp = (value: number, min: number, max: number, fallback: number) =>
    Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;

  const safeDose = clamp(doseMg, 0, 100000, 0);
  const safeInterval = clamp(intervalHours, 0.25, 240, 1);
  const safeHalfLife = clamp(halfLifeHours, 0.2, 240, 1);
  const safeVd = clamp(vdLiters, 0.1, 10000, 1);
  const safeF = clamp(bioavailability, 0.01, 1, 1);
  const safeKa = clamp(kaPerHour, 0.01, 100, 1);
  const safeNumDoses = Math.round(clamp(numDoses, 1, 24, 1));

  const ke = Math.LN2 / safeHalfLife;
  const totalHours = Math.max(24, safeNumDoses * safeInterval + safeInterval);
  const step = 0.25; // 15 min resolution
  const points: PkPoint[] = [];

  /** Sum contributions from doses administered strictly before `t`. */
  const concentrationAt = (t: number, beforeTime?: number): number => {
    let totalConc = 0;
    for (let d = 0; d < safeNumDoses; d++) {
      const tDose = d * safeInterval;
      if (beforeTime !== undefined ? tDose >= beforeTime : tDose > t) continue;
      const dt = t - tDose;

      if (route === 'IV') {
        totalConc += (safeDose / safeVd) * Math.exp(-ke * dt);
      } else {
        const ka = Math.abs(safeKa - ke) < 0.01 ? ke + 0.05 : safeKa;
        const factor = (safeF * safeDose * ka) / (safeVd * (ka - ke));
        const conc = factor * (Math.exp(-ke * dt) - Math.exp(-ka * dt));
        totalConc += Math.max(0, Number.isFinite(conc) ? conc : 0);
      }
    }
    return Number.isFinite(totalConc) ? totalConc : 0;
  };

  let cmax = 0;

  for (let t = 0; t <= totalHours; t += step) {
    const rounded = Number(concentrationAt(t).toFixed(3));
    if (rounded > cmax) cmax = rounded;

    points.push({
      hour: Number(t.toFixed(2)),
      concMgL: rounded,
    });
  }

  // Pre-dose trough: concentration immediately before the last dose is given.
  const lastDoseTime = (safeNumDoses - 1) * safeInterval;
  const lastTrough = Number(concentrationAt(lastDoseTime, lastDoseTime).toFixed(2));

  return {
    points,
    cmax: Number(cmax.toFixed(2)),
    ctrough: lastTrough,
    steadyStateTimeH: Number((safeHalfLife * 4.5).toFixed(1)),
    ke: Number(ke.toFixed(3)),
  };
}
