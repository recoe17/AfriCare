"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, useTransition } from "react";
import { useForm } from "react-hook-form";

export type LaboratoryResultDto = {
  id: string;
  patientId: string;
  encounterId: string;
  testName: string;
  testCode: string | null;
  numericValue: number | null;
  textualValue: string | null;
  unit: string | null;
  referenceRange: string | null;
  abnormalFlag: string;
  resultedAt: string;
  notes: string | null;
  recordedBy: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  } | null;
  facility: { id: string; code: string; name: string } | null;
};

type FormValues = {
  testName: string;
  testCode: string;
  numericValue: string;
  textualValue: string;
  unit: string;
  referenceRange: string;
  abnormalFlag: "NORMAL" | "LOW" | "HIGH" | "CRITICAL" | "UNKNOWN";
  resultedAt: string;
  notes: string;
};

function toLocalInputValue(date: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function formatResult(item: LaboratoryResultDto) {
  if (item.numericValue != null) {
    return `${item.numericValue}${item.unit ? ` ${item.unit}` : ""}`;
  }
  return item.textualValue ?? "—";
}

function formatLabel(value: string) {
  return value.replaceAll("_", " ");
}

export function LaboratoryResultHistory({
  items,
  emptyMessage = "No laboratory results recorded yet.",
  showEncounterLink = false,
  showPatientLink = false,
}: {
  items: LaboratoryResultDto[];
  emptyMessage?: string;
  showEncounterLink?: boolean;
  showPatientLink?: boolean;
}) {
  if (items.length === 0) {
    return <p className="text-sm text-foreground/60">{emptyMessage}</p>;
  }
  return (
    <ul className="space-y-3">
      {items.map((item) => (
        <li key={item.id} className="rounded-lg border border-border/70 px-3 py-3 text-sm">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="font-medium">{item.testName}</p>
            <p className="text-xs text-foreground/60">
              {new Date(item.resultedAt).toLocaleString()}
            </p>
          </div>
          <p className="mt-1">
            {formatResult(item)}
            {item.abnormalFlag !== "UNKNOWN"
              ? ` · ${formatLabel(item.abnormalFlag)}`
              : ""}
            {item.referenceRange ? ` · ref ${item.referenceRange}` : ""}
          </p>
          {item.testCode ? (
            <p className="mt-1 text-xs text-foreground/60">Code {item.testCode}</p>
          ) : null}
          {(showEncounterLink || showPatientLink) && (
            <p className="mt-2 flex flex-wrap gap-3">
              {showEncounterLink && item.encounterId ? (
                <Link
                  href={`/encounters/${item.encounterId}`}
                  className="text-xs text-brand hover:underline"
                >
                  View encounter
                </Link>
              ) : null}
              {showPatientLink && item.patientId ? (
                <Link
                  href={`/patients/${item.patientId}`}
                  className="text-xs text-brand hover:underline"
                >
                  View patient
                </Link>
              ) : null}
            </p>
          )}
        </li>
      ))}
    </ul>
  );
}

export function PatientLaboratoryList({
  patientId,
  canRead,
}: {
  patientId: string;
  canRead: boolean;
}) {
  const [items, setItems] = useState<LaboratoryResultDto[]>([]);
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
          `/api/v1/patients/${patientId}/laboratory-results?page=${nextPage}&pageSize=10`,
        );
        const body = (await response.json()) as {
          message?: string;
          items?: LaboratoryResultDto[];
          page?: number;
          totalPages?: number;
          total?: number;
        };
        if (!response.ok) {
          setError(body.message ?? "Unable to load laboratory results.");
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
        id="laboratory"
        className="scroll-mt-24 rounded-2xl border border-border bg-surface/90 p-6"
      >
        <h3 className="text-lg font-medium">Laboratory results</h3>
        <p className="mt-2 text-sm text-foreground/70">
          You do not have permission to view laboratory results.
        </p>
      </section>
    );
  }

  return (
    <section
      id="laboratory"
      className="scroll-mt-24 rounded-2xl border border-border bg-surface/90 p-6"
    >
      <div>
        <h3 className="text-lg font-medium">Laboratory results</h3>
        <p className="text-sm text-foreground/70">
          {total} recorded · newest first · no automatic interpretation
        </p>
      </div>
      {error ? (
        <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          {error}
        </div>
      ) : null}
      <div className="mt-4">
        <LaboratoryResultHistory
          items={items}
          emptyMessage={pending ? "Loading…" : "No laboratory results recorded yet."}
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

export function EncounterLaboratorySection({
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
  const [items, setItems] = useState<LaboratoryResultDto[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const { register, handleSubmit, reset } = useForm<FormValues>({
    defaultValues: {
      testName: "",
      testCode: "",
      numericValue: "",
      textualValue: "",
      unit: "",
      referenceRange: "",
      abnormalFlag: "UNKNOWN",
      resultedAt: toLocalInputValue(new Date()),
      notes: "",
    },
  });

  const fieldClass =
    "w-full rounded-lg border border-border bg-white px-3 py-2 text-sm outline-none ring-brand focus:ring-2";

  const load = useCallback(() => {
    if (!canRead) return;
    setError(null);
    startTransition(async () => {
      const response = await fetch(
        `/api/v1/encounters/${encounterId}/laboratory-results?pageSize=20`,
      );
      const body = (await response.json()) as {
        message?: string;
        items?: LaboratoryResultDto[];
      };
      if (!response.ok) {
        setError(body.message ?? "Unable to load laboratory results.");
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
    startTransition(async () => {
      const numeric =
        values.numericValue.trim() === "" ? undefined : Number(values.numericValue);
      const response = await fetch(
        `/api/v1/encounters/${encounterId}/laboratory-results`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            testName: values.testName,
            testCode: values.testCode || undefined,
            numericValue: numeric,
            textualValue: values.textualValue || undefined,
            unit: values.unit || undefined,
            referenceRange: values.referenceRange || undefined,
            abnormalFlag: values.abnormalFlag,
            resultedAt: new Date(values.resultedAt).toISOString(),
            notes: values.notes || undefined,
          }),
        },
      );
      const body = (await response.json()) as { message?: string };
      if (!response.ok) {
        setError(body.message ?? "Unable to save laboratory result.");
        return;
      }
      setShowForm(false);
      reset({
        testName: "",
        testCode: "",
        numericValue: "",
        textualValue: "",
        unit: "",
        referenceRange: "",
        abnormalFlag: "UNKNOWN",
        resultedAt: toLocalInputValue(new Date()),
        notes: "",
      });
      load();
    });
  });

  if (!canRead) {
    return (
      <section
        id="laboratory"
        className="scroll-mt-24 rounded-2xl border border-border bg-surface/90 p-6"
      >
        <h3 className="text-lg font-medium">Laboratory results</h3>
        <p className="mt-2 text-sm text-foreground/70">
          You do not have permission to view laboratory results.
        </p>
      </section>
    );
  }

  return (
    <section
      id="laboratory"
      className="scroll-mt-24 rounded-2xl border border-border bg-surface/90 p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-medium">Laboratory results</h3>
          <p className="text-sm text-foreground/70">
            Structured observations · immutable once recorded
          </p>
        </div>
        {canCreate && encounterOpen ? (
          <button
            type="button"
            className="rounded-lg bg-brand px-3 py-2 text-sm font-medium text-white hover:opacity-90"
            onClick={() => setShowForm((v) => !v)}
            disabled={pending}
          >
            {showForm ? "Close form" : "+ Add laboratory result"}
          </button>
        ) : null}
      </div>

      {error ? (
        <div
          className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800"
          role="alert"
        >
          {error}
        </div>
      ) : null}

      {showForm ? (
        <form onSubmit={onSubmit} className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="mb-1 block text-sm font-medium" htmlFor="testName">
              Test name
            </label>
            <input
              id="testName"
              className={fieldClass}
              disabled={pending}
              required
              {...register("testName")}
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium" htmlFor="testCode">
              Test code
            </label>
            <input
              id="testCode"
              className={fieldClass}
              disabled={pending}
              {...register("testCode")}
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium" htmlFor="resultedAt">
              Result date &amp; time
            </label>
            <input
              id="resultedAt"
              type="datetime-local"
              className={fieldClass}
              disabled={pending}
              required
              {...register("resultedAt")}
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium" htmlFor="numericValue">
              Numeric value
            </label>
            <input
              id="numericValue"
              type="number"
              step="any"
              className={fieldClass}
              disabled={pending}
              {...register("numericValue")}
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium" htmlFor="unit">
              Unit
            </label>
            <input id="unit" className={fieldClass} disabled={pending} {...register("unit")} />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-sm font-medium" htmlFor="textualValue">
              Textual result
            </label>
            <input
              id="textualValue"
              className={fieldClass}
              disabled={pending}
              {...register("textualValue")}
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium" htmlFor="referenceRange">
              Reference range
            </label>
            <input
              id="referenceRange"
              className={fieldClass}
              disabled={pending}
              {...register("referenceRange")}
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium" htmlFor="abnormalFlag">
              Abnormal flag
            </label>
            <select
              id="abnormalFlag"
              className={fieldClass}
              disabled={pending}
              {...register("abnormalFlag")}
            >
              <option value="UNKNOWN">Unknown</option>
              <option value="NORMAL">Normal</option>
              <option value="LOW">Low</option>
              <option value="HIGH">High</option>
              <option value="CRITICAL">Critical</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-sm font-medium" htmlFor="labNotes">
              Notes
            </label>
            <textarea
              id="labNotes"
              rows={3}
              className={fieldClass}
              disabled={pending}
              {...register("notes")}
            />
          </div>
          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={pending}
              className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-60"
            >
              {pending ? "Saving…" : "Save laboratory result"}
            </button>
          </div>
        </form>
      ) : null}

      <div className="mt-4">
        <LaboratoryResultHistory
          items={items}
          emptyMessage={
            pending && items.length === 0
              ? "Loading…"
              : "No laboratory results for this encounter yet."
          }
        />
      </div>
    </section>
  );
}
