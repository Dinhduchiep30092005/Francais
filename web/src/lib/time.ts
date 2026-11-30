export const pad2 = (n: number) => String(n).padStart(2, '0');

export function formatClock(seconds: number): string {
  const total = Math.max(0, Math.round(seconds));
  return `${pad2(Math.floor(total / 60))}:${pad2(total % 60)}`;
}

/** Local calendar date as YYYY-MM-DD. */
export function isoDate(date = new Date()): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

const dayNumber = (iso: string) => {
  const [year, month, day] = iso.slice(0, 10).split('-').map(Number);
  return Date.UTC(year, month - 1, day) / 86_400_000;
};

export const daysBetween = (from: string, to: string) => dayNumber(to) - dayNumber(from);

export function addDays(iso: string, days: number): string {
  const [year, month, day] = iso.split('-').map(Number);
  return isoDate(new Date(year, month - 1, day + days));
}

const DATE_LOCALE: Record<string, string> = { vi: 'vi-VN', en: 'en-GB', fr: 'fr-FR' };

export function formatDate(value: string, lang: string): string {
  const date = value.length === 10 ? new Date(`${value}T00:00:00`) : new Date(value);
  return new Intl.DateTimeFormat(DATE_LOCALE[lang] ?? 'vi-VN', { dateStyle: 'medium' }).format(date);
}
