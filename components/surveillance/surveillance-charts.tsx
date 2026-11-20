"use client";

import { useEffect, useState } from "react";

import { MonthlyActivity, RankedBars, seriesColors, StatusSplit } from "@/components/charts/analytics";
import { diseasePresentationLabel } from "@/lib/presentation/disease-label";
import { SurveillanceAreaBoard, type AreaAlertRow, type AreaCaseFile } from "@/components/surveillance/area-board";

type SurveillanceReport = {
  signalLabel: string;
  byDisease: Array<{ disease: string; eligibleCount: number; recordedCount: number }>;
  byArea: Array<{ disease: string; district: string; province?: string; eligibleCount: number; recordedCount: number }>;
  trends: Array<{ month: string; disease: string; eligibleCount: number }>;
  alerts: { ACTIVE: number; ACKNOWLEDGED: number; RESOLVED: number; DISMISSED: number };
};

export function SurveillanceCharts({
  from,
  to,
  alerts = [],
  files = [],
}: {
  from: string;
  to: string;
  alerts?: AreaAlertRow[];
  files?: AreaCaseFile[];
}) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [report, setReport] = useState<SurveillanceReport | null>(null);

  useEffect(() => {
    const params = new URLSearchParams();
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    const controller = new AbortController();
    setLoading(true);
    setError("");
    fetch(`/api/v1/dashboard?${params.toString()}`, { signal: controller.signal })
      .then(async (response) => {
        const body = (await response.json()) as { surveillance?: SurveillanceReport; message?: string };
        if (!response.ok) throw new Error(body.message ?? "Surveillance counts could not be loaded.");
        setReport(body.surveillance ?? null);
      })
      .catch((reason: unknown) => {
        if (reason instanceof DOMException && reason.name === "AbortError") return;
        setReport(null);
        setError(reason instanceof Error ? reason.message : "Surveillance counts could not be loaded.");
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [from, to]);

  return (
    <section className="grid gap-4 rounded-2xl border border-border bg-white p-6" aria-labelledby="surveillance-charts">
      <div>
        <h2 id="surveillance-charts" className="text-xl font-semibold">Stored case counts</h2>
        <p className="mt-1 text-sm text-foreground/70">
          Charts use case report dates for case counts and alert detection dates for alert status totals, with the same clinic
          and district scope as the overview. Discarded cases stay out of the eligible count.
        </p>
      </div>
      {loading ? <p className="text-sm text-foreground/70">Loading stored counts…</p> : null}
      {error ? <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm">{error}</p> : null}
      {report ? (
        <div className="grid gap-4" id="surveillance-chart-grid">
          <p className="rounded-xl border border-border bg-amber-50 px-3 py-2 text-sm">
            {report.signalLabel} Threshold-triggered alerts are potential signals, not confirmed outbreaks.
          </p>
          <SurveillanceAreaBoard rows={report.byArea} alerts={alerts} files={files} />
          <RankedBars
            title="Eligible and recorded cases"
            caption="Eligible counts leave discarded cases out. Recorded counts keep every stored case. These are not population rates."
            rows={report.byDisease.flatMap((row) => [
              { label: `${diseasePresentationLabel(row.disease)} eligible`, value: row.eligibleCount },
              { label: `${diseasePresentationLabel(row.disease)} recorded`, value: row.recordedCount },
            ])}
          />
          <MonthlyActivity
            title="Eligible cases by month"
            series={["CHOLERA", "TYPHOID"].map((disease) => ({
              name: diseasePresentationLabel(disease),
              color: disease === "CHOLERA" ? seriesColors.cholera : seriesColors.typhoid,
              points: report.trends
                .filter((row) => row.disease === disease)
                .map((row) => ({ month: row.month, value: row.eligibleCount })),
            }))}
          />
          <RankedBars
            title="Eligible cases by district"
            caption="Only districts inside your assigned clinics are included. Discarded cases are excluded."
            empty="No eligible cases were stored in these dates."
            rows={report.byArea.map((row) => ({
              label: `${diseasePresentationLabel(row.disease)} · ${row.district}`,
              value: row.eligibleCount,
              note: `${row.recordedCount} recorded`,
            }))}
          />
          <StatusSplit
            title="Alerts by status"
            caption="Filtered by the date each alert was recorded (detectedAt). Active means the stored alert is still waiting for review. An alert is not a confirmed outbreak."
            rows={[
              { label: "Active", value: report.alerts.ACTIVE, color: seriesColors.cholera },
              { label: "Acknowledged", value: report.alerts.ACKNOWLEDGED, color: seriesColors.visits },
              { label: "Resolved", value: report.alerts.RESOLVED, color: seriesColors.laboratories },
              { label: "Dismissed", value: report.alerts.DISMISSED, color: seriesColors.medications },
            ]}
          />
        </div>
      ) : null}
      {!loading && !error && !report ? (
        <p className="text-sm">Surveillance counts are not available for this account.</p>
      ) : null}
    </section>
  );
}
