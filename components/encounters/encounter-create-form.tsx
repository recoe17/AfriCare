"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { useForm } from "react-hook-form";

import { CLINIC_PLACEHOLDERS } from "@/lib/demo/clinic-placeholders";

type Facility = { id: string; code: string; name: string; isPrimary: boolean };

type FormValues = {
  facilityId: string;
  encounterType: "OUTPATIENT" | "INPATIENT" | "EMERGENCY" | "FOLLOW_UP" | "OTHER";
  encounterAt: string;
  chiefComplaint: string;
  clinicalNotes: string;
  status: "SCHEDULED" | "IN_PROGRESS";
};

function toLocalInputValue(date: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function EncounterCreateForm({
  patientId,
  defaultFacilityId,
}: {
  patientId: string;
  defaultFacilityId: string;
}) {
  const router = useRouter();
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const { register, handleSubmit, setValue } = useForm<FormValues>({
    defaultValues: {
      facilityId: defaultFacilityId,
      encounterType: "OUTPATIENT",
      encounterAt: toLocalInputValue(new Date()),
      chiefComplaint: "",
      clinicalNotes: "",
      status: "IN_PROGRESS",
    },
  });

  useEffect(() => {
    void (async () => {
      const response = await fetch("/api/v1/facilities/mine");
      if (!response.ok) return;
      const body = (await response.json()) as {
        facilities: Facility[];
        primaryFacilityId: string | null;
      };
      setFacilities(body.facilities);
      const preferred =
        body.facilities.find((f) => f.id === defaultFacilityId)?.id ??
        body.primaryFacilityId ??
        body.facilities[0]?.id ??
        "";
      if (preferred) setValue("facilityId", preferred);
    })();
  }, [defaultFacilityId, setValue]);

  const fieldClass =
    "w-full rounded-lg border border-border bg-white px-3 py-2 text-sm outline-none ring-brand focus:ring-2";

  const onSubmit = handleSubmit((values) => {
    setError(null);
    startTransition(async () => {
      const response = await fetch(`/api/v1/patients/${patientId}/encounters`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          facilityId: values.facilityId,
          encounterType: values.encounterType,
          encounterAt: new Date(values.encounterAt).toISOString(),
          chiefComplaint: values.chiefComplaint || undefined,
          clinicalNotes: values.clinicalNotes || undefined,
          status: values.status,
        }),
      });
      const body = (await response.json()) as {
        message?: string;
        encounter?: { id: string };
      };
      if (!response.ok) {
        setError(body.message ?? "Unable to create encounter.");
        return;
      }
      router.push(`/encounters/${body.encounter!.id}`);
      router.refresh();
    });
  });

  return (
    <form onSubmit={onSubmit} className="grid gap-4 rounded-2xl border border-border bg-surface/90 p-6 sm:grid-cols-2">
      {error ? (
        <div className="sm:col-span-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          {error}
        </div>
      ) : null}

      <div>
        <label className="mb-1 block text-sm font-medium" htmlFor="facilityId">
          Facility
        </label>
        <select id="facilityId" className={fieldClass} disabled={pending} {...register("facilityId")}>
          {facilities.map((facility) => (
            <option key={facility.id} value={facility.id}>
              {facility.name} ({facility.code})
            </option>
          ))}
        </select>
      </div>

      <div>
        <label className="mb-1 block text-sm font-medium" htmlFor="encounterType">
          Encounter type
        </label>
        <select
          id="encounterType"
          className={fieldClass}
          disabled={pending}
          {...register("encounterType")}
        >
          <option value="OUTPATIENT">Outpatient</option>
          <option value="INPATIENT">Inpatient</option>
          <option value="EMERGENCY">Emergency</option>
          <option value="FOLLOW_UP">Follow-up</option>
          <option value="OTHER">Other</option>
        </select>
      </div>

      <div>
        <label className="mb-1 block text-sm font-medium" htmlFor="encounterAt">
          Encounter date &amp; time
        </label>
        <input
          id="encounterAt"
          type="datetime-local"
          className={fieldClass}
          disabled={pending}
          {...register("encounterAt")}
        />
      </div>

      <div>
        <label className="mb-1 block text-sm font-medium" htmlFor="status">
          Initial status
        </label>
        <select id="status" className={fieldClass} disabled={pending} {...register("status")}>
          <option value="IN_PROGRESS">In progress</option>
          <option value="SCHEDULED">Scheduled</option>
        </select>
      </div>

      <div className="sm:col-span-2">
        <label className="mb-1 block text-sm font-medium" htmlFor="chiefComplaint">
          Chief complaint / visit reason
        </label>
        <textarea
          id="chiefComplaint"
          rows={3}
          className={fieldClass}
          placeholder={CLINIC_PLACEHOLDERS.chiefComplaint}
          disabled={pending}
          {...register("chiefComplaint")}
        />
      </div>

      <div className="sm:col-span-2">
        <label className="mb-1 block text-sm font-medium" htmlFor="clinicalNotes">
          Clinical notes (optional)
        </label>
        <textarea
          id="clinicalNotes"
          rows={4}
          className={fieldClass}
          placeholder={CLINIC_PLACEHOLDERS.clinicalNotes}
          disabled={pending}
          {...register("clinicalNotes")}
        />
      </div>

      <div className="sm:col-span-2">
        <button
          type="submit"
          disabled={pending || facilities.length === 0}
          className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-60"
        >
          {pending ? "Creating…" : "Create encounter"}
        </button>
      </div>
    </form>
  );
}
