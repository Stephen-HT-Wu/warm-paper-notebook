export type DueStatusKind = 'overdue' | 'today' | 'upcoming' | 'none';

export interface DueStatusResult {
  status: DueStatusKind;
  label: string;
  diffDays: number | null;
}

export interface NotebookHeaderDate {
  englishDate: string;
  zhDate: string;
  weekday: string;
}

const DATE_STRING_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const SHORT_ENGLISH_MONTHS = [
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
] as const;

const ZH_WEEKDAYS = [
  '星期日',
  '星期一',
  '星期二',
  '星期三',
  '星期四',
  '星期五',
  '星期六',
] as const;

const MS_PER_DAY = 86_400_000;

function pad2(value: number): string {
  return String(value).padStart(2, '0');
}

export function isValidDateString(value: string): boolean {
  if (!DATE_STRING_REGEX.test(value)) {
    return false;
  }
  const [yearStr, monthStr, dayStr] = value.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);

  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) {
    return false;
  }
  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return false;
  }

  const probe = new Date(Date.UTC(year, month - 1, day));
  return (
    probe.getUTCFullYear() === year &&
    probe.getUTCMonth() === month - 1 &&
    probe.getUTCDate() === day
  );
}

function parseDateParts(dateStr: string): [number, number, number] {
  const [yearStr, monthStr, dayStr] = dateStr.split('-');
  return [Number(yearStr), Number(monthStr), Number(dayStr)];
}

function diffCalendarDays(targetDate: string, baseDate: string): number {
  const [tYear, tMonth, tDay] = parseDateParts(targetDate);
  const [bYear, bMonth, bDay] = parseDateParts(baseDate);
  const targetUtc = Date.UTC(tYear, tMonth - 1, tDay);
  const baseUtc = Date.UTC(bYear, bMonth - 1, bDay);
  return Math.round((targetUtc - baseUtc) / MS_PER_DAY);
}

function formatShortDate(dateStr: string, referenceDate: string): string {
  const [year, month, day] = parseDateParts(dateStr);
  const [refYear] = parseDateParts(referenceDate);
  if (year !== refYear) {
    return `${year}/${month}/${day}`;
  }
  return `${month}/${day}`;
}

/**
 * Returns local calendar date in YYYY-MM-DD format (never UTC via toISOString).
 */
export function getTodayDateString(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = pad2(now.getMonth() + 1);
  const day = pad2(now.getDate());
  return `${year}-${month}-${day}`;
}

/**
 * Returns local calendar date offset by offsetDays in YYYY-MM-DD format.
 */
export function getRelativeDateString(offsetDays: number, now: Date = new Date()): string {
  const target = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offsetDays);
  return getTodayDateString(target);
}

/**
 * Computes human-friendly Traditional Chinese due status and day difference.
 */
export function getDueStatus(
  dueDate: string | null,
  completed: boolean,
  today: string = getTodayDateString(),
): DueStatusResult {
  if (!dueDate || !isValidDateString(dueDate)) {
    return { status: 'none', label: '', diffDays: null };
  }

  const effectiveToday = isValidDateString(today) ? today : getTodayDateString();
  const diffDays = diffCalendarDays(dueDate, effectiveToday);
  const shortDate = formatShortDate(dueDate, effectiveToday);

  if (completed) {
    return {
      status: 'none',
      label: shortDate,
      diffDays,
    };
  }

  if (diffDays < 0) {
    return {
      status: 'overdue',
      label: `已逾期 ${Math.abs(diffDays)} 天`,
      diffDays,
    };
  }

  if (diffDays === 0) {
    return {
      status: 'today',
      label: '今天到期',
      diffDays: 0,
    };
  }

  if (diffDays === 1) {
    return {
      status: 'upcoming',
      label: '明天到期',
      diffDays: 1,
    };
  }

  if (diffDays <= 7) {
    return {
      status: 'upcoming',
      label: `${diffDays} 天後`,
      diffDays,
    };
  }

  return {
    status: 'upcoming',
    label: shortDate,
    diffDays,
  };
}

/**
 * Formats date strings for the warm notebook header.
 */
export function formatNotebookHeaderDate(now: Date = new Date()): NotebookHeaderDate {
  const year = now.getFullYear();
  const monthIndex = now.getMonth();
  const month = monthIndex + 1;
  const day = now.getDate();

  return {
    englishDate: `${SHORT_ENGLISH_MONTHS[monthIndex]} ${day}, ${year}`,
    zhDate: `${year} 年 ${month} 月 ${day} 日`,
    weekday: ZH_WEEKDAYS[now.getDay()],
  };
}
