export function ActivityChart({
  title,
  caption,
  rows,
}: {
  title: string;
  caption?: string;
  rows: Array<{ label: string; value: number; note?: string }>;
}) {
  const max = Math.max(1, ...rows.map((row) => row.value));
  const width = 640;
  const height = 220;
  const pad = { top: 28, right: 12, bottom: 36, left: 28 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;
  const gap = 14;
  const natural = rows.length === 0 ? 0 : (innerW - gap * Math.max(0, rows.length - 1)) / rows.length;
  const barW = Math.min(72, Math.max(18, natural));
  const groupW = rows.length === 0 ? 0 : rows.length * barW + (rows.length - 1) * gap;
  const origin = pad.left + Math.max(0, (innerW - groupW) / 2);

  return (
    <figure className="rounded-2xl border border-border bg-white p-4 shadow-sm">
      <figcaption className="mb-2">
        <p className="font-medium text-foreground">{title}</p>
        {caption ? <p className="mt-1 text-sm text-foreground/70">{caption}</p> : null}
        <p className="mt-1 text-xs text-foreground/60">Legend: dark green is the stored count. The pale bar is the scale up to the largest count.</p>
      </figcaption>
      {rows.length === 0 ? (
        <p className="text-sm text-foreground/70">No recorded rows in this period.</p>
      ) : (
        <svg viewBox={`0 0 ${width} ${height}`} className="block h-64 w-full max-w-full" role="img" aria-label={title}>
          {[0, 0.5, 1].map((step) => {
            const y = pad.top + innerH * (1 - step);
            return (
              <g key={step}>
                <line x1={pad.left} x2={width - pad.right} y1={y} y2={y} stroke="#d7e6de" />
                <text x={4} y={y + 4} className="fill-foreground/50" fontSize="11">
                  {Math.round(max * step)}
                </text>
              </g>
            );
          })}
          {rows.map((row, index) => {
            const h = (row.value / max) * innerH;
            const x = origin + index * (barW + gap);
            const y = pad.top + innerH - h;
            return (
              <g key={row.label}>
                <rect x={x} y={pad.top} width={barW} height={innerH} rx="8" fill="#e7f3ed" />
                <rect x={x} y={y} width={barW} height={Math.max(h, row.value > 0 ? 4 : 0)} rx="8" fill="#0f6b4c">
                  <title>{`${row.label}: ${row.value}${row.note ? `, ${row.note}` : ""}`}</title>
                </rect>
                <text x={x + barW / 2} y={Math.max(12, y - 6)} textAnchor="middle" fontSize="12" fill="#10241c">
                  {row.value}
                </text>
                <text
                  x={x + barW / 2}
                  y={height - 12}
                  textAnchor="middle"
                  fontSize="11"
                  className="fill-foreground/70"
                >
                  {row.label.length > 14 ? `${row.label.slice(0, 12)}…` : row.label}
                </text>
              </g>
            );
          })}
        </svg>
      )}
      <table className="sr-only">
        <caption>{title}</caption>
        <tbody>
          {rows.map((row) => (
            <tr key={row.label}>
              <th scope="row">{row.label}</th>
              <td>{row.value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

export function TrendChart({
  title,
  caption,
  points,
}: {
  title: string;
  caption?: string;
  points: Array<{ label: string; value: number }>;
}) {
  const width = 640;
  const height = 220;
  const pad = { top: 28, right: 16, bottom: 36, left: 28 };
  const max = Math.max(1, ...points.map((point) => point.value));
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;
  const gap = 18;
  const natural = points.length === 0 ? 0 : (innerW - gap * Math.max(0, points.length - 1)) / points.length;
  const barW = Math.min(72, Math.max(18, natural));
  const groupW = points.length === 0 ? 0 : points.length * barW + (points.length - 1) * gap;
  const origin = pad.left + Math.max(0, (innerW - groupW) / 2);
  const coords = points.map((point, index) => {
    const h = (point.value / max) * innerH;
    const x = origin + index * (barW + gap);
    const y = pad.top + innerH - h;
    return { ...point, x, y, h };
  });
  const line = coords.map((point) => `${point.x + barW / 2},${point.y}`).join(" ");

  return (
    <figure className="rounded-2xl border border-border bg-white p-4 shadow-sm">
      <figcaption className="mb-2">
        <p className="font-medium">{title}</p>
        {caption ? <p className="mt-1 text-sm text-foreground/70">{caption}</p> : null}
        <p className="mt-1 text-xs text-foreground/60">Legend: each bar is the stored count. A line joins the counts when more than one period is shown.</p>
      </figcaption>
      {points.length === 0 ? (
        <p className="text-sm text-foreground/70">No trend points in this period.</p>
      ) : (
        <svg viewBox={`0 0 ${width} ${height}`} className="block h-64 w-full max-w-full" role="img" aria-label={title}>
          {[0, 0.5, 1].map((step) => {
            const y = pad.top + innerH * (1 - step);
            return (
              <g key={step}>
                <line x1={pad.left} x2={width - pad.right} y1={y} y2={y} stroke="#d7e6de" />
                <text x={4} y={y + 4} fontSize="11" fill="#5c7268">{Math.round(max * step)}</text>
              </g>
            );
          })}
          {coords.length > 1 ? (
            <polyline points={line} fill="none" stroke="#08382b" strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" />
          ) : null}
          {coords.map((point) => (
            <g key={point.label}>
              <rect x={point.x} y={pad.top} width={barW} height={innerH} rx="8" fill="#e7f3ed" />
              <rect x={point.x} y={point.y} width={barW} height={Math.max(point.h, point.value > 0 ? 4 : 0)} rx="8" fill="#0f6b4c">
                <title>{`${point.label}: ${point.value}`}</title>
              </rect>
              <text x={point.x + barW / 2} y={Math.max(12, point.y - 6)} textAnchor="middle" fontSize="12" fill="#10241c">
                {point.value}
              </text>
              <text x={point.x + barW / 2} y={height - 10} textAnchor="middle" fontSize="11" fill="#10241c">
                {point.label.length > 12 ? `${point.label.slice(0, 10)}…` : point.label}
              </text>
            </g>
          ))}
        </svg>
      )}
    </figure>
  );
}

export function ScoreChart({
  title,
  caption,
  rows,
}: {
  title: string;
  caption?: string;
  rows: Array<{ label: string; value: number }>;
}) {
  const width = 640;
  const height = 320;
  const pad = { top: 28, right: 16, bottom: 108, left: 36 };
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;
  const gap = 16;
  const natural = rows.length === 0 ? 0 : (innerW - gap * Math.max(0, rows.length - 1)) / rows.length;
  const barW = Math.min(56, Math.max(18, natural));
  const groupW = rows.length === 0 ? 0 : rows.length * barW + (rows.length - 1) * gap;
  const origin = pad.left + Math.max(0, (innerW - groupW) / 2);

  return (
    <figure className="rounded-2xl border border-border bg-white p-4 shadow-sm">
      <figcaption className="mb-2">
        <p className="font-medium text-foreground">{title}</p>
        {caption ? <p className="mt-1 text-sm text-foreground/70">{caption}</p> : null}
        <p className="mt-1 text-xs text-foreground/60">Legend: dark green is the saved score. The pale bar is the scale from 0 to 1. The axis is not a percentage of patients.</p>
      </figcaption>
      {rows.length === 0 ? (
        <p className="text-sm text-foreground/70">No saved scores to plot.</p>
      ) : (
        <svg viewBox={`0 0 ${width} ${height}`} className="block h-72 w-full max-w-full" role="img" aria-label={title}>
          {[0, 0.5, 1].map((step) => {
            const y = pad.top + innerH * (1 - step);
            return (
              <g key={step}>
                <line x1={pad.left} x2={width - pad.right} y1={y} y2={y} stroke="#d7e6de" />
                <text x={4} y={y + 4} fontSize="11" fill="#5c7268">{step.toFixed(1)}</text>
              </g>
            );
          })}
          {rows.map((row, index) => {
            const value = Math.max(0, Math.min(1, row.value));
            const h = value * innerH;
            const x = origin + index * (barW + gap);
            const y = pad.top + innerH - h;
            return (
              <g key={row.label}>
                <rect x={x} y={pad.top} width={barW} height={innerH} rx="8" fill="#e7f3ed" />
                <rect x={x} y={y} width={barW} height={Math.max(h, value > 0 ? 4 : 0)} rx="8" fill="#0f6b4c">
                  <title>{`${row.label}: ${row.value.toFixed(4)}`}</title>
                </rect>
                <text x={x + barW / 2} y={Math.max(14, y - 6)} textAnchor="middle" fontSize="11" fill="#10241c">
                  {row.value.toFixed(2)}
                </text>
                <text
                  x={x + barW / 2}
                  y={pad.top + innerH + 16}
                  textAnchor="end"
                  fontSize="11"
                  fill="#10241c"
                  transform={`rotate(-50 ${x + barW / 2} ${pad.top + innerH + 16})`}
                >
                  {row.label}
                </text>
              </g>
            );
          })}
        </svg>
      )}
    </figure>
  );
}
