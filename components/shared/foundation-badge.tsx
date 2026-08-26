/**
 * Shared presentational components live here.
 * Feature UI will be added in later phases.
 */

export function FoundationBadge({ label }: { label: string }) {
  return (
    <span className="inline-flex rounded-full bg-brand-muted px-3 py-1 text-xs font-medium text-brand">
      {label}
    </span>
  );
}
