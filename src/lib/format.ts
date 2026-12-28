/** Format an ISO date (YYYY-MM-DD or datetime prefix) to pt-BR without UTC shifts. */
export function formatDateBR(iso: string, options?: { short?: boolean }): string {
  const datePart = (iso || '').slice(0, 10);
  const parts = datePart.split('-');
  if (parts.length !== 3 || parts.some((part) => !/^\d+$/.test(part))) return iso;
  const [year, month, day] = parts;
  return options?.short ? `${day}/${month}` : `${day}/${month}/${year}`;
}

/** Parse a YYYY-MM-DD local date; returns null when invalid. */
export function parseISODate(iso: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso || '');
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
    return null;
  }
  return date;
}

/** Whole days from today's local calendar date until `isoDate` (negative if past). */
export function daysUntilISO(isoDate: string, today: string): number | null {
  const target = parseISODate(isoDate);
  const base = parseISODate(today);
  if (!target || !base) return null;
  return Math.round((target.getTime() - base.getTime()) / 86400000);
}
