"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, useTransition } from "react";
import { useForm } from "react-hook-form";

export type DiagnosisDto = {
  id: string;
  patientId: string;
  encounterId: string;
  diagnosisName: string;
  diagnosisCode: string | null;
  diagnosisType: string;
  diagnosedAt: string;
  notes: string | null;
  recordedBy: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  } | null;
  encounter: {
    id: string;
    facility: { id: string; code: string; name: string };
  };
};

type FormValues = {
  diagnosisName: string;
  diagnosisCode: string;
  diagnosisType: "PROVISIONAL" | "CONFIRMED" | "DIFFERENTIAL" | "HISTORY";
  diagnosedAt: string;
  notes: string;
};

function formatType(value: string) {
  return value.replaceAll("_", " ");
}

function todayIsoDate() {
  return new Date().toISOString().slice(0, 10);
}

export function DiagnosisHistory({
  items,
  emptyMessage = "No diagnoses recorded yet.",
  showEncounterLink = false,
}: {
  items: DiagnosisDto[];
  emptyMessage?: string;
  showEncounterLink?: boolean;
}) {
  if (items.length === 0) {
    return <p className="text-sm text-foreground/60">{emptyMessage}</p>;
  }
  return (
    <ul className="space-y-3">
      {items.map((item) => (
        <li key={item.id} className="rounded-lg border border-border/70 px-3 py-3 text-sm">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="font-medium">{item.diagnosisName}</p>
            <p className="text-xs text-foreground/60">{item.diagnosedAt}</p>
          </div>
          <p className="mt-1 text-foreground/70">
            {formatType(item.diagnosisType)}
            {item.diagnosisCode ? ` · ${item.diagnosisCode}` : ""}
            {item.recordedBy
              ? ` · ${item.recordedBy.firstName} ${item.recordedBy.lastName}`
              : ""}
          </p>
          {item.notes ? (
            <p className="mt-1 whitespace-pre-wrap text-foreground/65">{item.notes}</p>
          ) : null}
          {showEncounterLink && item.encounterId ? (
            <p className="mt-2">
              <Link
                href={`/encounters/${item.encounterId}`}
                className="text-xs text-brand hover:underline"
              >
                View encounter
              </Link>
            </p>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

export function PatientDiagnosisList({
  patientId,
  canRead,
}: {
  patientId: string;
  canRead: boolean;
}) {
  const [items, setItems] = useState<DiagnosisDto[]>([]);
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
          `/api/v1/patients/${patientId}/diagnoses?page=${nextPage}&pageSize=10`,
        );
        const body = (await response.json()) as {
          message?: string;
          items?: DiagnosisDto[];
          page?: number;
          totalPages?: number;
          total?: number;
        };
        if (!response.ok) {
          setError(body.message ?? "Unable to load diagnoses.");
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
        id="diagnoses"
        className="scroll-mt-24 rounded-2xl border border-border bg-surface/90 p-6"
      >
        <h3 className="text-lg font-medium">Diagnoses</h3>
        <p className="mt-2 text-sm text-foreground/70">
          You do not have permission to view diagnoses.
        </p>
      </section>
    );
  }

  return (
    <section
      id="diagnoses"
      className="scroll-mt-24 rounded-2xl border border-border bg-surface/90 p-6"
    >
      <div>
        <h3 className="text-lg font-medium">Diagnoses</h3>
        <p className="text-sm text-foreground/70">
          {total} recorded · newest first · clinician-entered only
        </p>
      </div>
      {error ? (
        <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          {error}
        </div>
      ) : null}
      <div className="mt-4">
        <DiagnosisHistory
          items={items}
          emptyMessage={pending ? "Loading…" : "No diagnoses recorded yet."}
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

export function EncounterDiagnosisSection({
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
  const [items, setItems] = useState<DiagnosisDto[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const { register, handleSubmit, reset } = useForm<FormValues>({
    defaultValues: {
      diagnosisName: "",
      diagnosisCode: "",
      diagnosisType: "PROVISIONAL",
      diagnosedAt: todayIsoDate(),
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
        `/api/v1/encounters/${encounterId}/diagnoses?pageSize=20`,
      );
      const body = (await response.json()) as {
        message?: string;
        items?: DiagnosisDto[];
      };
      if (!response.ok) {
        setError(body.message ?? "Unable to load diagnoses.");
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
      const response = await fetch(`/api/v1/encounters/${encounterId}/diagnoses`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          diagnosisName: values.diagnosisName,
          diagnosisCode: values.diagnosisCode || undefined,
          diagnosisType: values.diagnosisType,
          diagnosedAt: values.diagnosedAt,
          notes: values.notes || undefined,
        }),
      });
      const body = (await response.json()) as { message?: string };
      if (!response.ok) {
        setError(body.message ?? "Unable to save diagnosis.");
        return;
      }
      setShowForm(false);
      reset({
        diagnosisName: "",
        diagnosisCode: "",
        diagnosisType: "PROVISIONAL",
        diagnosedAt: todayIsoDate(),
        notes: "",
      });
      load();
    });
  });

  if (!canRead) {
    return (
      <section
        id="diagnoses"
        className="scroll-mt-24 rounded-2xl border border-border bg-surface/90 p-6"
      >
        <h3 className="text-lg font-medium">Diagnoses</h3>
        <p className="mt-2 text-sm text-foreground/70">
          You do not have permission to view diagnoses.
        </p>
      </section>
    );
  }

  return (
    <section
      id="diagnoses"
      className="scroll-mt-24 rounded-2xl border border-border bg-surface/90 p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-medium">Diagnoses</h3>
          <p className="text-sm text-foreground/70">
            Clinician-entered · not inferred from vitals or AI
          </p>
        </div>
        {canCreate && encounterOpen ? (
          <button
            type="button"
            className="rounded-lg bg-brand px-3 py-2 text-sm font-medium text-white hover:opacity-90"
            onClick={() => setShowForm((v) => !v)}
            disabled={pending}
          >
            {showForm ? "Close form" : "+ Add diagnosis"}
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
            <label className="mb-1 block text-sm font-medium" htmlFor="diagnosisName">
              Diagnosis / clinical description
            </label>
            <input
              id="diagnosisName"
              className={fieldClass}
              disabled={pending}
              required
              {...register("diagnosisName")}
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium" htmlFor="diagnosisCode">
              Diagnosis code (optional)
            </label>
            <input
              id="diagnosisCode"
              className={fieldClass}
              disabled={pending}
              {...register("diagnosisCode")}
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium" htmlFor="diagnosisType">
              Type
            </label>
            <select
              id="diagnosisType"
              className={fieldClass}
              disabled={pending}
              {...register("diagnosisType")}
            >
              <option value="PROVISIONAL">Provisional</option>
              <option value="CONFIRMED">Confirmed</option>
              <option value="DIFFERENTIAL">Differential</option>
              <option value="HISTORY">History</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium" htmlFor="diagnosedAt">
              Date
            </label>
            <input
              id="diagnosedAt"
              type="date"
              className={fieldClass}
              disabled={pending}
              required
              {...register("diagnosedAt")}
            />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-sm font-medium" htmlFor="diagnosisNotes">
              Notes (optional)
            </label>
            <textarea
              id="diagnosisNotes"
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
              {pending ? "Saving…" : "Save diagnosis"}
            </button>
          </div>
        </form>
      ) : null}

      <div className="mt-4">
        <DiagnosisHistory
          items={items}
          emptyMessage={
            pending && items.length === 0
              ? "Loading…"
              : "No diagnoses recorded for this encounter yet."
          }
        />
      </div>
    </section>
  );
}
