"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";

import { EncounterWorkspaceNav } from "@/components/clinical/clinical-record-overview";
import { EncounterDiagnosisSection } from "@/components/clinical/diagnosis-ui";
import { EncounterLaboratorySection } from "@/components/clinical/laboratory-ui";
import { EncounterMedicationSection } from "@/components/clinical/medication-ui";
import { EncounterVitalSection } from "@/components/vitals/vital-sign-ui";

type EncounterDetail = {
  id: string;
  patientId: string;
  encounterType: "OUTPATIENT" | "INPATIENT" | "EMERGENCY" | "FOLLOW_UP" | "OTHER";
  encounterAt: string;
  chiefComplaint: string | null;
  clinicalNotes: string | null;
  status: "SCHEDULED" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";
  createdAt: string;
  updatedAt: string;
  facility: { id: string; code: string; name: string };
  attendingUser: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  } | null;
  createdBy: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  } | null;
  patient: {
    id: string;
    firstName: string;
    middleName: string | null;
    surname: string;
    dateOfBirth: string;
    sex: string;
    isActive: boolean;
  };
};

type FormValues = {
  encounterType: EncounterDetail["encounterType"];
  encounterAt: string;
  chiefComplaint: string;
  clinicalNotes: string;
};

function toLocalInputValue(iso: string) {
  const date = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function formatType(value: string) {
  return value.replaceAll("_", " ");
}

export function EncounterDetailView({
  initialEncounter,
  canUpdate,
  canReadVitals = false,
  canCreateVitals = false,
  canReadDiagnoses = false,
  canCreateDiagnoses = false,
  canReadMedications = false,
  canCreateMedications = false,
  canReadLabs = false,
  canCreateLabs = false,
}: {
  initialEncounter: EncounterDetail;
  canUpdate: boolean;
  canReadVitals?: boolean;
  canCreateVitals?: boolean;
  canReadDiagnoses?: boolean;
  canCreateDiagnoses?: boolean;
  canReadMedications?: boolean;
  canCreateMedications?: boolean;
  canReadLabs?: boolean;
  canCreateLabs?: boolean;
}) {
  const router = useRouter();
  const [encounter, setEncounter] = useState(initialEncounter);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const isOpen =
    encounter.status === "SCHEDULED" || encounter.status === "IN_PROGRESS";
  const { register, handleSubmit, reset } = useForm<FormValues>({
    defaultValues: {
      encounterType: encounter.encounterType,
      encounterAt: toLocalInputValue(encounter.encounterAt),
      chiefComplaint: encounter.chiefComplaint ?? "",
      clinicalNotes: encounter.clinicalNotes ?? "",
    },
  });

  const fieldClass =
    "w-full rounded-lg border border-border bg-white px-3 py-2 text-sm outline-none ring-brand focus:ring-2";

  const patientName = `${encounter.patient.surname}, ${encounter.patient.firstName}${
    encounter.patient.middleName ? ` ${encounter.patient.middleName}` : ""
  }`;

  const onSave = handleSubmit((values) => {
    setError(null);
    startTransition(async () => {
      const response = await fetch(`/api/v1/encounters/${encounter.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          encounterType: values.encounterType,
          encounterAt: new Date(values.encounterAt).toISOString(),
          chiefComplaint: values.chiefComplaint || null,
          clinicalNotes: values.clinicalNotes || null,
        }),
      });
      const body = (await response.json()) as {
        message?: string;
        encounter?: EncounterDetail;
      };
      if (!response.ok) {
        setError(body.message ?? "Unable to update encounter.");
        return;
      }
      setEncounter(body.encounter!);
      reset({
        encounterType: body.encounter!.encounterType,
        encounterAt: toLocalInputValue(body.encounter!.encounterAt),
        chiefComplaint: body.encounter!.chiefComplaint ?? "",
        clinicalNotes: body.encounter!.clinicalNotes ?? "",
      });
      setEditing(false);
      router.refresh();
    });
  });

  function runLifecycle(action: "complete" | "cancel") {
    setError(null);
    startTransition(async () => {
      const response = await fetch(`/api/v1/encounters/${encounter.id}/${action}`, {
        method: "POST",
      });
      const body = (await response.json()) as {
        message?: string;
        encounter?: EncounterDetail;
      };
      if (!response.ok) {
        setError(body.message ?? `Unable to ${action} encounter.`);
        return;
      }
      setEncounter(body.encounter!);
      setEditing(false);
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Encounter</h2>
          <p className="text-sm text-foreground/70">
            {formatType(encounter.encounterType)} · {formatType(encounter.status)} ·{" "}
            {encounter.facility.name}
          </p>
        </div>
        {canUpdate && isOpen ? (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="rounded-lg border border-border bg-white px-3 py-2 text-sm"
              onClick={() => setEditing((v) => !v)}
              disabled={pending}
            >
              {editing ? "Cancel edit" : "Edit"}
            </button>
            <button
              type="button"
              className="rounded-lg bg-brand px-3 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-60"
              onClick={() => runLifecycle("complete")}
              disabled={pending}
            >
              Complete
            </button>
            <button
              type="button"
              className="rounded-lg border border-border bg-white px-3 py-2 text-sm"
              onClick={() => runLifecycle("cancel")}
              disabled={pending}
            >
              Cancel encounter
            </button>
          </div>
        ) : null}
      </div>

      {error ? (
        <div
          className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800"
          role="alert"
        >
          {error}
        </div>
      ) : null}

      <EncounterWorkspaceNav
        links={[
          { href: `#patient`, label: "Patient" },
          { href: `#details`, label: "Details" },
          ...(canReadVitals ? [{ href: "#vitals", label: "Vitals" }] : []),
          ...(canReadDiagnoses ? [{ href: "#diagnoses", label: "Diagnoses" }] : []),
          ...(canReadMedications ? [{ href: "#medications", label: "Medications" }] : []),
          ...(canReadLabs ? [{ href: "#laboratory", label: "Laboratory" }] : []),
        ]}
      />

      <section
        id="patient"
        className="scroll-mt-24 rounded-2xl border border-border bg-surface/90 p-6"
      >
        <h3 className="text-lg font-medium">Patient</h3>
        <p className="mt-2 text-sm">
          <Link href={`/patients/${encounter.patient.id}`} className="text-brand hover:underline">
            View patient — {patientName}
          </Link>
          <span className="text-foreground/60">
            {" "}
            · DOB {encounter.patient.dateOfBirth} · {encounter.patient.sex}
          </span>
        </p>
      </section>

      {editing ? (
        <form onSubmit={onSave} className="grid gap-4 rounded-2xl border border-border bg-surface/90 p-6 sm:grid-cols-2">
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
          <div className="sm:col-span-2">
            <label className="mb-1 block text-sm font-medium" htmlFor="chiefComplaint">
              Chief complaint
            </label>
            <textarea
              id="chiefComplaint"
              rows={3}
              className={fieldClass}
              disabled={pending}
              {...register("chiefComplaint")}
            />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-sm font-medium" htmlFor="clinicalNotes">
              Clinical notes
            </label>
            <textarea
              id="clinicalNotes"
              rows={4}
              className={fieldClass}
              disabled={pending}
              {...register("clinicalNotes")}
            />
          </div>
          <div className="sm:col-span-2">
            <button
              type="submit"
              disabled={pending}
              className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-60"
            >
              {pending ? "Saving…" : "Save changes"}
            </button>
          </div>
        </form>
      ) : (
        <section
          id="details"
          className="scroll-mt-24 rounded-2xl border border-border bg-surface/90 p-6"
        >
          <h3 className="text-lg font-medium">Encounter details</h3>
          <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-foreground/60">Date &amp; time</dt>
              <dd className="font-medium">{new Date(encounter.encounterAt).toLocaleString()}</dd>
            </div>
            <div>
              <dt className="text-foreground/60">Status</dt>
              <dd className="font-medium">{formatType(encounter.status)}</dd>
            </div>
            <div>
              <dt className="text-foreground/60">Type</dt>
              <dd className="font-medium">{formatType(encounter.encounterType)}</dd>
            </div>
            <div>
              <dt className="text-foreground/60">Facility</dt>
              <dd className="font-medium">
                {encounter.facility.name} ({encounter.facility.code})
              </dd>
            </div>
            <div>
              <dt className="text-foreground/60">Attending</dt>
              <dd className="font-medium">
                {encounter.attendingUser
                  ? `${encounter.attendingUser.firstName} ${encounter.attendingUser.lastName}`
                  : "—"}
              </dd>
            </div>
            <div>
              <dt className="text-foreground/60">Created by</dt>
              <dd className="font-medium">
                {encounter.createdBy
                  ? `${encounter.createdBy.firstName} ${encounter.createdBy.lastName}`
                  : "—"}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-foreground/60">Chief complaint</dt>
              <dd className="font-medium whitespace-pre-wrap">
                {encounter.chiefComplaint ?? "—"}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-foreground/60">Clinical notes</dt>
              <dd className="font-medium whitespace-pre-wrap">
                {encounter.clinicalNotes ?? "—"}
              </dd>
            </div>
            <div>
              <dt className="text-foreground/60">Created</dt>
              <dd className="font-medium">{new Date(encounter.createdAt).toLocaleString()}</dd>
            </div>
            <div>
              <dt className="text-foreground/60">Updated</dt>
              <dd className="font-medium">{new Date(encounter.updatedAt).toLocaleString()}</dd>
            </div>
          </dl>
        </section>
      )}

      <EncounterVitalSection
        encounterId={encounter.id}
        canRead={canReadVitals}
        canCreate={canCreateVitals}
        encounterOpen={encounter.status !== "CANCELLED"}
      />

      <EncounterDiagnosisSection
        encounterId={encounter.id}
        canRead={canReadDiagnoses}
        canCreate={canCreateDiagnoses}
        encounterOpen={encounter.status !== "CANCELLED"}
      />

      <EncounterMedicationSection
        encounterId={encounter.id}
        canRead={canReadMedications}
        canCreate={canCreateMedications}
        encounterOpen={encounter.status !== "CANCELLED"}
      />

      <EncounterLaboratorySection
        encounterId={encounter.id}
        canRead={canReadLabs}
        canCreate={canCreateLabs}
        encounterOpen={encounter.status !== "CANCELLED"}
      />
    </div>
  );
}
