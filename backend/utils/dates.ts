export const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
export const TIME_24H_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;
export const OBJECT_ID_RE = /^[a-fA-F0-9]{24}$/;

export function isValidObjectId(value: unknown): value is string {
  return typeof value === 'string' && OBJECT_ID_RE.test(value);
}

export function getQueryString(value: unknown): string | undefined {
  if (typeof value !== 'string') {
    return undefined;
  }
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

export function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function toIsoDateUtc(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function resolveTodayIso(raw?: unknown): string {
  const candidate = getQueryString(raw);
  if (candidate && ISO_DATE_RE.test(candidate)) {
    const parsed = new Date(`${candidate}T12:00:00.000Z`);
    if (!Number.isNaN(parsed.getTime()) && toIsoDateUtc(parsed) === candidate) {
      return candidate;
    }
  }
  return toIsoDateUtc(new Date());
}

/**
 * Parse a YYYY-MM-DD or ISO timestamp string into a UTC-noon Date so the
 * calendar day never shifts across local client timezones.
 */
export function parseDueDate(value: string): Date | null {
  const trimmed = value.trim();
  if (ISO_DATE_RE.test(trimmed)) {
    const parsed = new Date(`${trimmed}T12:00:00.000Z`);
    if (!Number.isNaN(parsed.getTime()) && toIsoDateUtc(parsed) === trimmed) {
      return parsed;
    }
    return null;
  }
  const parsed = new Date(trimmed);
  if (Number.isNaN(parsed.getTime())) {
    return null;
  }
  const day = toIsoDateUtc(parsed);
  return new Date(`${day}T12:00:00.000Z`);
}

export function addDaysIso(isoDate: string, deltaDays: number): string {
  const base = new Date(`${isoDate}T12:00:00.000Z`);
  base.setUTCDate(base.getUTCDate() + deltaDays);
  return toIsoDateUtc(base);
}

export function diffDaysIso(fromIso: string, toIso: string): number {
  const a = new Date(`${fromIso}T12:00:00.000Z`).getTime();
  const b = new Date(`${toIso}T12:00:00.000Z`).getTime();
  return Math.round((b - a) / 86_400_000);
}

export function startOfDayUtc(isoDate: string): Date {
  return new Date(`${isoDate}T00:00:00.000Z`);
}

export function endOfDayUtc(isoDate: string): Date {
  return new Date(`${isoDate}T23:59:59.999Z`);
}

export function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}
