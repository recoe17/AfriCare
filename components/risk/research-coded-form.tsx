"use client";

import { useMemo, useState, useTransition } from "react";

import { researchFeatureHint, researchFeatureLabel } from "@/lib/research/feature-labels";
import { RESEARCH_FEATURES } from "@/lib/risk/model-policy";
import {
  sampleResearchCodedValues,
  valuesFromSnapshot,
} from "@/lib/risk/research-coded-snapshot";

const GROUPS: Array<{ title: string; names: readonly string[] }> = [
  {
    title: "Diabetes and hypertension (survey codes)",
    names: [...new Set([...RESEARCH_FEATURES.diabetes, ...RESEARCH_FEATURES.hypertension])],
  },
  {
    title: "Heart disease (Cleveland codes)",
    names: RESEARCH_FEATURES.cardiovascular_disease,
  },
];

export function ResearchCodedForm({
  patientId,
  initialSnapshot,
  canSave,
}: {
  patientId: string;
  initialSnapshot: unknown;
  canSave: boolean;
}) {
  const sample = useMemo(() => sampleResearchCodedValues(), []);
  const [values, setValues] = useState(() => valuesFromSnapshot(initialSnapshot));
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function fillSample() {
    setValues(sample);
    setNotice("Sample filled.");
    setError(null);
  }

  function onSave() {
    setError(null);
    setNotice(null);
    startTransition(async () => {
      const response = await fetch(`/api/v1/patients/${patientId}/research-features`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ values }),
      });
      const body = (await response.json()) as { message?: string };
      if (!response.ok) {
        setError(body.message ?? "Research fields could not be saved.");
        return;
      }
      setNotice("Saved.");
    });
  }

  return (
    <section id="research-fields" className="scroll-mt-24 space-y-4 rounded-2xl border border-border bg-surface/90 p-6">
      <div>
        <h3 className="text-lg font-medium">Research fields for scoring</h3>
      </div>
      {canSave ? (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="rounded-lg border border-border bg-white px-3 py-2 text-sm"
            disabled={pending}
            onClick={fillSample}
          >
            Fill sample
          </button>
          <button
            type="button"
            className="rounded-lg bg-brand px-3 py-2 text-sm font-medium text-white disabled:opacity-60"
            disabled={pending}
            onClick={onSave}
          >
            {pending ? "Saving…" : "Save research fields"}
          </button>
        </div>
      ) : (
        <p className="text-sm text-foreground/70">You can view these fields. Saving them needs score permission.</p>
      )}
      {notice ? (
        <p className="rounded-lg border border-border bg-white px-3 py-2 text-sm" role="status">
          {notice}
        </p>
      ) : null}
      {error ? (
        <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">
          {error}
        </p>
      ) : null}
      {GROUPS.map((group) => (
        <details key={group.title} open className="rounded-2xl border border-border/80 bg-white p-3">
          <summary className="cursor-pointer text-sm font-medium">{group.title}</summary>
          <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {group.names.map((name) => {
              const hint = researchFeatureHint(name);
              return (
                <label key={name} className="grid gap-1 text-sm">
                  <span className="font-medium">{researchFeatureLabel(name)}</span>
                  <span className="font-mono text-xs text-foreground/50">{name}</span>
                  {hint ? <span className="text-xs leading-snug text-foreground/60">{hint}</span> : null}
                  <input
                    className="rounded-lg border border-border px-3 py-2"
                    inputMode="decimal"
                    placeholder={sample[name] ?? ""}
                    value={values[name] ?? ""}
                    disabled={!canSave || pending}
                    onChange={(event) =>
                      setValues((current) => ({ ...current, [name]: event.target.value }))
                    }
                  />
                </label>
              );
            })}
          </div>
        </details>
      ))}
    </section>
  );
}
