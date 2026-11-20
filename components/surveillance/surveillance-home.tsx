"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, useTransition, type FormEvent } from "react";

import { SurveillanceCharts } from "@/components/surveillance/surveillance-charts";
import { OVERVIEW_DEMONSTRATION_PERIOD } from "@/lib/dashboard/period";
import { diseasePresentationLabel } from "@/lib/presentation/disease-label";
import { PROVISIONAL_RULES, SIGNAL_LABEL, SURVEILLANCE_APPROVAL } from "@/lib/surveillance/rules";

type CaseItem = {
  id: string;
  disease: string;
  caseClassification: string;
  status: string;
  reportDate: string;
  district: { name: string };
  province: { name: string };
  facility: { name: string };
};

type AlertItem = {
  id: string;
  disease: string;
  geoLevel: string;
  alertLevel: string;
  observedCaseCount: number;
  thresholdValue: number;
  status: string;
  detectedAt: string;
  district: { name: string } | null;
  province: { name: string } | null;
};

function withDates(path: string, from: string, to: string, disease: string) {
  const params = new URLSearchParams();
  if (disease) params.set("disease", disease);
  if (from) params.set("from", from);
  if (to) params.set("to", to);
  const query = params.toString();
  return query ? `${path}?${query}` : path;
}

export function SurveillanceHome({
  canCreate,
  facilities,
}: {
  canCreate: boolean;
  facilities: Array<{ id: string; name: string }>;
}) {
  const [cases, setCases] = useState<CaseItem[]>([]);
  const [alerts, setAlerts] = useState<AlertItem[]>([]);
  const [disease, setDisease] = useState("");
  const [from, setFrom] = useState<string>(OVERVIEW_DEMONSTRATION_PERIOD.from);
  const [to, setTo] = useState<string>(OVERVIEW_DEMONSTRATION_PERIOD.to);
  const [applied, setApplied] = useState<{ from: string; to: string }>({
    from: OVERVIEW_DEMONSTRATION_PERIOD.from,
    to: OVERVIEW_DEMONSTRATION_PERIOD.to,
  });
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [form, setForm] = useState({
    disease: "CHOLERA",
    caseClassification: "SUSPECTED",
    facilityId: facilities[0]?.id ?? "",
    reportDate: new Date().toISOString().slice(0, 10),
    onsetDate: "",
    notes: "",
  });

  const fieldClass =
    "w-full rounded-lg border border-border bg-white px-3 py-2 text-sm outline-none ring-brand focus:ring-2";

  const load = useCallback(() => {
    startTransition(async () => {
      const [caseResponse, alertResponse] = await Promise.all([
        fetch(withDates("/api/v1/surveillance/cases", applied.from, applied.to, disease)),
        fetch(withDates("/api/v1/surveillance/alerts", applied.from, applied.to, disease)),
      ]);
      const caseBody = (await caseResponse.json()) as { message?: string; items?: CaseItem[] };
      const alertBody = (await alertResponse.json()) as { message?: string; items?: AlertItem[] };
      if (!caseResponse.ok || !alertResponse.ok) {
        setError(caseBody.message ?? alertBody.message ?? "Unable to load surveillance records.");
        return;
      }
      setError(null);
      setCases(caseBody.items ?? []);
      setAlerts(alertBody.items ?? []);
    });
  }, [applied.from, applied.to, disease]);

  useEffect(() => {
    load();
  }, [load]);

  function applyDates(event: FormEvent) {
    event.preventDefault();
    setApplied({ from, to });
  }

  function createCase(event: FormEvent) {
    event.preventDefault();
    setError(null);
    startTransition(async () => {
      const response = await fetch("/api/v1/surveillance/cases", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          disease: form.disease,
          caseClassification: form.caseClassification,
          facilityId: form.facilityId,
          reportDate: form.reportDate,
          onsetDate: form.onsetDate || null,
          notes: form.notes || null,
        }),
      });
      const body = (await response.json()) as { message?: string };
      if (!response.ok) {
        setError(body.message ?? "Unable to record the surveillance case.");
        return;
      }
      setNotice("Surveillance case recorded. This is not an automatic diagnosis.");
      setForm((current) => ({ ...current, notes: "", onsetDate: "" }));
      load();
    });
  }

  function evaluate() {
    setError(null);
    startTransition(async () => {
      const response = await fetch("/api/v1/surveillance/evaluations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(disease ? { disease } : {}),
      });
      const body = (await response.json()) as { message?: string };
      if (!response.ok) {
        setError(body.message ?? "Unable to evaluate surveillance rules.");
        return;
      }
      setNotice(SIGNAL_LABEL);
      load();
    });
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-border bg-surface/90 p-6">
        <h1 className="text-2xl font-semibold tracking-tight">Cholera and typhoid surveillance</h1>
        <p className="mt-2 text-sm text-foreground/75">
          Clinics report cases. AfriCare counts those reports by district and province. If a short window reaches a
          provisional threshold, a person is asked to review. This is not a map of Zimbabwe, not a confirmed outbreak,
          and not the diabetes models.
        </p>
        <p className="mt-2 text-sm text-foreground/75">{SIGNAL_LABEL}</p>
        <p className="mt-1 text-xs text-foreground/60">
          Keep the demonstration dates (April–September 2026), read the charts, then click Evaluate rules. Thresholds
          are provisional ({SURVEILLANCE_APPROVAL.replaceAll("_", " ").toLowerCase()}) — not official Zimbabwe outbreak
          criteria.
        </p>
      </section>

      <form onSubmit={applyDates} className="flex flex-wrap items-end gap-3 rounded-2xl border border-border bg-white p-4">
        <div className="basis-full">
          <p className="text-sm font-medium">Reporting dates</p>
          <p className="mt-1 text-xs text-foreground/65">
            Case charts and the case timeline use each case’s report date. Alert charts and the alert list use the date the
            signal was recorded (detectedAt). These meanings stay separate.
          </p>
        </div>
        <label className="grid gap-1 text-sm">
          <span>From</span>
          <input type="date" value={from} onChange={(event) => setFrom(event.target.value)} className={fieldClass} />
        </label>
        <label className="grid gap-1 text-sm">
          <span>To</span>
          <input type="date" value={to} onChange={(event) => setTo(event.target.value)} className={fieldClass} />
        </label>
        <button type="submit" className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white">
          Apply dates
        </button>
      </form>

      <SurveillanceCharts from={applied.from} to={applied.to} alerts={alerts} files={cases} />

      {error ? (
        <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p className="rounded-lg border border-border bg-white px-3 py-2 text-sm" role="status">
          {notice}
        </p>
      ) : null}

      <section className="rounded-2xl border border-border bg-surface/90 p-6">
        <h2 className="text-lg font-medium">Provisional rules</h2>
        <ul className="mt-4 grid gap-3 md:grid-cols-2">
          {PROVISIONAL_RULES.map((rule) => (
            <li key={rule.id} className="rounded-2xl border border-border bg-white px-4 py-3 text-sm">
              <p className="font-medium">
                {diseasePresentationLabel(rule.disease)} · {diseasePresentationLabel(rule.geoLevel)}
              </p>
              <p className="mt-1 text-foreground/70">
                {rule.windowDays}-day window · threshold {rule.threshold} · level {rule.alertLevel}
              </p>
            </li>
          ))}
        </ul>
      </section>

      <div className="flex flex-wrap items-end gap-3">
        <div>
          <label className="mb-1 block text-sm font-medium" htmlFor="filter-disease">
            Disease filter
          </label>
          <select
            id="filter-disease"
            className={fieldClass}
            value={disease}
            onChange={(event) => setDisease(event.target.value)}
          >
            <option value="">Cholera and typhoid</option>
            <option value="CHOLERA">Cholera</option>
            <option value="TYPHOID">Typhoid</option>
          </select>
        </div>
        {canCreate ? (
          <button
            type="button"
            className="rounded-lg border border-border bg-white px-3 py-2 text-sm"
            disabled={pending}
            onClick={evaluate}
          >
            {pending ? "Working…" : "Evaluate rules"}
          </button>
        ) : null}
      </div>

      {canCreate ? (
        <form onSubmit={createCase} className="grid gap-4 rounded-2xl border border-border bg-surface/90 p-6 sm:grid-cols-2">
          <h2 className="text-lg font-medium sm:col-span-2">Record a surveillance case</h2>
          <div>
            <label className="mb-1 block text-sm font-medium" htmlFor="case-disease">
              Disease
            </label>
            <select
              id="case-disease"
              className={fieldClass}
              value={form.disease}
              onChange={(event) => setForm({ ...form, disease: event.target.value })}
            >
              <option value="CHOLERA">Cholera</option>
              <option value="TYPHOID">Typhoid</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium" htmlFor="case-class">
              Classification
            </label>
            <select
              id="case-class"
              className={fieldClass}
              value={form.caseClassification}
              onChange={(event) => setForm({ ...form, caseClassification: event.target.value })}
            >
              <option value="SUSPECTED">Suspected</option>
              <option value="PROBABLE">Probable</option>
              <option value="CONFIRMED">Confirmed</option>
              <option value="DISCARDED">Discarded</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium" htmlFor="case-facility">
              Facility
            </label>
            <select
              id="case-facility"
              className={fieldClass}
              value={form.facilityId}
              onChange={(event) => setForm({ ...form, facilityId: event.target.value })}
            >
              {facilities.map((facility) => (
                <option key={facility.id} value={facility.id}>
                  {facility.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium" htmlFor="case-report">
              Report date
            </label>
            <input
              id="case-report"
              type="date"
              className={fieldClass}
              value={form.reportDate}
              onChange={(event) => setForm({ ...form, reportDate: event.target.value })}
              required
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium" htmlFor="case-onset">
              Onset date
            </label>
            <input
              id="case-onset"
              type="date"
              className={fieldClass}
              value={form.onsetDate}
              onChange={(event) => setForm({ ...form, onsetDate: event.target.value })}
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium" htmlFor="case-notes">
              Notes
            </label>
            <input
              id="case-notes"
              className={fieldClass}
              value={form.notes}
              onChange={(event) => setForm({ ...form, notes: event.target.value })}
            />
          </div>
          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={pending}
              className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white disabled:opacity-60"
            >
              {pending ? "Saving…" : "Record case"}
            </button>
          </div>
        </form>
      ) : null}

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <section className="rounded-2xl border border-border bg-white p-6">
          <h2 className="text-lg font-medium">Case timeline</h2>
          <p className="mt-1 text-sm text-foreground/65">
            Filtered by case report date. Discarded cases remain listed here and stay out of the eligible charts.
          </p>
          {cases.length === 0 ? (
            <p className="mt-2 text-sm text-foreground/65">No surveillance cases in these report dates.</p>
          ) : (
            <ol className="mt-4 space-y-3 border-l border-brand/30 pl-4 text-sm">
              {cases.map((item) => (
                <li key={item.id} className="relative">
                  <span className="absolute top-1.5 -left-[21px] h-2.5 w-2.5 rounded-full bg-brand" />
                  <p className="font-medium">
                    {item.reportDate} · {diseasePresentationLabel(item.disease)}
                  </p>
                  <p className="text-foreground/70">
                    {item.caseClassification} · {item.status}
                  </p>
                  <p className="text-foreground/65">
                    {item.facility.name} · {item.district.name} · {item.province.name}
                  </p>
                </li>
              ))}
            </ol>
          )}
        </section>

        <section className="rounded-2xl border border-border bg-white p-6">
          <h2 className="text-lg font-medium">Alert review</h2>
          <p className="mt-1 text-sm text-foreground/70">
            Filtered by the date each signal was recorded (detectedAt), not by case report date. {SIGNAL_LABEL}
          </p>
          {alerts.length === 0 ? (
            <p className="mt-2 text-sm text-foreground/65">No signals recorded in these detection dates.</p>
          ) : (
            <ul className="mt-3 space-y-2 text-sm">
              {alerts.map((item) => (
                <li key={item.id} className="rounded-xl border border-border bg-[#f7fbf8] px-3 py-3">
                  <p className="text-xs font-medium tracking-wide text-brand uppercase">
                    {item.status} · {item.alertLevel}
                  </p>
                  <Link
                    className="mt-1 inline-block font-medium text-brand hover:underline"
                    href={`/surveillance/alerts/${item.id}`}
                  >
                    Review {diseasePresentationLabel(item.disease)} · {diseasePresentationLabel(item.geoLevel)}
                  </Link>
                  <p className="text-foreground/70">
                    {item.observedCaseCount} eligible cases recorded, threshold {item.thresholdValue}
                  </p>
                  <p className="text-foreground/65">
                    Recorded {item.detectedAt.slice(0, 10)} · {item.district?.name ?? item.province?.name ?? "Area"}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
