import type { ReactNode } from "react";

const palette = {
  ink: "#08382b",
  green: "#0f6b4c",
  mint: "#5aa88a",
  sand: "#b08948",
  track: "#e7f3ed",
  miss: "#c4a36a",
};

function ChartFrame({
  title,
  caption,
  legend,
  children,
}: {
  title: string;
  caption?: string | undefined;
  legend?: string | undefined;
  children: ReactNode;
}) {
  return (
    <figure className="rounded-2xl border border-border bg-white p-4">
      <figcaption className="mb-3">
        <p className="font-medium text-foreground">{title}</p>
        {caption ? <p className="mt-1 text-sm leading-relaxed text-foreground/70">{caption}</p> : null}
        {legend ? <p className="mt-1 text-xs text-foreground/60">{legend}</p> : null}
      </figcaption>
      {children}
    </figure>
  );
}

function RankedRow({ row, max }: { row: { label: string; value: number; note?: string }; max: number }) {
  const tip = row.note ? `${row.label}: ${row.value}. ${row.note}` : `${row.label}: ${row.value}`;
  return (
    <li>
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="min-w-0 break-words">{row.label}</span>
        <span className="font-medium tabular-nums">{row.value}</span>
      </div>
      <div
        className="mt-1 h-3 rounded-full"
        style={{ background: palette.track }}
        role="img"
        aria-label={tip}
        title={tip}
      >
        <div className="h-3 rounded-full" style={{ width: `${(row.value / max) * 100}%`, background: palette.green }} />
      </div>
    </li>
  );
}

export function RankedBars({
  title,
  caption,
  rows,
  empty = "No recorded rows in this period.",
  initialCount,
}: {
  title: string;
  caption?: string;
  rows: Array<{ label: string; value: number; note?: string }>;
  empty?: string;
  initialCount?: number;
}) {
  const max = Math.max(1, ...rows.map((row) => row.value));
  const limit = initialCount && initialCount > 0 ? initialCount : rows.length;
  const leading = rows.slice(0, limit);
  const rest = rows.slice(limit);
  return (
    <ChartFrame title={title} caption={caption} legend="Legend: bar length is the stored count. The longest bar is the largest count in this list.">
      {rows.length === 0 ? (
        <p className="text-sm text-foreground/70">{empty}</p>
      ) : (
        <>
          <ul className="grid gap-3">
            {leading.map((row) => (
              <RankedRow key={row.label} row={row} max={max} />
            ))}
          </ul>
          {rest.length > 0 ? (
            <details className="mt-3">
              <summary className="cursor-pointer text-sm font-medium text-brand">Show {rest.length} more</summary>
              <ul className="mt-3 grid gap-3">
                {rest.map((row) => (
                  <RankedRow key={row.label} row={row} max={max} />
                ))}
              </ul>
            </details>
          ) : null}
        </>
      )}
    </ChartFrame>
  );
}

type MonthSeries = { name: string; color: string; points: Array<{ month: string; value: number }> };

export function monthCountLabel(month: string, seriesName: string, value: number) {
  const parsed = new Date(`${month}-01T00:00:00.000Z`);
  const monthName = Number.isNaN(parsed.getTime())
    ? month
    : parsed.toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
  return `${monthName} · ${seriesName} · ${value}`;
}

export function MonthlyActivity({
  title,
  series,
}: {
  title: string;
  series: MonthSeries[];
}) {
  const months = [...new Set(series.flatMap((item) => item.points.map((point) => point.month)))].sort();
  const lookup = (item: MonthSeries, month: string) => item.points.find((point) => point.month === month)?.value ?? 0;

  if (months.length === 0) {
    return (
      <ChartFrame title={title} caption="No stored rows in these dates.">
        <p className="text-sm text-foreground/70">No trend points in this period.</p>
      </ChartFrame>
    );
  }

  if (months.length === 1) {
    const month = months[0] ?? "";
    const rows = series.map((item) => ({ label: item.name, value: lookup(item, month), color: item.color }));
    const max = Math.max(1, ...rows.map((row) => row.value));
    return (
      <ChartFrame
        title={title}
        caption={`Only ${month} has stored rows in these dates. A trend needs at least two months, so no extra months were added.`}
        legend="Legend: each bar is that series’ stored count for the only month in range."
      >
        <ul className="grid gap-3 sm:grid-cols-2">
          {rows.map((row) => (
            <li key={row.label} className="rounded-xl border border-border px-3 py-2">
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="flex items-center gap-2">
                  <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: row.color }} />
                  {row.label}
                </span>
                <span className="font-medium tabular-nums">{row.value}</span>
              </div>
              <div className="mt-2 h-2 rounded-full" style={{ background: palette.track }} title={monthCountLabel(month, row.label, row.value)} aria-label={monthCountLabel(month, row.label, row.value)}>
                <div className="h-2 rounded-full" style={{ width: `${(row.value / max) * 100}%`, background: row.color }} />
              </div>
            </li>
          ))}
        </ul>
      </ChartFrame>
    );
  }

  const max = Math.max(1, ...months.flatMap((month) => series.map((item) => lookup(item, month))));
  const width = 640;
  const height = 220;
  const pad = { top: 16, right: 12, bottom: 32, left: 28 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;
  const groupW = innerW / months.length;
  const barW = Math.min(18, Math.max(6, (groupW - 16) / series.length));

  return (
    <ChartFrame title={title} caption="Each point is a stored monthly count. Months with no row for a series are drawn as zero." legend={series.map((item) => item.name).join(" · ")}>
      <div className="mb-2 flex flex-wrap gap-3 text-xs">
        {series.map((item) => (
          <span key={item.name} className="inline-flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: item.color }} />
            {item.name}
          </span>
        ))}
      </div>
      <svg viewBox={`0 0 ${width} ${height}`} className="block h-52 w-full" role="img" aria-label={title}>
        {[0, 0.5, 1].map((step) => {
          const y = pad.top + innerH * (1 - step);
          return (
            <g key={step}>
              <line x1={pad.left} x2={width - pad.right} y1={y} y2={y} stroke="#d7e6de" />
              <text x={2} y={y + 4} fontSize="11" fill="#5c7268">{Math.round(max * step)}</text>
            </g>
          );
        })}
        {months.map((month, monthIndex) => {
          const origin = pad.left + monthIndex * groupW + (groupW - series.length * barW) / 2;
          return (
            <g key={month}>
              {series.map((item, seriesIndex) => {
                const value = lookup(item, month);
                const h = (value / max) * innerH;
                const x = origin + seriesIndex * barW;
                const y = pad.top + innerH - h;
                const tip = monthCountLabel(month, item.name, value);
                const barWidth = Math.max(barW - 2, 4);
                return (
                  <g key={item.name}>
                    <rect x={x} y={pad.top} width={barWidth} height={innerH} fill="transparent" pointerEvents="all">
                      <title>{tip}</title>
                    </rect>
                    <rect x={x} y={y} width={barWidth} height={Math.max(h, value > 0 ? 3 : 0)} rx="2" fill={item.color} pointerEvents="none">
                      <title>{tip}</title>
                    </rect>
                  </g>
                );
              })}
              <text x={pad.left + monthIndex * groupW + groupW / 2} y={height - 8} textAnchor="middle" fontSize="11" fill="#10241c">{month}</text>
            </g>
          );
        })}
      </svg>
    </ChartFrame>
  );
}

export function CompletenessSummary({
  items,
}: {
  items: Array<{ id: string; title: string; recorded: number; incomplete: number }>;
}) {
  const rows = items.filter((item) => item.recorded > 0 && item.id !== "duplicate-identifiers");
  return (
    <ChartFrame
      title="Record completeness"
      caption="Green is a stored row that has the detail. Sand is a stored row that is missing it. A category with no stored rows is left out."
      legend="Legend: checked rows and incomplete rows use the same stored total."
    >
      {rows.length === 0 ? (
        <p className="text-sm text-foreground/70">No stored clinical rows in these dates. Completeness was not assessed.</p>
      ) : (
        <ul className="grid gap-3">
          {rows.map((item) => {
            const complete = Math.max(0, item.recorded - item.incomplete);
            return (
              <li key={item.id}>
                <div className="flex justify-between gap-3 text-sm">
                  <span>{item.title}</span>
                  <span className="tabular-nums text-foreground/70">{item.incomplete} incomplete of {item.recorded}</span>
                </div>
                <div className="mt-1 flex h-2 overflow-hidden rounded-full" style={{ background: palette.track }} title={`${complete} checked, ${item.incomplete} incomplete, ${item.recorded} stored`}>
                  <div style={{ width: `${(complete / item.recorded) * 100}%`, background: palette.green }} />
                  <div style={{ width: `${(item.incomplete / item.recorded) * 100}%`, background: palette.miss }} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </ChartFrame>
  );
}

export function StatusSplit({
  title,
  caption,
  rows,
}: {
  title: string;
  caption?: string;
  rows: Array<{ label: string; value: number; color: string }>;
}) {
  const total = rows.reduce((sum, row) => sum + row.value, 0);
  return (
    <ChartFrame title={title} caption={caption} legend="Legend: each colour is one stored status. The width is that status’s share of the stored alerts.">
      {total === 0 ? (
        <p className="text-sm text-foreground/70">No stored alerts in this period.</p>
      ) : (
        <>
          <div className="flex h-3 overflow-hidden rounded-full" style={{ background: palette.track }}>
            {rows.map((row) => (
              <div key={row.label} style={{ width: `${(row.value / total) * 100}%`, background: row.color }} title={`${row.label}: ${row.value}`} />
            ))}
          </div>
          <ul className="mt-3 grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
            {rows.map((row) => (
              <li key={row.label} className="flex items-center justify-between gap-2 rounded-lg border border-border px-2 py-1">
                <span className="inline-flex items-center gap-1.5">
                  <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: row.color }} />
                  {row.label}
                </span>
                <span className="font-medium tabular-nums">{row.value}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </ChartFrame>
  );
}

export function MetricComparison({
  rows,
}: {
  rows: Array<{ modelId: string; accuracy: number; precision: number; recall: number; f1: number; rocAuc: number; prAuc: number }>;
}) {
  const metrics = [
    { key: "accuracy", label: "Accuracy", color: palette.ink },
    { key: "precision", label: "Precision", color: palette.green },
    { key: "recall", label: "Recall", color: palette.mint },
    { key: "f1", label: "F1", color: palette.sand },
    { key: "rocAuc", label: "ROC-AUC", color: "#3d6b8f" },
    { key: "prAuc", label: "PR-AUC", color: "#6b4f8f" },
  ] as const;
  return (
    <ChartFrame
      title="Held-out comparison"
      caption="Held-out accuracy and the other saved scores between 0 and 1. These are not a percentage of patients and are not clinical validation in Zimbabwe."
      legend="Legend: six metrics share the same 0 to 1 scale. Brier stays in the table because a lower Brier is better."
    >
      {rows.length === 0 ? <p className="text-sm">No saved scores to plot.</p> : (
        <div className="overflow-x-auto">
          <div className="mb-3 flex flex-wrap gap-3 text-xs">
            {metrics.map((metric) => (
              <span key={metric.key} className="inline-flex items-center gap-1.5">
                <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: metric.color }} />
                {metric.label}
              </span>
            ))}
          </div>
          <ul className="grid min-w-[640px] gap-4">
            {rows.map((row) => (
              <li key={row.modelId} className="grid grid-cols-[150px_1fr] items-center gap-3">
                <span className="font-mono text-xs">{row.modelId}</span>
                <div className="grid grid-cols-6 gap-2">
                  {metrics.map((metric) => {
                    const value = row[metric.key];
                    return (
                      <div key={metric.key} title={`${row.modelId} ${metric.label}: ${value.toFixed(4)}`}>
                        <div className="flex h-16 items-end rounded-md" style={{ background: palette.track }}>
                          <div className="w-full rounded-md" style={{ height: `${Math.max(0, Math.min(1, value)) * 100}%`, background: metric.color }} />
                        </div>
                        <p className="mt-1 text-center text-[10px] tabular-nums">{value.toFixed(2)}</p>
                      </div>
                    );
                  })}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </ChartFrame>
  );
}

export function ConfusionHeatmap({
  modelId,
  counts,
}: {
  modelId: string;
  counts: { tn: number; fp: number; fn: number; tp: number };
}) {
  const max = Math.max(1, counts.tn, counts.fp, counts.fn, counts.tp);
  const cells = [
    { key: "tn", label: "True negative", axis: "Actual no, predicted no", value: counts.tn, hit: true },
    { key: "fp", label: "False positive", axis: "Actual no, predicted yes", value: counts.fp, hit: false },
    { key: "fn", label: "False negative", axis: "Actual yes, predicted no", value: counts.fn, hit: false },
    { key: "tp", label: "True positive", axis: "Actual yes, predicted yes", value: counts.tp, hit: true },
  ];
  return (
    <div>
      <p className="text-sm font-medium">Confusion matrix</p>
      <div className="mt-2 grid grid-cols-[auto_1fr_1fr] gap-1 text-center text-xs">
        <span />
        <span className="text-foreground/60">Predicted no</span>
        <span className="text-foreground/60">Predicted yes</span>
        <span className="self-center text-foreground/60">Actual no</span>
        {cells.slice(0, 2).map((cell) => <HeatCell key={cell.key} cell={cell} max={max} modelId={modelId} />)}
        <span className="self-center text-foreground/60">Actual yes</span>
        {cells.slice(2).map((cell) => <HeatCell key={cell.key} cell={cell} max={max} modelId={modelId} />)}
      </div>
    </div>
  );
}

function HeatCell({
  cell,
  max,
  modelId,
}: {
  cell: { label: string; axis: string; value: number; hit: boolean };
  max: number;
  modelId: string;
}) {
  const strength = 0.18 + (cell.value / max) * 0.72;
  const background = cell.hit ? `rgba(15, 107, 76, ${strength})` : `rgba(176, 122, 46, ${strength})`;
  return (
    <div className="min-h-20 rounded-xl px-2 py-3" style={{ background }} title={`${modelId} ${cell.axis}: ${cell.value.toLocaleString("en-GB")}`}>
      <p className="text-foreground/70">{cell.label}</p>
      <p className="font-[family-name:var(--font-display)] text-xl font-semibold tabular-nums">{cell.value.toLocaleString("en-GB")}</p>
    </div>
  );
}

export const seriesColors = {
  registrations: palette.ink,
  visits: palette.green,
  laboratories: palette.mint,
  medications: palette.sand,
  diagnoses: palette.green,
  cholera: palette.ink,
  typhoid: palette.sand,
};
