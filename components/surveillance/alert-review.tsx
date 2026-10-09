"use client";

import { useState, useTransition } from "react";

import { diseasePresentationLabel } from "@/lib/presentation/disease-label";
import { SIGNAL_LABEL } from "@/lib/surveillance/rules";

type AlertView = {
  id: string;
  disease: string;
  geoLevel: string;
  alertLevel: string;
  status: string;
  observedCaseCount: number;
  thresholdValue: number;
  triggerReason: string;
  detectedAt: string;
  metadata: unknown;
  district: { name: string } | null;
  province: { name: string } | null;
};

type CaseView = {
  id: string;
  disease: string;
  caseClassification: string;
  status: string;
  reportDate: string;
  facility: { name: string };
};

export function AlertReview({
  alert,
  cases,
  canReview,
}: {
  alert: AlertView;
  cases: CaseView[];
  canReview: boolean;
}) {
  const [current, setCurrent] = useState(alert);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function review(action: "ACKNOWLEDGE" | "RESOLVE" | "DISMISS") {
    setError(null);
    startTransition(async () => {
      const response = await fetch(`/api/v1/surveillance/alerts/${current.id}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const body = (await response.json()) as { message?: string; alert?: AlertView };
      if (!response.ok || !body.alert) {
        setError(body.message ?? "Unable to review this signal.");
        return;
      }
      setCurrent(body.alert);
    });
  }

  const metadata = (current.metadata ?? {}) as { ruleId?: string; windowStart?: string; windowEnd?: string };
  const windowLabel = metadata.windowStart && metadata.windowEnd
    ? `${metadata.windowStart} to ${metadata.windowEnd}`
    : "Not stored with this signal";

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-border bg-surface/90 p-6">
        <h1 className="text-2xl font-semibold">Surveillance signal</h1>
        <p className="mt-2 text-sm" role="note">{SIGNAL_LABEL}</p>
        <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
          <div><dt className="text-foreground/60">Disease</dt><dd>{diseasePresentationLabel(current.disease)}</dd></div>
          <div><dt className="text-foreground/60">Area</dt><dd>{diseasePresentationLabel(current.geoLevel)} · {current.district?.name ?? current.province?.name}</dd></div>
          <div><dt className="text-foreground/60">Observed count</dt><dd>{current.observedCaseCount}</dd></div>
          <div><dt className="text-foreground/60">Configured threshold</dt><dd>{current.thresholdValue}</dd></div>
          <div><dt className="text-foreground/60">Level</dt><dd>{current.alertLevel} (text and code, not colour alone)</dd></div>
          <div><dt className="text-foreground/60">Status</dt><dd>{current.status}</dd></div>
          <div><dt className="text-foreground/60">Rule</dt><dd>{metadata.ruleId ?? "—"}</dd></div>
          <div><dt className="text-foreground/60">Window</dt><dd>{windowLabel}</dd></div>
        </dl>
        <p className="mt-3 text-sm text-foreground/70">{current.triggerReason}</p>
        {error ? <p className="mt-3 text-sm text-red-800" role="alert">{error}</p> : null}
        {canReview ? (
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" className="rounded-lg border border-border bg-white px-3 py-2 text-sm" disabled={pending} onClick={() => review("ACKNOWLEDGE")}>Acknowledge</button>
            <button type="button" className="rounded-lg border border-border bg-white px-3 py-2 text-sm" disabled={pending} onClick={() => review("RESOLVE")}>Resolve</button>
            <button type="button" className="rounded-lg border border-border bg-white px-3 py-2 text-sm" disabled={pending} onClick={() => review("DISMISS")}>Dismiss</button>
          </div>
        ) : null}
      </section>
      <section className="rounded-2xl border border-border bg-surface/90 p-6">
        <h2 className="text-lg font-medium">{metadata.windowStart && metadata.windowEnd ? "Cases in this evaluation window" : "Eligible cases in this area"}</h2>
        {metadata.windowStart && metadata.windowEnd ? null : (
          <p className="mt-2 text-sm text-foreground/65">This signal did not store a date window. The list below is the current eligible cases for this disease and area. The observed count above stays at the number saved when the signal was recorded until the rules are evaluated again.</p>
        )}
        {cases.length === 0 ? <p className="mt-2 text-sm text-foreground/65">No eligible cases in this window.</p> : (
          <ul className="mt-3 space-y-2 text-sm">
            {cases.map((item) => (
              <li key={item.id} className="rounded-lg border border-border bg-white px-3 py-2">
                {item.reportDate} · {diseasePresentationLabel(item.disease)} · {item.caseClassification} · {item.status} · {item.facility.name}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
