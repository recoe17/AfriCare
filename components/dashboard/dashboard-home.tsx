"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";

import { CompletenessSummary, MonthlyActivity, RankedBars, seriesColors, StatusSplit } from "@/components/charts/analytics";
import { diseasePresentationLabel } from "@/lib/presentation/disease-label";
import { NcdPredictionFlow } from "@/components/risk/ncd-prediction-flow";

type Report = {
  period: { from: string; to: string; timezone: string; inclusiveDays: number };
  scope: {
    systemWide: false;
    label: string;
    facilityCount: number;
    note: string;
    facilities: Array<{
      id: string;
      code: string;
      name: string;
      districtId?: string;
      districtCode?: string;
      districtName?: string;
    }>;
    districts?: Array<{ id: string; code: string; name: string }>;
  };
  definitions: { zeroMeaning: string; counts: string; signalLabel: string };
  analytics?: {
    registrations?: Array<{ month: string; count: number }>;
    visits?: Array<{ month: string; count: number }>;
    laboratories?: Array<{ month: string; count: number }>;
    medications?: Array<{ month: string; count: number }>;
    diagnoses?: Array<{ name: string; count: number }>;
    diagnosisMonths?: Array<{ month: string; count: number }>;
  };
  executive?: {
    label: string;
    systemWide: false;
    patients?: { registeredTotal: number; registeredInPeriod: number };
    encounters?: { recordedInPeriod: number };
    facilityActivity?: Array<{ facility: { name: string; code: string }; encounterCount: number }>;
    diagnoses?: { recordedInPeriod: number };
    laboratoryResults?: { recordedInPeriod: number };
    surveillance?: { recordedCasesInPeriod: number; eligibleCasesInPeriod: number; alertsInPeriod: number };
  };
  clinical?: {
    label: string;
    encounters?: {
      recordedInPeriod: number;
      recent: Array<{ id: string; encounterType: string; status: string; encounterAt: string; facilityName: string }>;
    };
    vitalSignRecords?: { recordedInPeriod: number };
    diagnoses?: { recordedInPeriod: number };
    laboratoryResults?: { recordedInPeriod: number };
    dataQuality?: {
      meaning: string;
      items: Array<{ id: string; title: string; recorded: number; incomplete: number; note: string }>;
    };
  };
  ncd?: {
    label: string;
    limitation: string;
    assessmentsInPeriod: number;
    byDisease: Array<{ disease: string; assessmentCount: number }>;
    storedClassifications: Array<{ disease: string; modelId: string; classification: string; count: number }>;
    modelUsage: Array<{ modelId: string; predictionCount: number }>;
    history: Array<{ id: string; status: string; assessedAt: string; diseases: string[]; models: string[] }>;
    compatibility: Array<{ disease: string; safeFullMapping: false; modelIds: string[] }>;
  };
  surveillance?: {
    label: string;
    signalLabel: string;
    countsAreNotRates: true;
    byDisease: Array<{ disease: string; recordedCount: number; eligibleCount: number }>;
    byArea: Array<{ disease: string; district: string; province: string; eligibleCount: number; recordedCount: number }>;
    trends: Array<{ month: string; disease: string; eligibleCount: number }>;
    alerts: {
      ACTIVE: number;
      ACKNOWLEDGED: number;
      RESOLVED: number;
      DISMISSED: number;
      recent: Array<{
        id: string;
        disease: string;
        status: string;
        alertLevel: string;
        observedCaseCount: number;
        thresholdValue: number;
        area: string;
        signalLabel: string;
      }>;
    };
  };
};

function prettyDate(iso: string) {
  return new Date(`${iso}T00:00:00.000Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

function plainDisease(value: string) {
  return diseasePresentationLabel(value);
}

function Stat({ title, value, scope, hint }: { title: string; value: number; scope: "All time" | "Selected dates"; hint: string }) {
  return (
    <article className="rounded-3xl border border-border border-l-4 border-l-brand bg-white p-5 shadow-sm">
      <p className="text-sm text-foreground/60">{title}</p>
      <p className="mt-1 text-xs font-medium tracking-wide text-brand uppercase">{scope}</p>
      <p className="mt-2 font-[family-name:var(--font-display)] text-4xl font-semibold tracking-tight">{value}</p>
      <p className="mt-2 text-sm leading-relaxed text-foreground/70">{hint}</p>
    </article>
  );
}

export function DashboardHome({
  initial,
  facilities,
  districts = [],
  canOpenResearch = false,
}: {
  initial: Report;
  facilities: Array<{ id: string; name: string; districtId?: string }>;
  districts?: Array<{ id: string; code: string; name: string }>;
  canOpenResearch?: boolean;
}) {
  const [report, setReport] = useState(initial);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [from, setFrom] = useState(initial.period.from);
  const [to, setTo] = useState(initial.period.to);
  const [districtId, setDistrictId] = useState("");
  const [facilityId, setFacilityId] = useState("");
  const [disease, setDisease] = useState("");
  const [alertStatus, setAlertStatus] = useState("");

  const districtOptions = districts.length > 0 ? districts : (initial.scope.districts ?? []);
  const facilityOptions = districtId
    ? facilities.filter((facility) => !facility.districtId || facility.districtId === districtId)
    : facilities;

  async function onFilter(event: FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError("");
    const params = new URLSearchParams({ from, to });
    if (districtId) params.set("districtId", districtId);
    if (facilityId) params.set("facilityId", facilityId);
    if (disease) params.set("disease", disease);
    if (alertStatus) params.set("alertStatus", alertStatus);
    const response = await fetch(`/api/v1/dashboard?${params.toString()}`);
    const body = (await response.json()) as Report & { message?: string };
    setLoading(false);
    if (!response.ok) {
      setError(body.message ?? "Unable to load the dashboard.");
      return;
    }
    setReport(body);
  }

  const exportParams = new URLSearchParams({ from: report.period.from, to: report.period.to });
  if (districtId) exportParams.set("districtId", districtId);
  if (facilityId) exportParams.set("facilityId", facilityId);
  const hasSections = Boolean(report.executive || report.clinical || report.ncd || report.surveillance);
  const visits = report.clinical?.encounters?.recordedInPeriod ?? report.executive?.encounters?.recordedInPeriod;
  const activeSignals = report.surveillance?.alerts.ACTIVE;

  return (
    <div className="grid gap-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium tracking-[0.16em] text-brand uppercase">Your clinics</p>
          <h1 className="mt-2 font-[family-name:var(--font-display)] text-4xl font-semibold tracking-tight">What needs attention</h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-foreground/75">
            Test data only. {prettyDate(report.period.from)} to {prettyDate(report.period.to)}. Counts are synthetic demonstration records for{" "}
            {report.scope.facilities.map((facility) => facility.name).join(", ") || "your assigned clinics"}. They are not official health statistics. A zero means nothing was recorded in these dates.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/assistant" className="rounded-full bg-[#08382b] px-4 py-2 text-sm font-medium text-white">
            Ask AfriCare
          </Link>
          <Link href="/patients" className="rounded-full border border-border bg-white px-4 py-2 text-sm font-medium">
            Medical records
          </Link>
          {canOpenResearch ? (
            <Link href="/research" className="rounded-full border border-border bg-white px-4 py-2 text-sm font-medium">
              Prediction lab
            </Link>
          ) : null}
          {report.surveillance ? (
            <Link href="/surveillance" className="rounded-full border border-border bg-white px-4 py-2 text-sm font-medium">
              Review signals
            </Link>
          ) : null}
        </div>
      </div>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" aria-label="Summary">
        {report.executive?.patients ? (
          <Stat
            title="Patients on the register"
            scope="All time"
            value={report.executive.patients.registeredTotal}
            hint={`${report.executive.patients.registeredInPeriod} were registered in the selected dates. This card is everyone on the register, including earlier dates.`}
          />
        ) : null}
        {visits != null ? (
          <Stat title="Visits" scope="Selected dates" value={visits} hint="Encounters written between the dates above." />
        ) : null}
        {report.ncd ? (
          <Stat title="Saved risk estimates" scope="Selected dates" value={report.ncd.assessmentsInPeriod} hint="Model results saved in the selected dates. This is not a count of sick patients." />
        ) : null}
        {activeSignals != null ? (
          <Stat title="Signals to review" scope="Selected dates" value={activeSignals} hint="Provisional signals recorded in these dates. An alert stored on another day is not included. Not a confirmed outbreak." />
        ) : null}
      </section>

      <form onSubmit={onFilter} className="grid gap-3 rounded-3xl border border-border bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-3">
        <p className="text-sm font-medium sm:col-span-2 lg:col-span-3">Dates, district, clinic, and surveillance filters</p>
        <label className="grid gap-1 text-sm">
          From
          <input className="rounded-lg border border-border px-3 py-2" type="date" value={from} onChange={(event) => setFrom(event.target.value)} required />
        </label>
        <label className="grid gap-1 text-sm">
          To
          <input className="rounded-lg border border-border px-3 py-2" type="date" value={to} onChange={(event) => setTo(event.target.value)} required />
        </label>
        <label className="grid gap-1 text-sm">
          District
          <select
            className="rounded-lg border border-border px-3 py-2"
            value={districtId}
            onChange={(event) => {
              const nextDistrict = event.target.value;
              setDistrictId(nextDistrict);
              if (nextDistrict && facilityId) {
                const selected = facilities.find((facility) => facility.id === facilityId);
                if (selected?.districtId && selected.districtId !== nextDistrict) {
                  setFacilityId("");
                }
              }
            }}
          >
            <option value="">All assigned districts</option>
            {districtOptions.map((district) => (
              <option key={district.id} value={district.id}>
                {district.name}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-sm">
          Facility
          <select className="rounded-lg border border-border px-3 py-2" value={facilityId} onChange={(event) => setFacilityId(event.target.value)}>
            <option value="">{districtId ? "Clinics in this district" : "Assigned facilities"}</option>
            {facilityOptions.map((facility) => (
              <option key={facility.id} value={facility.id}>
                {facility.name}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-sm">
          Surveillance disease
          <select className="rounded-lg border border-border px-3 py-2" value={disease} onChange={(event) => setDisease(event.target.value)}>
            <option value="">Cholera and typhoid</option>
            <option value="CHOLERA">Cholera</option>
            <option value="TYPHOID">Typhoid</option>
          </select>
        </label>
        <label className="grid gap-1 text-sm">
          Alert status
          <select className="rounded-lg border border-border px-3 py-2" value={alertStatus} onChange={(event) => setAlertStatus(event.target.value)}>
            <option value="">All statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="ACKNOWLEDGED">Acknowledged</option>
            <option value="RESOLVED">Resolved</option>
            <option value="DISMISSED">Dismissed</option>
          </select>
        </label>
        <div className="flex items-end gap-3">
          <button className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white" type="submit" disabled={loading}>
            {loading ? "Loading…" : "Apply filters"}
          </button>
          <a className="text-sm text-brand underline" href={`/api/v1/dashboard/export?${exportParams.toString()}`}>
            Export counts
          </a>
        </div>
      </form>
      {error ? <p className="text-sm text-red-700" role="alert">{error}</p> : null}
      {!hasSections && !report.analytics ? (
        <p className="rounded-2xl border border-border p-4 text-sm">No dashboard sections are available for this account.</p>
      ) : null}

      {report.analytics ? (
        <section className="grid gap-4 lg:grid-cols-2" aria-labelledby="analytics-heading">
          <div className="lg:col-span-2">
            <h2 id="analytics-heading" className="font-[family-name:var(--font-display)] text-2xl font-semibold">Clinic activity in these dates</h2>
          </div>
          <div className="lg:col-span-2">
            <MonthlyActivity
              title="Registrations, visits, laboratory results, and medicines"
              series={[
                ...(report.analytics.registrations ? [{ name: "Registrations", color: seriesColors.registrations, points: report.analytics.registrations.map((row) => ({ month: row.month, value: row.count })) }] : []),
                ...(report.analytics.visits ? [{ name: "Visits", color: seriesColors.visits, points: report.analytics.visits.map((row) => ({ month: row.month, value: row.count })) }] : []),
                ...(report.analytics.laboratories ? [{ name: "Laboratory results", color: seriesColors.laboratories, points: report.analytics.laboratories.map((row) => ({ month: row.month, value: row.count })) }] : []),
                ...(report.analytics.medications ? [{ name: "Medicines", color: seriesColors.medications, points: report.analytics.medications.map((row) => ({ month: row.month, value: row.count })) }] : []),
              ]}
            />
          </div>
          {report.analytics.diagnosisMonths ? (
            <MonthlyActivity
              title="Diagnoses by month"
              series={[{ name: "Diagnoses", color: seriesColors.diagnoses, points: report.analytics.diagnosisMonths.map((row) => ({ month: row.month, value: row.count })) }]}
            />
          ) : null}
          {report.analytics.diagnoses ? (
            <RankedBars
              title="Most frequently recorded diagnoses"
              caption="The first eight names are shown. The count beside each name is the stored total for these dates."
              initialCount={8}
              rows={report.analytics.diagnoses.map((row) => ({ label: row.name, value: row.count }))}
            />
          ) : null}
          {report.clinical?.dataQuality ? <CompletenessSummary items={report.clinical.dataQuality.items} /> : null}
        </section>
      ) : null}

      {report.surveillance ? (
        <section className="grid gap-4 lg:grid-cols-2" aria-labelledby="surveillance-heading">
          <div className="lg:col-span-2">
            <h2 id="surveillance-heading" className="font-[family-name:var(--font-display)] text-2xl font-semibold">Cholera and typhoid</h2>
            <p className="mt-1 max-w-3xl text-sm leading-relaxed text-foreground/70">{report.surveillance.signalLabel} Counts are recorded rows, not cases per population. An alert is not a confirmed outbreak.</p>
          </div>
          <RankedBars
            title="Eligible and recorded cases"
            caption="Eligible counts leave discarded cases out. Recorded counts keep every stored case."
            rows={report.surveillance.byDisease.flatMap((row) => [
              { label: `${plainDisease(row.disease)} eligible`, value: row.eligibleCount },
              { label: `${plainDisease(row.disease)} recorded`, value: row.recordedCount },
            ])}
          />
          <MonthlyActivity
            title="Eligible cases by month"
            series={["CHOLERA", "TYPHOID"].map((disease) => ({
              name: plainDisease(disease),
              color: disease === "CHOLERA" ? seriesColors.cholera : seriesColors.typhoid,
              points: report.surveillance?.trends.filter((row) => row.disease === disease).map((row) => ({ month: row.month, value: row.eligibleCount })) ?? [],
            }))}
          />
          <RankedBars
            title="Eligible cases by district"
            caption="Discarded cases are excluded. These are stored counts, not population rates."
            empty="No surveillance cases were stored in these dates."
            rows={report.surveillance.byArea.map((row) => ({
              label: `${plainDisease(row.disease)} · ${row.district}`,
              value: row.eligibleCount,
              note: `${row.recordedCount} recorded`,
            }))}
          />
          <StatusSplit
            title="Alerts by status"
            caption="Alerts are counted by the date the rule recorded them. An alert stored outside these dates is not shown. An alert is not a confirmed outbreak."
            rows={[
              { label: "Active", value: report.surveillance.alerts.ACTIVE, color: seriesColors.cholera },
              { label: "Acknowledged", value: report.surveillance.alerts.ACKNOWLEDGED, color: seriesColors.visits },
              { label: "Resolved", value: report.surveillance.alerts.RESOLVED, color: seriesColors.laboratories },
              { label: "Dismissed", value: report.surveillance.alerts.DISMISSED, color: seriesColors.medications },
            ]}
          />
          <ul className="grid gap-2 text-sm lg:col-span-2">
            {report.surveillance.alerts.recent.length === 0 ? <li className="text-foreground/70">No alerts in this period for the selected status.</li> : report.surveillance.alerts.recent.map((alert) => (
              <li key={alert.id} className="rounded-xl border border-border bg-white p-3">
                <Link className="font-medium text-brand" href={`/surveillance/alerts/${alert.id}`}>Review {plainDisease(alert.disease)} in {alert.area}</Link>
                <p className="mt-1 text-foreground/70">{alert.observedCaseCount} cases recorded, threshold {alert.thresholdValue}. Status: {alert.status.toLowerCase()}. {alert.signalLabel}</p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {report.clinical ? (
        <section className="grid gap-4" aria-labelledby="clinical-heading">
          <div>
            <h2 id="clinical-heading" className="font-[family-name:var(--font-display)] text-2xl font-semibold">Clinic activity</h2>
            <p className="mt-1 text-sm text-foreground/70">What was written on the charts in this period.</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-3">
            {report.clinical.vitalSignRecords ? <Stat title="Vital signs" scope="Selected dates" value={report.clinical.vitalSignRecords.recordedInPeriod} hint="Measurements saved with a visit in the selected dates." /> : null}
            {report.clinical.diagnoses ? <Stat title="Diagnoses" scope="Selected dates" value={report.clinical.diagnoses.recordedInPeriod} hint="Diagnosis rows recorded in the selected dates." /> : null}
            {report.clinical.laboratoryResults ? <Stat title="Laboratory results" scope="Selected dates" value={report.clinical.laboratoryResults.recordedInPeriod} hint="Results filed against a visit in the selected dates." /> : null}
          </div>
          {report.executive?.facilityActivity ? (
            <RankedBars
              title="Visits by clinic"
              caption="Each bar is the number of visits at that clinic."
              rows={report.executive.facilityActivity.map((row) => ({
                label: row.facility.name,
                value: row.encounterCount,
              }))}
            />
          ) : null}
          <div className="rounded-3xl border border-border bg-white/80 p-5">
            <h3 className="font-medium">Latest visits</h3>
            {report.clinical.encounters && report.clinical.encounters.recent.length === 0 ? (
              <p className="mt-2 text-sm text-foreground/70">No visits in these dates.</p>
            ) : null}
            <ul className="mt-3 grid gap-2">
              {report.clinical.encounters?.recent.map((row) => (
                <li key={row.id}>
                  <Link href={`/encounters/${row.id}`} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border px-4 py-3 text-sm hover:bg-brand-muted/40">
                    <span className="font-medium">{row.encounterType.replaceAll("_", " ")}</span>
                    <span className="text-foreground/70">{prettyDate(row.encounterAt.slice(0, 10))} · {row.status.replaceAll("_", " ")} · {row.facilityName}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>
      ) : null}

      {report.clinical?.dataQuality ? (
        <section className="grid gap-4" aria-labelledby="quality-heading">
          <div>
            <h2 id="quality-heading" className="font-[family-name:var(--font-display)] text-2xl font-semibold">Record completeness</h2>
            <p className="mt-1 max-w-3xl text-sm leading-relaxed text-foreground/70">{report.clinical.dataQuality.meaning}</p>
            <Link href="/data-quality" className="mt-2 inline-block text-sm text-brand hover:underline">Open the review centre</Link>
          </div>
          <p className="text-sm text-foreground/70">The completeness chart above compares checked rows with incomplete rows. This list is not repeated as separate totals.</p>
        </section>
      ) : null}

      {report.ncd ? (
        <section className="grid gap-4" aria-labelledby="ncd-heading">
          <div>
            <h2 id="ncd-heading" className="font-[family-name:var(--font-display)] text-2xl font-semibold">NCD risk estimates</h2>
            <p className="mt-1 max-w-3xl text-sm leading-relaxed text-foreground/70">
              Diabetes, hypertension, and heart-disease results are model estimates. They are not diagnoses. An ordinary chart usually cannot be scored until the research questions are present.
            </p>
          </div>
          {report.ncd.assessmentsInPeriod === 0 ? (
            <p className="rounded-2xl border border-border bg-white px-4 py-3 text-sm">No saved estimates in these dates. Open a patient chart to request one. A missing-features message means the model was not called.</p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {report.ncd.storedClassifications.map((row) => (
                <article key={`${row.disease}-${row.modelId}-${row.classification}`} className="rounded-3xl border border-border bg-white p-5">
                  <p className="text-sm text-foreground/60">{plainDisease(row.disease)}</p>
                  <p className="mt-1 font-[family-name:var(--font-display)] text-3xl font-semibold">{row.classification}</p>
                  <p className="mt-2 text-sm text-foreground/70">{row.count} saved {row.count === 1 ? "result" : "results"} from {row.modelId}</p>
                </article>
              ))}
            </div>
          )}
          <RankedBars
            title="Estimates by disease"
            caption="How many saved assessments name each disease."
            empty="No saved estimates in these dates."
            rows={report.ncd.byDisease.map((row) => ({ label: plainDisease(row.disease), value: row.assessmentCount }))}
          />
          <details className="rounded-2xl border border-border bg-white/80 p-4">
            <summary className="cursor-pointer text-sm font-medium">How a prediction is produced</summary>
            <div className="mt-4">
              <NcdPredictionFlow />
            </div>
          </details>
        </section>
      ) : null}

    </div>
  );
}
