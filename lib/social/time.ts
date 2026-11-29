export const SOCIAL_TIME_ZONE = "America/New_York";

function parts(date: Date, timeZone: string) {
  const formatted = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(date);
  const pick = (type: string) => Number(formatted.find((part) => part.type === type)?.value ?? "0");
  const hour = pick("hour");
  return {
    year: pick("year"),
    month: pick("month"),
    day: pick("day"),
    hour: hour === 24 ? 0 : hour,
    minute: pick("minute"),
    second: pick("second"),
  };
}

function offsetMs(date: Date, timeZone: string) {
  const value = parts(date, timeZone);
  const asUtc = Date.UTC(value.year, value.month - 1, value.day, value.hour, value.minute, value.second);
  return asUtc - date.getTime();
}

/** `2026-11-30T10:00` in Eastern Time becomes a UTC Date. */
export function easternLocalToUtc(local: string, timeZone = SOCIAL_TIME_ZONE) {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(local.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const hour = Number(match[4]);
  const minute = Number(match[5]);
  if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59) return null;
  const guess = new Date(Date.UTC(year, month - 1, day, hour, minute));
  const first = new Date(guess.getTime() - offsetMs(guess, timeZone));
  return new Date(guess.getTime() - offsetMs(first, timeZone));
}

export function utcToEasternLocal(iso: string, timeZone = SOCIAL_TIME_ZONE) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const value = parts(date, timeZone);
  const pad = (item: number) => String(item).padStart(2, "0");
  return `${value.year}-${pad(value.month)}-${pad(value.day)}T${pad(value.hour)}:${pad(value.minute)}`;
}

export function easternDayKey(iso: string, timeZone = SOCIAL_TIME_ZONE) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const value = parts(date, timeZone);
  const pad = (item: number) => String(item).padStart(2, "0");
  return `${value.year}-${pad(value.month)}-${pad(value.day)}`;
}

export function easternMonthKey(date: Date, timeZone = SOCIAL_TIME_ZONE) {
  const value = parts(date, timeZone);
  return `${value.year}-${String(value.month).padStart(2, "0")}`;
}

export type CalendarCell = { key: string; day: number; outside: boolean };

export function monthGrid(monthKey: string, timeZone = SOCIAL_TIME_ZONE): CalendarCell[] {
  const match = /^(\d{4})-(\d{2})$/.exec(monthKey);
  if (!match) return [];
  const year = Number(match[1]);
  const month = Number(match[2]);
  const first = new Date(Date.UTC(year, month - 1, 1, 17));
  const weekday = new Intl.DateTimeFormat("en-US", { timeZone, weekday: "short" }).format(first);
  const week = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const offset = week.indexOf(weekday);
  const days = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const cells: CalendarCell[] = [];
  for (let index = 0; index < offset; index += 1) cells.push({ key: `pad-${index}`, day: 0, outside: true });
  for (let day = 1; day <= days; day += 1) {
    cells.push({ key: `${monthKey}-${String(day).padStart(2, "0")}`, day, outside: false });
  }
  while (cells.length % 7 !== 0) cells.push({ key: `tail-${cells.length}`, day: 0, outside: true });
  return cells;
}
