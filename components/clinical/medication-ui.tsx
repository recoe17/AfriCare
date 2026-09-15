"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, useTransition } from "react";
import { useForm } from "react-hook-form";

export type MedicationDto = {
  id: string;
  patientId: string;
  encounterId: string;
  medicationName: string;
  dosage: string | null;
  frequency: string | null;
  route: string | null;
  durationText: string | null;
  startDate: string | null;
  endDate: string | null;
  status: "ACTIVE" | "COMPLETED" | "STOPPED" | "CANCELLED";
  notes: string | null;
  prescribedBy: {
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
  medicationName: string;
  dosage: string;
  frequency: string;
  route: string;
  durationText: string;
  startDate: string;
  endDate: string;
  status: "ACTIVE" | "COMPLETED" | "STOPPED" | "CANCELLED";
  notes: string;
};

function formatType(value: string) {
  return value.replaceAll("_", " ");
}

function todayIsoDate() {
  return new Date().toISOString().slice(0, 10);
}

export function MedicationHistory({
  items,
  emptyMessage = "No medications recorded yet.",
  canUpdateStatus = false,
  onStatusChange,
  showEncounterLink = false,
}: {
  items: MedicationDto[];
  emptyMessage?: string;
  canUpdateStatus?: boolean;
  onStatusChange?: (id: string, status: MedicationDto["status"]) => void;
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
            <p className="font-medium">{item.medicationName}</p>
            <p className="text-xs font-medium text-foreground/70">{formatType(item.status)}</p>
          </div>
          <p className="mt-1 text-foreground/70">
            {[item.dosage, item.route, item.frequency, item.durationText]
              .filter(Boolean)
              .join(" · ") || "No dose details"}
          </p>
          <p className="mt-1 text-xs text-foreground/60">
            {item.startDate ?? "—"}
            {item.endDate ? ` → ${item.endDate}` : ""}
            {item.prescribedBy
              ? ` · ${item.prescribedBy.firstName} ${item.prescribedBy.lastName}`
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
          {canUpdateStatus && item.status === "ACTIVE" && onStatusChange ? (
            <div className="mt-2 flex flex-wrap gap-2">
              <button
                type="button"
                className="rounded border border-border bg-white px-2 py-1 text-xs"
                onClick={() => onStatusChange(item.id, "COMPLETED")}
              >
                Mark completed
              </button>
              <button
                type="button"
                className="rounded border border-border bg-white px-2 py-1 text-xs"
                onClick={() => onStatusChange(item.id, "STOPPED")}
              >
                Stop
              </button>
              <button
                type="button"
                className="rounded border border-border bg-white px-2 py-1 text-xs"
                onClick={() => onStatusChange(item.id, "CANCELLED")}
              >
                Cancel
              </button>
            </div>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

export function PatientMedicationList({
  patientId,
  canRead,
}: {
  patientId: string;
  canRead: boolean;
}) {
  const [items, setItems] = useState<MedicationDto[]>([]);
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
          `/api/v1/patients/${patientId}/medications?page=${nextPage}&pageSize=10`,
        );
        const body = (await response.json()) as {
          message?: string;
          items?: MedicationDto[];
          page?: number;
          totalPages?: number;
          total?: number;
        };
        if (!response.ok) {
          setError(body.message ?? "Unable to load medications.");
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
        id="medications"
        className="scroll-mt-24 rounded-2xl border border-border bg-surface/90 p-6"
      >
        <h3 className="text-lg font-medium">Medications</h3>
        <p className="mt-2 text-sm text-foreground/70">
          You do not have permission to view medications.
        </p>
      </section>
    );
  }

  return (
    <section
      id="medications"
      className="scroll-mt-24 rounded-2xl border border-border bg-surface/90 p-6"
    >
      <div>
        <h3 className="text-lg font-medium">Medications</h3>
        <p className="text-sm text-foreground/70">
          {total} recorded · newest first · clinical record (not pharmacy stock)
        </p>
      </div>
      {error ? (
        <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          {error}
        </div>
      ) : null}
      <div className="mt-4">
        <MedicationHistory
          items={items}
          emptyMessage={pending ? "Loading…" : "No medications recorded yet."}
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

export function EncounterMedicationSection({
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
  const [items, setItems] = useState<MedicationDto[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const { register, handleSubmit, reset } = useForm<FormValues>({
    defaultValues: {
      medicationName: "",
      dosage: "",
      frequency: "",
      route: "",
      durationText: "",
      startDate: todayIsoDate(),
      endDate: "",
      status: "ACTIVE",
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
        `/api/v1/encounters/${encounterId}/medications?pageSize=20`,
      );
      const body = (await response.json()) as {
        message?: string;
        items?: MedicationDto[];
      };
      if (!response.ok) {
        setError(body.message ?? "Unable to load medications.");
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
      const response = await fetch(`/api/v1/encounters/${encounterId}/medications`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          medicationName: values.medicationName,
          dosage: values.dosage || undefined,
          frequency: values.frequency || undefined,
          route: values.route || undefined,
          durationText: values.durationText || undefined,
          startDate: values.startDate || undefined,
          endDate: values.endDate || undefined,
          status: values.status,
          notes: values.notes || undefined,
        }),
      });
      const body = (await response.json()) as { message?: string };
      if (!response.ok) {
        setError(body.message ?? "Unable to save medication.");
        return;
      }
      setShowForm(false);
      reset({
        medicationName: "",
        dosage: "",
        frequency: "",
        route: "",
        durationText: "",
        startDate: todayIsoDate(),
        endDate: "",
        status: "ACTIVE",
        notes: "",
      });
      load();
    });
  });

  function changeStatus(id: string, status: MedicationDto["status"]) {
    setError(null);
    startTransition(async () => {
      const response = await fetch(`/api/v1/medications/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const body = (await response.json()) as { message?: string };
      if (!response.ok) {
        setError(body.message ?? "Unable to update medication status.");
        return;
      }
      load();
    });
  }

  if (!canRead) {
    return (
      <section
        id="medications"
        className="scroll-mt-24 rounded-2xl border border-border bg-surface/90 p-6"
      >
        <h3 className="text-lg font-medium">Medications</h3>
        <p className="mt-2 text-sm text-foreground/70">
          You do not have permission to view medications.
        </p>
      </section>
    );
  }

  return (
    <section
      id="medications"
      className="scroll-mt-24 rounded-2xl border border-border bg-surface/90 p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-medium">Medications</h3>
          <p className="text-sm text-foreground/70">
            Clinician-recorded · dose fields preserved historically
          </p>
        </div>
        {canCreate && encounterOpen ? (
          <button
            type="button"
            className="rounded-lg bg-brand px-3 py-2 text-sm font-medium text-white hover:opacity-90"
            onClick={() => setShowForm((v) => !v)}
            disabled={pending}
          >
            {showForm ? "Close form" : "+ Add medication"}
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
            <label className="mb-1 block text-sm font-medium" htmlFor="medicationName">
              Medication name
            </label>
            <input
              id="medicationName"
              className={fieldClass}
              disabled={pending}
              required
              {...register("medicationName")}
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium" htmlFor="dosage">
              Dose
            </label>
            <input id="dosage" className={fieldClass} disabled={pending} {...register("dosage")} />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium" htmlFor="route">
              Route
            </label>
            <input id="route" className={fieldClass} disabled={pending} {...register("route")} />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium" htmlFor="frequency">
              Frequency
            </label>
            <input
              id="frequency"
              className={fieldClass}
              disabled={pending}
              {...register("frequency")}
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium" htmlFor="durationText">
              Duration
            </label>
            <input
              id="durationText"
              className={fieldClass}
              disabled={pending}
              {...register("durationText")}
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium" htmlFor="startDate">
              Start date
            </label>
            <input
              id="startDate"
              type="date"
              className={fieldClass}
              disabled={pending}
              {...register("startDate")}
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium" htmlFor="endDate">
              End date
            </label>
            <input
              id="endDate"
              type="date"
              className={fieldClass}
              disabled={pending}
              {...register("endDate")}
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium" htmlFor="medStatus">
              Status
            </label>
            <select
              id="medStatus"
              className={fieldClass}
              disabled={pending}
              {...register("status")}
            >
              <option value="ACTIVE">Active</option>
              <option value="COMPLETED">Completed</option>
              <option value="STOPPED">Stopped</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-sm font-medium" htmlFor="medNotes">
              Instructions / notes
            </label>
            <textarea
              id="medNotes"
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
              {pending ? "Saving…" : "Save medication"}
            </button>
          </div>
        </form>
      ) : null}

      <div className="mt-4">
        <MedicationHistory
          items={items}
          canUpdateStatus={canCreate && encounterOpen}
          onStatusChange={changeStatus}
          emptyMessage={
            pending && items.length === 0
              ? "Loading…"
              : "No medications recorded for this encounter yet."
          }
        />
      </div>
    </section>
  );
}
