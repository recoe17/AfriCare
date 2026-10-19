import { monthKey } from "@/lib/dashboard/period";

/** Groups stored timestamps into calendar months. The counts are row counts, not rates. */
export function bucketByMonth(dates: Date[]) {
  const buckets = new Map<string, number>();
  for (const date of dates) {
    const month = monthKey(date);
    buckets.set(month, (buckets.get(month) ?? 0) + 1);
  }
  return [...buckets.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([month, count]) => ({ month, count }));
}
