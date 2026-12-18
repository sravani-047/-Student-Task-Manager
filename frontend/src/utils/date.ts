const MONTHS_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];

const MONTHS_LONG = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const WEEKDAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WEEKDAYS_LONG = [
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
];

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function getTodayIso(): string {
  const now = new Date();
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
}

function parseIsoUtcNoon(iso: string): Date {
  return new Date(`${iso}T12:00:00.000Z`);
}

export function addDaysIso(iso: string, delta: number): string {
  const d = parseIsoUtcNoon(iso);
  d.setUTCDate(d.getUTCDate() + delta);
  return `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
}

export function diffDaysIso(fromIso: string, toIso: string): number {
  const a = parseIsoUtcNoon(fromIso).getTime();
  const b = parseIsoUtcNoon(toIso).getTime();
  return Math.round((b - a) / 86_400_000);
}

export function formatShortDate(iso: string): string {
  if (!iso || iso.length < 10) return '';
  const d = parseIsoUtcNoon(iso.slice(0, 10));
  if (Number.isNaN(d.getTime())) return iso;
  return `${MONTHS_SHORT[d.getUTCMonth()]} ${d.getUTCDate()}`;
}

export function formatMediumDate(iso: string): string {
  if (!iso || iso.length < 10) return '';
  const d = parseIsoUtcNoon(iso.slice(0, 10));
  if (Number.isNaN(d.getTime())) return iso;
  return `${MONTHS_SHORT[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`;
}

export function formatLongDate(iso: string): string {
  if (!iso || iso.length < 10) return '';
  const d = parseIsoUtcNoon(iso.slice(0, 10));
  if (Number.isNaN(d.getTime())) return iso;
  return `${WEEKDAYS_LONG[d.getUTCDay()]}, ${MONTHS_LONG[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`;
}

export function formatWeekdayShort(iso: string): string {
  const d = parseIsoUtcNoon(iso.slice(0, 10));
  return WEEKDAYS_SHORT[d.getUTCDay()];
}

export function getDayOfMonth(iso: string): number {
  return Number(iso.slice(8, 10));
}

export function formatMonthYear(year: number, monthIndex: number): string {
  return `${MONTHS_LONG[monthIndex]} ${year}`;
}

export function formatRelativeDue(
  dueIso: string,
  todayIso: string,
  isCompleted: boolean
): { label: string; tone: 'overdue' | 'today' | 'soon' | 'normal' | 'done' } {
  if (isCompleted) {
    return { label: formatShortDate(dueIso), tone: 'done' };
  }
  const delta = diffDaysIso(todayIso, dueIso);
  if (delta < -1) {
    return { label: `Overdue ${Math.abs(delta)}d`, tone: 'overdue' };
  }
  if (delta === -1) {
    return { label: 'Overdue 1d', tone: 'overdue' };
  }
  if (delta === 0) {
    return { label: 'Due today', tone: 'today' };
  }
  if (delta === 1) {
    return { label: 'Tomorrow', tone: 'soon' };
  }
  if (delta <= 3) {
    return { label: `In ${delta} days`, tone: 'soon' };
  }
  return { label: formatShortDate(dueIso), tone: 'normal' };
}

export function formatDuration(minutes: number): string {
  if (minutes <= 0) return '0 min';
  if (minutes < 60) return `${minutes} min`;
  const hrs = Math.floor(minutes / 60);
  const rem = minutes % 60;
  return rem === 0 ? `${hrs}h` : `${hrs}h ${rem}m`;
}

export function formatTime12h(hhmm: string): string {
  if (!hhmm || !hhmm.includes(':')) return hhmm;
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const suffix = h >= 12 ? 'PM' : 'AM';
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${mStr} ${suffix}`;
}

export function timeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export interface CalendarCell {
  iso: string;
  day: number;
  inCurrentMonth: boolean;
  isToday: boolean;
}

export function buildCalendarGrid(
  year: number,
  monthIndex: number,
  todayIso: string
): CalendarCell[] {
  const firstOfMonth = new Date(Date.UTC(year, monthIndex, 1, 12, 0, 0));
  const startWeekday = firstOfMonth.getUTCDay(); // 0 = Sun
  const daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0, 12, 0, 0)).getUTCDate();
  const totalCells = Math.ceil((startWeekday + daysInMonth) / 7) * 7;

  const cells: CalendarCell[] = [];
  for (let i = 0; i < totalCells; i += 1) {
    const d = new Date(Date.UTC(year, monthIndex, 1 - startWeekday + i, 12, 0, 0));
    const iso = `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
    cells.push({
      iso,
      day: d.getUTCDate(),
      inCurrentMonth: d.getUTCMonth() === monthIndex,
      isToday: iso === todayIso,
    });
  }
  return cells;
}

export function getWeekDates(anchorIso: string): string[] {
  const d = parseIsoUtcNoon(anchorIso);
  const weekday = d.getUTCDay(); // 0 = Sun
  const mondayOffset = weekday === 0 ? -6 : 1 - weekday;
  const monday = addDaysIso(anchorIso, mondayOffset);
  return Array.from({ length: 7 }, (_, i) => addDaysIso(monday, i));
}

export const CALENDAR_WEEKDAYS = WEEKDAYS_SHORT;
