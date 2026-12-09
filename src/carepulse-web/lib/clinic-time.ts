export const DEFAULT_CLINIC_TIME_ZONE = "America/New_York";

export function formatInClinic(
  iso: string,
  timeZone = DEFAULT_CLINIC_TIME_ZONE,
) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;

  return new Intl.DateTimeFormat("en-US", {
    timeZone,
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
  }).format(date);
}

export function clinicLocalInputToUtc(value: string, timeZone: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(value);
  if (!match) return new Date(value).toISOString();

  const [, year, month, day, hour, minute] = match.map(Number);
  let utc = Date.UTC(year, month - 1, day, hour, minute);
  for (let i = 0; i < 2; i += 1) {
    utc = Date.UTC(year, month - 1, day, hour, minute) - zoneOffsetMinutes(new Date(utc), timeZone) * 60_000;
  }
  return new Date(utc).toISOString();
}

export function utcToClinicLocalInput(iso: string, timeZone: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const parts = clinicParts(date, timeZone);
  const pad = (n: number) => n.toString().padStart(2, "0");
  return `${parts.year}-${pad(parts.month)}-${pad(parts.day)}T${pad(parts.hour)}:${pad(parts.minute)}`;
}

export function clinicRange(timeZone: string, span: "today" | "week") {
  const now = new Date();
  const today = clinicParts(now, timeZone);
  const start = span === "today"
    ? utcFromClinicWall(today.year, today.month, today.day, 0, 0, timeZone)
    : utcFromClinicWall(today.year, today.month, today.day - clinicWeekdayIndex(now, timeZone), 0, 0, timeZone);
  const end = span === "today"
    ? utcFromClinicWall(today.year, today.month, today.day + 1, 0, 0, timeZone)
    : utcFromClinicWall(today.year, today.month, today.day - clinicWeekdayIndex(now, timeZone) + 7, 0, 0, timeZone);
  return { from: start.toISOString(), to: end.toISOString() };
}

function clinicWeekdayIndex(date: Date, timeZone: string) {
  const name = new Intl.DateTimeFormat("en-US", { timeZone, weekday: "short" }).format(date);
  const index = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].indexOf(name);
  return index < 0 ? 0 : index;
}

function utcFromClinicWall(
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  timeZone: string,
) {
  const wall = new Date(Date.UTC(year, month - 1, day, hour, minute));
  const pad = (n: number) => n.toString().padStart(2, "0");
  const value = `${wall.getUTCFullYear()}-${pad(wall.getUTCMonth() + 1)}-${pad(wall.getUTCDate())}T${pad(wall.getUTCHours())}:${pad(wall.getUTCMinutes())}`;
  return new Date(clinicLocalInputToUtc(value, timeZone));
}

function clinicParts(date: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(date);
  const pick = (type: string) => Number(parts.find((part) => part.type === type)?.value);
  return {
    year: pick("year"),
    month: pick("month"),
    day: pick("day"),
    hour: pick("hour"),
    minute: pick("minute"),
  };
}

function zoneOffsetMinutes(date: Date, timeZone: string) {
  const parts = clinicParts(date, timeZone);
  const asUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute);
  return Math.round((asUtc - date.getTime()) / 60_000);
}
