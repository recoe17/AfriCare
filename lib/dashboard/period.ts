import { isoDate, utcDate } from "@/lib/surveillance/rules";

export const DASHBOARD_TIMEZONE = "UTC";
export const MAX_REPORT_DAYS = 366;

/** Opening Overview range for the synthetic demonstration. Not used by Ask AfriCare or data quality. */
export const OVERVIEW_DEMONSTRATION_PERIOD = { from: "2026-04-01", to: "2026-09-30" } as const;

export function defaultDashboardPeriod(now = new Date()) {
  const to = utcDate(now);
  const from = new Date(to);
  from.setUTCDate(from.getUTCDate() - 29);
  return { from: isoDate(from), to: isoDate(to) };
}

export function overviewDashboardPeriod() {
  return { from: OVERVIEW_DEMONSTRATION_PERIOD.from, to: OVERVIEW_DEMONSTRATION_PERIOD.to };
}

/** True when an alert's stored detection time falls inside the inclusive reporting days. */
export function detectedDuringPeriod(detectedAt: Date, from: string, to: string) {
  const fromDate = parseUtcDay(from);
  const toDate = parseUtcDay(to);
  if (!fromDate || !toDate || fromDate > toDate) return false;
  const bounds = periodBounds(fromDate, toDate);
  return detectedAt >= bounds.start && detectedAt <= bounds.end;
}

export function parseUtcDay(value: string) {
  const parsed = utcDate(new Date(`${value}T00:00:00.000Z`));
  if (Number.isNaN(parsed.getTime()) || isoDate(parsed) !== value) return null;
  return parsed;
}

export function inclusiveDayCount(from: Date, to: Date) {
  return Math.round((to.getTime() - from.getTime()) / 86_400_000) + 1;
}

export function periodBounds(fromDay: Date, toDay: Date) {
  const end = new Date(toDay);
  end.setUTCHours(23, 59, 59, 999);
  return { start: fromDay, end };
}

export function monthKey(value: Date) {
  return isoDate(utcDate(value)).slice(0, 7);
}
