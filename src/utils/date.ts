export function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

/**
 * Formats a Date into local ISO-like string "YYYY-MM-DDTHH:mm:ss" (no Z shift).
 */
export function toLocalDateTimeString(date: Date = new Date()): string {
  return (
    `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}` +
    `T${pad2(date.getHours())}:${pad2(date.getMinutes())}:${pad2(date.getSeconds())}`
  );
}

export function toDateKey(date: Date | string): string {
  if (typeof date === 'string') {
    return date.slice(0, 10);
  }
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

export function toMonthKey(date: Date | string): string {
  if (typeof date === 'string') {
    return date.slice(0, 7);
  }
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}`;
}

export function getMonthRange(year: number, monthIndex0: number): { start: string; end: string } {
  const start = `${year}-${pad2(monthIndex0 + 1)}-01T00:00:00`;
  const lastDay = new Date(year, monthIndex0 + 1, 0).getDate();
  const end = `${year}-${pad2(monthIndex0 + 1)}-${pad2(lastDay)}T23:59:59`;
  return { start, end };
}

export function getWeekRange(anchor: Date): { start: string; end: string } {
  const d = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate());
  const day = d.getDay(); // 0=Sun..6=Sat
  const diffToMon = day === 0 ? -6 : 1 - day;
  const mon = new Date(d);
  mon.setDate(d.getDate() + diffToMon);
  const sun = new Date(mon);
  sun.setDate(mon.getDate() + 6);
  return {
    start: `${toDateKey(mon)}T00:00:00`,
    end: `${toDateKey(sun)}T23:59:59`,
  };
}

export function getYearRange(year: number): { start: string; end: string } {
  return {
    start: `${year}-01-01T00:00:00`,
    end: `${year}-12-31T23:59:59`,
  };
}

export function formatFriendlyDateLabel(dateKey: string): string {
  const today = toDateKey(new Date());
  const yesterdayDate = new Date();
  yesterdayDate.setDate(yesterdayDate.getDate() - 1);
  const yesterday = toDateKey(yesterdayDate);

  const [y, m, d] = dateKey.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  const weekNames = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
  const weekLabel = weekNames[dt.getDay()] ?? '';

  if (dateKey === today) return `${m}月${d}日 今天 ${weekLabel}`;
  if (dateKey === yesterday) return `${m}月${d}日 昨天 ${weekLabel}`;
  return `${m}月${d}日 ${weekLabel}`;
}

export function formatTimeHHmm(occurredAt: string): string {
  if (occurredAt.length >= 16) {
    return occurredAt.slice(11, 16);
  }
  return '00:00';
}

export interface CalendarCell {
  dateKey: string;
  day: number;
  inCurrentMonth: boolean;
}

/**
 * Generates a 35 or 42 cell Monday-first calendar grid for the given month.
 */
export function buildMonthCalendarCells(year: number, monthIndex0: number): CalendarCell[] {
  const firstDay = new Date(year, monthIndex0, 1);
  const firstWeekdayMon0 = (firstDay.getDay() + 6) % 7; // Mon=0..Sun=6
  const daysInMonth = new Date(year, monthIndex0 + 1, 0).getDate();
  const prevMonthDays = new Date(year, monthIndex0, 0).getDate();

  const cells: CalendarCell[] = [];

  for (let i = firstWeekdayMon0 - 1; i >= 0; i--) {
    const day = prevMonthDays - i;
    const d = new Date(year, monthIndex0 - 1, day);
    cells.push({
      dateKey: toDateKey(d),
      day,
      inCurrentMonth: false,
    });
  }

  for (let day = 1; day <= daysInMonth; day++) {
    const d = new Date(year, monthIndex0, day);
    cells.push({
      dateKey: toDateKey(d),
      day,
      inCurrentMonth: true,
    });
  }

  const totalCells = cells.length <= 35 ? 35 : 42;
  let nextDay = 1;
  while (cells.length < totalCells) {
    const d = new Date(year, monthIndex0 + 1, nextDay);
    cells.push({
      dateKey: toDateKey(d),
      day: nextDay,
      inCurrentMonth: false,
    });
    nextDay++;
  }

  return cells;
}
