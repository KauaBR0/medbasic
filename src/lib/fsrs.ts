import type { Flashcard, FsrsRating } from '../types';

/** Local calendar date (YYYY-MM-DD), never UTC-shifted. */
export function formatLocalISO(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/** Local timestamp (YYYY-MM-DDTHH:mm:ss) for logs that must match the user's day. */
export function formatLocalDateTime(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${formatLocalISO(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

/** Local calendar date (UTC can be the next day after 21h in Brazil, UTC-3). */
export function todayISO(): string {
  return formatLocalISO(new Date());
}

export function addDaysISO(baseISO: string, days: number): string {
  const parts = baseISO.slice(0, 10).split('-').map(Number);
  const d =
    parts.length === 3 && parts.every(Number.isFinite) && parts[1] >= 1 && parts[1] <= 12
      ? new Date(parts[0], parts[1] - 1, parts[2])
      : new Date();
  const safeDays = Number.isFinite(days) ? Math.max(0, Math.round(days)) : 0;
  d.setDate(d.getDate() + safeDays);
  return formatLocalISO(d);
}

export function isDueToday(card: Flashcard): boolean {
  return card.dueDate <= todayISO();
}

/**
 * FSRS-lite scheduler inspired by open-spaced-repetition.
 * Computes next stability, difficulty, and interval in days.
 */
export function scheduleCard(card: Flashcard, rating: FsrsRating): Flashcard {
  const today = todayISO();
  let { stability, difficulty, reps, lapses } = card;

  // Update difficulty (1..10)
  const diffDelta = rating === 1 ? 1.2 : rating === 2 ? 0.5 : rating === 3 ? -0.15 : -0.6;
  const baseDifficulty = Number.isFinite(difficulty) ? difficulty : 5;
  difficulty = Math.min(10, Math.max(1, Number((baseDifficulty + diffDelta).toFixed(2))));

  if (rating === 1) {
    // Lapse / Errei
    lapses += 1;
    reps = 0;
    const safeStability = Number.isFinite(stability) && stability > 0 ? stability : 1;
    stability = Math.max(0.5, Number((safeStability * 0.4).toFixed(2)));
    return {
      ...card,
      stability,
      difficulty,
      reps,
      lapses,
      dueDate: today, // review again same day
      lastReviewed: today,
    };
  }

  reps += 1;
  if (reps === 1) {
    stability = rating === 2 ? 1 : rating === 3 ? 2 : 4;
  } else {
    const mult =
      rating === 2
        ? 1.2
        : rating === 3
        ? Math.max(1.5, 2.5 - (difficulty - 1) * 0.1)
        : Math.max(2.0, 3.2 - (difficulty - 1) * 0.1);
    stability = Number(Math.min(365, Math.max(1, stability * mult)).toFixed(2));
  }

  const intervalDays = Math.max(1, Math.round(Number.isFinite(stability) ? stability : 1));

  return {
    ...card,
    stability,
    difficulty,
    reps,
    lapses,
    dueDate: addDaysISO(today, intervalDays),
    lastReviewed: today,
  };
}

export function previewIntervalLabel(card: Flashcard, rating: FsrsRating): string {
  if (rating === 1) return 'Hoje';
  const next = scheduleCard(card, rating);
  const days = Math.max(
    1,
    Math.round(
      (new Date(next.dueDate + 'T00:00:00').getTime() -
        new Date(todayISO() + 'T00:00:00').getTime()) /
        86400000
    )
  );
  return days === 1 ? '1 dia' : `${days} dias`;
}
