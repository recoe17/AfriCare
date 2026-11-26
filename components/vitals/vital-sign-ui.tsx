"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState, useTransition } from "react";
import { useForm, useWatch } from "react-hook-form";

import { CLINIC_PLACEHOLDERS } from "@/lib/demo/clinic-placeholders";
import { calculateBmi } from "@/lib/vitals/bmi";

export type VitalSignDto = {
  id: string;
  patientId: string;
  encounterId: string;
  recordedAt: string;
  systolicBp: number | null;
  diastolicBp: number | null;
  heartRate: number | null;
  respiratoryRate: number | null;
  temperatureC: number | null;
  oxygenSaturation: number | null;
  heightCm: number | null;
  weightKg: number | null;
  bmi: number | null;
  createdAt: string;
  recordedBy: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  } | null;
};

type FormValues = {
  recordedAt: string;
  systolicBp: string;
  diastolicBp: string;
  heartRate: string;
  respiratoryRate: string;
  temperatureC: string;
  oxygenSaturation: string;
  heightCm: string;
  weightKg: string;
};

function toLocalInputValue(date: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function parseOptionalNumber(value: string): number | undefined {
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  const num = Number(trimmed);
  return Number.isFinite(num) ? num : undefined;
}

function dash(value: number | null | undefined, suffix = "") {
  if (value == null) return "—";
  return `${value}${suffix}`;
}

export function formatVitalSummary(vital: VitalSignDto) {
  const bp =
    vital.systolicBp != null && vital.diastolicBp != null
      ? `BP ${vital.systolicBp}/${vital.diastolicBp}`
      : null;
  const parts = [
    bp,
    vital.heartRate != null ? `HR ${vital.heartRate}` : null,
    vital.respiratoryRate != null ? `RR ${vital.respiratoryRate}` : null,
    vital.oxygenSaturation != null ? `SpO₂ ${vital.oxygenSaturation}%` : null,
    vital.temperatureC != null ? `Temp ${vital.temperatureC}°C` : null,
  ].filter(Boolean);
  const body = [
    vital.weightKg != null ? `Weight ${vital.weightKg} kg` : null,
    vital.heightCm != null ? `Height ${vital.heightCm} cm` : null,
    vital.bmi != null ? `BMI ${vital.bmi}` : null,
  ].filter(Boolean);
  return { line1: parts.length ? parts.join(" | ") : "No core measurements", line2: body.join(" | ") };
}

export function VitalSignHistory({
  items,
  emptyMessage = "No vital-sign observations yet.",
  showEncounterLink = false,
}: {
  items: VitalSignDto[];
  emptyMessage?: string;
  showEncounterLink?: boolean;
}) {
  if (items.length === 0) {
    return <p className="text-sm text-foreground/60">{emptyMessage}</p>;
  }

  return (
    <ul className="space-y-3">
      {items.map((vital) => {
        const summary = formatVitalSummary(vital);
        return (
          <li
            key={vital.id}
            className="rounded-lg border border-border/70 px-3 py-3 text-sm"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="font-medium">{new Date(vital.recordedAt).toLocaleString()}</p>
              <p className="text-xs text-foreground/60">
                {vital.recordedBy
                  ? `${vital.recordedBy.firstName} ${vital.recordedBy.lastName}`
                  : "—"}
              </p>
            </div>
            <p className="mt-1">{summary.line1}</p>
            {summary.line2 ? (
              <p className="mt-0.5 text-foreground/70">{summary.line2}</p>
            ) : null}
            {showEncounterLink && vital.encounterId ? (
              <p className="mt-2">
                <Link
                  href={`/encounters/${vital.encounterId}`}
                  className="text-xs text-brand hover:underline"
                >
                  View encounter
                </Link>
              </p>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

export function PatientVitalList({
  patientId,
  canRead,
}: {
  patientId: string;
  canRead: boolean;
}) {
  const [items, setItems] = useState<VitalSignDto[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const load = useCallback(
    (nextPage: number) => {
      if (!canRead) return;
      setError(null);
      startTransition(async () => {
        const response = await fetch(
          `/api/v1/patients/${patientId}/vitals?page=${nextPage}&pageSize=10`,
        );
        const body = (await response.json()) as {
          message?: string;
          items?: VitalSignDto[];
          page?: number;
          totalPages?: number;
          total?: number;
        };
        if (!response.ok) {
          setError(body.message ?? "Unable to load vital signs.");
          return;
        }
        setItems(body.items ?? []);
        setPage(body.page ?? nextPage);
        setTotalPages(body.totalPages ?? 1);
        setTotal(body.total ?? 0);
      });
    },
    [canRead, patientId],
  );

  useEffect(() => {
    load(1);
  }, [load]);

  if (!canRead) {
    return (
      <section
        id="vitals"
        className="scroll-mt-24 rounded-2xl border border-border bg-surface/90 p-6"
      >
        <h3 className="text-lg font-medium">Vital signs</h3>
        <p className="mt-2 text-sm text-foreground/70">
          You do not have permission to view vital signs.
        </p>
      </section>
    );
  }

  return (
    <section
      id="vitals"
      className="scroll-mt-24 rounded-2xl border border-border bg-surface/90 p-6"
    >
      <div>
        <h3 className="text-lg font-medium">Vital signs</h3>
        <p className="text-sm text-foreground/70">
          {total} observation{total === 1 ? "" : "s"} · newest first
        </p>
        <p className="mt-1 text-xs text-foreground/55">
          Record new observations from an encounter. Historical values are not edited in place.
        </p>
      </div>

      {error ? (
        <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          {error}
        </div>
      ) : null}

      <div className="mt-4">
        <VitalSignHistory
          items={items}
          emptyMessage={pending ? "Loading…" : "No vital-sign observations yet."}
          showEncounterLink
        />
      </div>

      {totalPages > 1 ? (
        <div className="mt-4 flex items-center justify-between gap-3 text-sm">
          <button
            type="button"
            className="rounded-lg border border-border bg-white px-3 py-1.5 disabled:opacity-50"
            disabled={pending || page <= 1}
            onClick={() => load(page - 1)}
          >
            Previous
          </button>
          <span>
            Page {page} of {totalPages}
          </span>
          <button
            type="button"
            className="rounded-lg border border-border bg-white px-3 py-1.5 disabled:opacity-50"
            disabled={pending || page >= totalPages}
            onClick={() => load(page + 1)}
          >
            Next
          </button>
        </div>
      ) : null}
    </section>
  );
}

export function EncounterVitalSection({
  encounterId,
  canRead,
  canCreate,
  encounterOpen,
}: {
  encounterId: string;
  canRead: boolean;
  canCreate: boolean;
  encounterOpen: boolean;
}) {
  const [items, setItems] = useState<VitalSignDto[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [pending, startTransition] = useTransition();
  const { register, handleSubmit, control, reset } = useForm<FormValues>({
    defaultValues: {
      recordedAt: toLocalInputValue(new Date()),
      systolicBp: "",
      diastolicBp: "",
      heartRate: "",
      respiratoryRate: "",
      temperatureC: "",
      oxygenSaturation: "",
      heightCm: "",
      weightKg: "",
    },
  });

  const heightWatch = useWatch({ control, name: "heightCm" });
  const weightWatch = useWatch({ control, name: "weightKg" });
  const previewBmi = useMemo(
    () => calculateBmi(parseOptionalNumber(heightWatch ?? ""), parseOptionalNumber(weightWatch ?? "")),
    [heightWatch, weightWatch],
  );

  const fieldClass =
    "w-full rounded-lg border border-border bg-white px-3 py-2 text-sm outline-none ring-brand focus:ring-2";

  const load = useCallback(() => {
    if (!canRead) return;
    setError(null);
    startTransition(async () => {
      const response = await fetch(`/api/v1/encounters/${encounterId}/vitals?pageSize=20`);
      const body = (await response.json()) as {
        message?: string;
        items?: VitalSignDto[];
      };
      if (!response.ok) {
        setError(body.message ?? "Unable to load vital signs.");
        return;
      }
      setItems(body.items ?? []);
    });
  }, [canRead, encounterId]);

  useEffect(() => {
    load();
  }, [load]);

  const onSubmit = handleSubmit((values) => {
    setError(null);
    setWarnings([]);
    startTransition(async () => {
      const payload = {
        recordedAt: new Date(values.recordedAt).toISOString(),
        systolicBp: parseOptionalNumber(values.systolicBp),
        diastolicBp: parseOptionalNumber(values.diastolicBp),
        heartRate: parseOptionalNumber(values.heartRate),
        respiratoryRate: parseOptionalNumber(values.respiratoryRate),
        temperatureC: parseOptionalNumber(values.temperatureC),
        oxygenSaturation: parseOptionalNumber(values.oxygenSaturation),
        heightCm: parseOptionalNumber(values.heightCm),
        weightKg: parseOptionalNumber(values.weightKg),
      };
      const response = await fetch(`/api/v1/encounters/${encounterId}/vitals`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = (await response.json()) as {
        message?: string;
        vital?: VitalSignDto;
        warnings?: string[];
        details?: unknown;
      };
      if (!response.ok) {
        setError(body.message ?? "Unable to record vital signs.");
        return;
      }
      setWarnings(body.warnings ?? []);
      setShowForm(false);
      reset({
        recordedAt: toLocalInputValue(new Date()),
        systolicBp: "",
        diastolicBp: "",
        heartRate: "",
        respiratoryRate: "",
        temperatureC: "",
        oxygenSaturation: "",
        heightCm: "",
        weightKg: "",
      });
      load();
    });
  });

  if (!canRead) {
    return (
      <section
        id="vitals"
        className="scroll-mt-24 rounded-2xl border border-border bg-surface/90 p-6"
      >
        <h3 className="text-lg font-medium">Vital signs</h3>
        <p className="mt-2 text-sm text-foreground/70">
          You do not have permission to view vital signs.
        </p>
      </section>
    );
  }

  return (
    <section
      id="vitals"
      className="scroll-mt-24 rounded-2xl border border-border bg-surface/90 p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-medium">Vital signs</h3>
          <p className="text-sm text-foreground/70">
            Observations for this encounter · immutable once recorded
          </p>
        </div>
        {canCreate && encounterOpen ? (
          <button
            type="button"
            className="rounded-lg bg-brand px-3 py-2 text-sm font-medium text-white hover:opacity-90"
            onClick={() => setShowForm((v) => !v)}
            disabled={pending}
          >
            {showForm ? "Close form" : "+ Record vital signs"}
          </button>
        ) : null}
      </div>

      {error ? (
        <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">
          {error}
        </div>
      ) : null}

      {warnings.length > 0 ? (
        <div
          className="mt-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900"
          role="status"
        >
          <p className="font-medium">Recorded with clinical notes:</p>
          <ul className="mt-1 list-disc pl-5">
            {warnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        </div>
      ) : null}

      {showForm ? (
        <form onSubmit={onSubmit} className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="mb-1 block text-sm font-medium" htmlFor="recordedAt">
              Observation date &amp; time
            </label>
            <input
              id="recordedAt"
              type="datetime-local"
              className={fieldClass}
              disabled={pending}
              {...register("recordedAt")}
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium" htmlFor="systolicBp">
              Systolic BP (mmHg)
            </label>
            <input
              id="systolicBp"
              type="number"
              inputMode="numeric"
              className={fieldClass}
              placeholder={CLINIC_PLACEHOLDERS.systolicBp}
              disabled={pending}
              {...register("systolicBp")}
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium" htmlFor="diastolicBp">
              Diastolic BP (mmHg)
            </label>
            <input
              id="diastolicBp"
              type="number"
              inputMode="numeric"
              className={fieldClass}
              placeholder={CLINIC_PLACEHOLDERS.diastolicBp}
              disabled={pending}
              {...register("diastolicBp")}
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium" htmlFor="heartRate">
              Heart rate (bpm)
            </label>
            <input
              id="heartRate"
              type="number"
              inputMode="numeric"
              className={fieldClass}
              placeholder={CLINIC_PLACEHOLDERS.heartRate}
              disabled={pending}
              {...register("heartRate")}
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium" htmlFor="respiratoryRate">
              Respiratory rate (breaths/min)
            </label>
            <input
              id="respiratoryRate"
              type="number"
              inputMode="numeric"
              className={fieldClass}
              placeholder={CLINIC_PLACEHOLDERS.respiratoryRate}
              disabled={pending}
              {...register("respiratoryRate")}
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium" htmlFor="temperatureC">
              Temperature (°C)
            </label>
            <input
              id="temperatureC"
              type="number"
              inputMode="decimal"
              step="0.1"
              className={fieldClass}
              placeholder={CLINIC_PLACEHOLDERS.temperatureC}
              disabled={pending}
              {...register("temperatureC")}
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium" htmlFor="oxygenSaturation">
              Oxygen saturation (%)
            </label>
            <input
              id="oxygenSaturation"
              type="number"
              inputMode="decimal"
              step="0.1"
              className={fieldClass}
              placeholder={CLINIC_PLACEHOLDERS.oxygenSaturation}
              disabled={pending}
              {...register("oxygenSaturation")}
            />
          </div>

          <div>
            <label className="mb-1 block text-sm font-medium" htmlFor="heightCm">
              Height (cm)
            </label>
            <input
              id="heightCm"
              type="number"
              inputMode="decimal"
              step="0.1"
              className={fieldClass}
              placeholder={CLINIC_PLACEHOLDERS.heightCm}
              disabled={pending}
              {...register("heightCm")}
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium" htmlFor="weightKg">
              Weight (kg)
            </label>
            <input
              id="weightKg"
              type="number"
              inputMode="decimal"
              step="0.1"
              className={fieldClass}
              placeholder={CLINIC_PLACEHOLDERS.weightKg}
              disabled={pending}
              {...register("weightKg")}
            />
          </div>

          <div className="sm:col-span-2 rounded-lg border border-border/70 bg-brand-muted/40 px-3 py-3 text-sm">
            <p className="font-medium">BMI (calculated)</p>
            <p className="mt-1" aria-live="polite">
              {previewBmi != null ? `${previewBmi} kg/m²` : "Enter height and weight to preview BMI"}
            </p>
            <p className="mt-1 text-xs text-foreground/60">
              Server recalculates BMI on save. Client values are not trusted.
            </p>
          </div>

          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={pending}
              className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-60"
            >
              {pending ? "Recording…" : "Record vital signs"}
            </button>
          </div>
        </form>
      ) : null}

      <div className="mt-4">
        <VitalSignHistory
          items={items}
          emptyMessage={
            pending && items.length === 0
              ? "Loading…"
              : "No vital signs recorded for this encounter yet."
          }
        />
      </div>

      {/* Detail grid for latest observation clarity */}
      {items[0] ? (
        <dl className="mt-4 grid gap-2 border-t border-border/70 pt-4 text-xs text-foreground/70 sm:grid-cols-4">
          <div>
            <dt>Latest BP</dt>
            <dd className="font-medium text-foreground">
              {items[0].systolicBp != null && items[0].diastolicBp != null
                ? `${items[0].systolicBp}/${items[0].diastolicBp}`
                : "—"}
            </dd>
          </div>
          <div>
            <dt>Latest HR</dt>
            <dd className="font-medium text-foreground">{dash(items[0].heartRate, " bpm")}</dd>
          </div>
          <div>
            <dt>Latest SpO₂</dt>
            <dd className="font-medium text-foreground">
              {dash(items[0].oxygenSaturation, "%")}
            </dd>
          </div>
          <div>
            <dt>Latest BMI</dt>
            <dd className="font-medium text-foreground">{dash(items[0].bmi)}</dd>
          </div>
        </dl>
      ) : null}
    </section>
  );
}
