"use client";

import { useCallback, useEffect, useState, useTransition } from "react";
import { useForm } from "react-hook-form";

export type AllergyDto = {
  id: string;
  patientId: string;
  allergen: string;
  reaction: string | null;
  severity: "MILD" | "MODERATE" | "SEVERE" | "UNKNOWN";
  status: "ACTIVE" | "RESOLVED" | "ENTERED_IN_ERROR";
  recordedAt: string;
  notes: string | null;
  recordedBy: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  } | null;
};

type FormValues = {
  allergen: string;
  reaction: string;
  severity: AllergyDto["severity"];
  status: AllergyDto["status"];
  notes: string;
};

function formatLabel(value: string) {
  return value.replaceAll("_", " ");
}

export function PatientAllergySection({
  patientId,
  canRead,
  canCreate,
  canUpdate,
  patientActive,
}: {
  patientId: string;
  canRead: boolean;
  canCreate: boolean;
  canUpdate: boolean;
  patientActive: boolean;
}) {
  const [items, setItems] = useState<AllergyDto[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const { register, handleSubmit, reset } = useForm<FormValues>({
    defaultValues: {
      allergen: "",
      reaction: "",
      severity: "UNKNOWN",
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
        `/api/v1/patients/${patientId}/allergies?pageSize=50`,
      );
      const body = (await response.json()) as {
        message?: string;
        items?: AllergyDto[];
      };
      if (!response.ok) {
        setError(body.message ?? "Unable to load allergies.");
        return;
      }
      setItems(body.items ?? []);
    });
  }, [canRead, patientId]);

  useEffect(() => {
    load();
  }, [load]);

  const onSubmit = handleSubmit((values) => {
    setError(null);
    startTransition(async () => {
      const response = await fetch(`/api/v1/patients/${patientId}/allergies`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          allergen: values.allergen,
          reaction: values.reaction || undefined,
          severity: values.severity,
          status: values.status,
          notes: values.notes || undefined,
        }),
      });
      const body = (await response.json()) as { message?: string };
      if (!response.ok) {
        setError(body.message ?? "Unable to save allergy.");
        return;
      }
      setShowForm(false);
      reset({
        allergen: "",
        reaction: "",
        severity: "UNKNOWN",
        status: "ACTIVE",
        notes: "",
      });
      load();
    });
  });

  function updateStatus(id: string, status: AllergyDto["status"]) {
    setError(null);
    startTransition(async () => {
      const response = await fetch(`/api/v1/allergies/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      const body = (await response.json()) as { message?: string };
      if (!response.ok) {
        setError(body.message ?? "Unable to update allergy.");
        return;
      }
      load();
    });
  }

  if (!canRead) {
    return (
      <section
        id="allergies"
        className="scroll-mt-24 rounded-2xl border border-border bg-surface/90 p-6"
      >
        <h3 className="text-lg font-medium">Allergies</h3>
        <p className="mt-2 text-sm text-foreground/70">
          You do not have permission to view allergies.
        </p>
      </section>
    );
  }

  const active = items.filter((i) => i.status === "ACTIVE");
  const historical = items.filter((i) => i.status !== "ACTIVE");

  return (
    <section
      id="allergies"
      className="scroll-mt-24 rounded-2xl border border-border bg-surface/90 p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-medium">Allergies</h3>
          <p className="text-sm text-foreground/70">
            Patient-level clinical safety history
          </p>
        </div>
        {canCreate && patientActive ? (
          <button
            type="button"
            className="rounded-lg bg-brand px-3 py-2 text-sm font-medium text-white hover:opacity-90"
            onClick={() => setShowForm((v) => !v)}
            disabled={pending}
          >
            {showForm ? "Close form" : "+ Add allergy"}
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
            <label className="mb-1 block text-sm font-medium" htmlFor="allergen">
              Allergen
            </label>
            <input
              id="allergen"
              className={fieldClass}
              disabled={pending}
              required
              {...register("allergen")}
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium" htmlFor="reaction">
              Reaction
            </label>
            <input
              id="reaction"
              className={fieldClass}
              disabled={pending}
              {...register("reaction")}
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium" htmlFor="severity">
              Severity
            </label>
            <select
              id="severity"
              className={fieldClass}
              disabled={pending}
              {...register("severity")}
            >
              <option value="UNKNOWN">Unknown</option>
              <option value="MILD">Mild</option>
              <option value="MODERATE">Moderate</option>
              <option value="SEVERE">Severe</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium" htmlFor="allergyStatus">
              Status
            </label>
            <select
              id="allergyStatus"
              className={fieldClass}
              disabled={pending}
              {...register("status")}
            >
              <option value="ACTIVE">Active</option>
              <option value="RESOLVED">Resolved</option>
              <option value="ENTERED_IN_ERROR">Entered in error</option>
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-sm font-medium" htmlFor="allergyNotes">
              Notes
            </label>
            <textarea
              id="allergyNotes"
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
              {pending ? "Saving…" : "Save allergy"}
            </button>
          </div>
        </form>
      ) : null}

      <div className="mt-4 space-y-4">
        <div>
          <h4 className="text-sm font-medium text-foreground/70">Active allergies</h4>
          {active.length === 0 ? (
            <p className="mt-2 text-sm text-foreground/60">No active allergies recorded.</p>
          ) : (
            <ul className="mt-2 space-y-2">
              {active.map((item) => (
                <li
                  key={item.id}
                  className="rounded-lg border border-border/70 px-3 py-3 text-sm"
                >
                  <p className="font-medium">{item.allergen}</p>
                  <p className="mt-1 text-foreground/70">
                    {formatLabel(item.severity)}
                    {item.reaction ? ` · ${item.reaction}` : ""}
                  </p>
                  {canUpdate ? (
                    <div className="mt-2 flex flex-wrap gap-2">
                      <button
                        type="button"
                        className="rounded border border-border bg-white px-2 py-1 text-xs"
                        onClick={() => updateStatus(item.id, "RESOLVED")}
                      >
                        Mark resolved
                      </button>
                      <button
                        type="button"
                        className="rounded border border-border bg-white px-2 py-1 text-xs"
                        onClick={() => updateStatus(item.id, "ENTERED_IN_ERROR")}
                      >
                        Entered in error
                      </button>
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div>
          <h4 className="text-sm font-medium text-foreground/70">
            Historical / inactive
          </h4>
          {historical.length === 0 ? (
            <p className="mt-2 text-sm text-foreground/60">No historical allergies.</p>
          ) : (
            <ul className="mt-2 space-y-2">
              {historical.map((item) => (
                <li
                  key={item.id}
                  className="rounded-lg border border-border/50 px-3 py-3 text-sm text-foreground/75"
                >
                  <p className="font-medium">
                    {item.allergen} · {formatLabel(item.status)}
                  </p>
                  <p className="mt-1">
                    {formatLabel(item.severity)}
                    {item.reaction ? ` · ${item.reaction}` : ""}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
