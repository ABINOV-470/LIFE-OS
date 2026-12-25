export function toISODate(date: Date, timeZone?: string): string {
  if (timeZone) {
    try {
      const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).formatToParts(date);
      const y = parts.find((p) => p.type === 'year')?.value;
      const m = parts.find((p) => p.type === 'month')?.value;
      const d = parts.find((p) => p.type === 'day')?.value;
      if (y && m && d) return `${y}-${m}-${d}`;
    } catch {
      // Fallback to local Date if invalid IANA timezone
    }
  }
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function todayISO(timeZone?: string, now: Date = new Date()): string {
  return toISODate(now, timeZone);
}

export function offsetISO(
  daysOffset: number,
  baseDate: Date = new Date(),
  timeZone?: string
): string {
  if (timeZone) {
    const baseIso = toISODate(baseDate, timeZone);
    const [y, m, d] = baseIso.split('-').map(Number);
    const utc = new Date(Date.UTC(y, m - 1, d + daysOffset));
    const yy = utc.getUTCFullYear();
    const mm = String(utc.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(utc.getUTCDate()).padStart(2, '0');
    return `${yy}-${mm}-${dd}`;
  }
  const copy = new Date(baseDate);
  copy.setDate(copy.getDate() + daysOffset);
  return toISODate(copy);
}

export function getTimeGreeting(date: Date = new Date()): string {
  const hour = date.getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export function formatReadableDate(date: Date | string): string {
  const d = typeof date === 'string' ? new Date(`${date}T00:00:00`) : date;
  return d.toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatShortDate(isoDate: string): string {
  if (!isoDate) return '';
  const d = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

export function getDayLabel(isoDate: string): string {
  const d = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString('en-US', { weekday: 'short' });
}

export function getLastNDaysISO(
  n: number,
  baseDate: Date = new Date(),
  timeZone?: string
): string[] {
  const count = Math.max(0, Math.floor(n));
  const days: string[] = [];
  for (let i = count - 1; i >= 0; i--) {
    days.push(offsetISO(-i, baseDate, timeZone));
  }
  return days;
}

export function getCurrentMonthPrefix(baseDate: Date = new Date(), timeZone?: string): string {
  return todayISO(timeZone, baseDate).slice(0, 7); // YYYY-MM
}

export function getPreviousMonthPrefix(baseDate: Date = new Date(), timeZone?: string): string {
  const curr = getCurrentMonthPrefix(baseDate, timeZone);
  const [y, m] = curr.split('-').map(Number);
  const prev = new Date(Date.UTC(y, m - 2, 1));
  return `${prev.getUTCFullYear()}-${String(prev.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function getMonthDays(year: number, monthIndex: number): string[] {
  const days: string[] = [];
  const totalDays = new Date(year, monthIndex + 1, 0).getDate();
  for (let day = 1; day <= totalDays; day++) {
    days.push(toISODate(new Date(year, monthIndex, day)));
  }
  return days;
}

export function isOverdue(
  dueDate: string,
  status: string,
  today: string = todayISO()
): boolean {
  if (!dueDate || status === 'Completed' || status === 'Cancelled') return false;
  return dueDate < today;
}

export function formatTimeHHMM(date: Date): string {
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
}

export function generateId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}
