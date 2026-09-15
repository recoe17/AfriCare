"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, useTransition } from "react";

type TimelineEvent = {
  id: string;
  kind: string;
  occurredAt: string;
  title: string;
  summary: string;
  href: string | null;
};

type ClinicalSummary = {
  activeAllergies: Array<{
    id: string;
    allergen: string;
    reaction: string | null;
    severity: string;
  }> | null;
  recentEncounters: Array<{
    id: string;
    encounterType: string;
    encounterAt: string;
    status: string;
    chiefComplaint: string | null;
  }> | null;
  recentVitals: Array<{ id: string; recordedAt: string; encounterId: string }> | null;
  recentDiagnoses: Array<{
    id: string;
    diagnosisName: string;
    diagnosedAt: string;
    encounterId: string;
  }> | null;
  recentMedications: Array<{
    id: string;
    medicationName: string;
    status: string;
    encounterId: string;
  }> | null;
  recentLaboratoryResults: Array<{
    id: string;
    testName: string;
    resultedAt: string;
    encounterId: string;
  }> | null;
  timeline: TimelineEvent[];
  counts: {
    encounters: number | null;
    vitals: number | null;
    diagnoses: number | null;
    medications: number | null;
    activeAllergies: number | null;
    laboratoryResults: number | null;
  };
};

function formatLabel(value: string) {
  return value.replaceAll("_", " ");
}

export function ClinicalSectionNav({
  links,
}: {
  links: Array<{ href: string; label: string }>;
}) {
  if (links.length === 0) return null;
  return (
    <nav
      aria-label="Clinical record sections"
      className="rounded-2xl border border-border bg-surface/90 p-4"
    >
      <p className="text-xs font-medium uppercase tracking-wide text-foreground/55">
        Jump to
      </p>
      <ul className="mt-2 flex flex-wrap gap-2 text-sm">
        {links.map((link) => (
          <li key={link.href}>
            <a
              href={link.href}
              className="inline-block rounded-lg border border-border bg-white px-3 py-1.5 text-brand hover:bg-brand-muted/40"
            >
              {link.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function PatientClinicalOverview({ patientId }: { patientId: string }) {
  const [summary, setSummary] = useState<ClinicalSummary | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const load = useCallback(() => {
    setError(null);
    startTransition(async () => {
      const response = await fetch(`/api/v1/patients/${patientId}/clinical-summary`);
      const body = (await response.json()) as {
        message?: string;
        summary?: ClinicalSummary;
      };
      if (!response.ok) {
        setError(body.message ?? "Unable to load clinical overview.");
        return;
      }
      setSummary(body.summary ?? null);
    });
  }, [patientId]);

  useEffect(() => {
    load();
  }, [load]);

  if (error) {
    return (
      <section className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800" role="alert">
        {error}
      </section>
    );
  }

  if (pending && !summary) {
    return (
      <section className="rounded-2xl border border-border bg-surface/90 p-6 text-sm text-foreground/60">
        Loading clinical overview…
      </section>
    );
  }

  if (!summary) return null;

  const activeAllergies = summary.activeAllergies ?? [];

  return (
    <div className="space-y-4">
      {summary.activeAllergies !== null ? (
        <section
          className="rounded-2xl border border-amber-300 bg-amber-50 p-4"
          aria-label="Active allergies"
        >
          <h3 className="text-sm font-semibold text-amber-950">Active allergies</h3>
          {activeAllergies.length === 0 ? (
            <p className="mt-1 text-sm text-amber-900/80">No active allergies recorded.</p>
          ) : (
            <ul className="mt-2 space-y-1 text-sm text-amber-950">
              {activeAllergies.map((allergy) => (
                <li key={allergy.id}>
                  <span className="font-medium">{allergy.allergen}</span>
                  {" · "}
                  {formatLabel(allergy.severity)}
                  {allergy.reaction ? ` · ${allergy.reaction}` : ""}
                </li>
              ))}
            </ul>
          )}
          <a href="#allergies" className="mt-2 inline-block text-xs text-amber-900 underline">
            Manage allergies
          </a>
        </section>
      ) : null}

      <section className="rounded-2xl border border-border bg-surface/90 p-6">
        <h3 className="text-lg font-medium">Clinical overview</h3>
        <p className="mt-1 text-sm text-foreground/65">
          Recent authorised records only. Values are shown as recorded — no automatic interpretation.
        </p>
        <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
          {(
            [
              ["Encounters", summary.counts.encounters, "#encounters"],
              ["Vital signs", summary.counts.vitals, "#vitals"],
              ["Diagnoses", summary.counts.diagnoses, "#diagnoses"],
              ["Medications", summary.counts.medications, "#medications"],
              ["Active allergies", summary.counts.activeAllergies, "#allergies"],
              ["Laboratory", summary.counts.laboratoryResults, "#laboratory"],
            ] as const
          ).map(([label, count, href]) =>
            count === null ? null : (
              <div key={label} className="rounded-lg border border-border/70 px-3 py-2">
                <dt className="text-foreground/60">{label}</dt>
                <dd className="font-medium">
                  <a href={href} className="text-brand hover:underline">
                    {count}
                  </a>
                </dd>
              </div>
            ),
          )}
        </dl>

        {summary.recentEncounters && summary.recentEncounters.length > 0 ? (
          <div className="mt-4">
            <h4 className="text-sm font-medium text-foreground/70">Recent encounters</h4>
            <ul className="mt-2 space-y-1 text-sm">
              {summary.recentEncounters.map((encounter) => (
                <li key={encounter.id}>
                  <Link
                    href={`/encounters/${encounter.id}`}
                    className="text-brand hover:underline"
                  >
                    {new Date(encounter.encounterAt).toLocaleString()} ·{" "}
                    {formatLabel(encounter.encounterType)}
                  </Link>
                  <span className="text-foreground/60">
                    {" "}
                    · {formatLabel(encounter.status)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </section>

      <section className="rounded-2xl border border-border bg-surface/90 p-6">
        <h3 className="text-lg font-medium">Clinical timeline</h3>
        <p className="mt-1 text-sm text-foreground/65">
          Newest first · bounded recent events from authorised modules
        </p>
        {summary.timeline.length === 0 ? (
          <p className="mt-4 text-sm text-foreground/60">No clinical events to display yet.</p>
        ) : (
          <ol className="mt-4 space-y-3">
            {summary.timeline.map((event) => (
              <li
                key={event.id}
                className="border-l-2 border-brand/30 pl-3 text-sm"
              >
                <p className="text-xs text-foreground/55">
                  {new Date(event.occurredAt).toLocaleString()}
                </p>
                <p className="font-medium">
                  {event.href ? (
                    <Link href={event.href} className="text-brand hover:underline">
                      {event.title}
                    </Link>
                  ) : (
                    event.title
                  )}
                </p>
                <p className="text-foreground/75">{event.summary}</p>
              </li>
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}

export function EncounterWorkspaceNav({
  links,
}: {
  links: Array<{ href: string; label: string }>;
}) {
  return (
    <nav
      aria-label="Encounter clinical sections"
      className="rounded-2xl border border-border bg-surface/90 p-4"
    >
      <p className="text-xs font-medium uppercase tracking-wide text-foreground/55">
        Encounter workspace
      </p>
      <ul className="mt-2 flex flex-wrap gap-2 text-sm">
        {links.map((link) => (
          <li key={link.href}>
            <a
              href={link.href}
              className="inline-block rounded-lg border border-border bg-white px-3 py-1.5 text-brand hover:bg-brand-muted/40"
            >
              {link.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
