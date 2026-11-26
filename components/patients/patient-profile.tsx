"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";

import {
  ClinicalSectionNav,
  PatientClinicalOverview,
} from "@/components/clinical/clinical-record-overview";
import { PatientEncounterList } from "@/components/encounters/patient-encounter-list";
import { PatientVitalList } from "@/components/vitals/vital-sign-ui";
import { PatientDiagnosisList } from "@/components/clinical/diagnosis-ui";
import { PatientMedicationList } from "@/components/clinical/medication-ui";
import { PatientAllergySection } from "@/components/clinical/allergy-ui";
import { PatientLaboratoryList } from "@/components/clinical/laboratory-ui";
import { ResearchCodedForm } from "@/components/risk/research-coded-form";
import { PatientRiskSection } from "@/components/risk/patient-risk-section";
import { isDemoScorableChart } from "@/lib/risk/demo-scorable-chart";

type PatientDetail = {
  id: string;
  firstName: string;
  middleName: string | null;
  surname: string;
  dateOfBirth: string;
  sex: "MALE" | "FEMALE" | "OTHER" | "UNKNOWN";
  phone: string | null;
  email: string | null;
  addressLine: string | null;
  cityOrVillage: string | null;
  emergencyContactName: string | null;
  emergencyContactPhone: string | null;
  researchCodedFeatures?: unknown;
  researchCodedReady?: boolean;
  isActive: boolean;
  createdAt: string;
  registeredFacility: { id: string; code: string; name: string };
  createdBy: { id: string; firstName: string; lastName: string; email: string } | null;
  identifiers: Array<{
    id: string;
    identifierType: string;
    identifierValue: string;
    isPrimary: boolean;
    facility: { id: string; code: string; name: string } | null;
  }>;
};

type FormValues = {
  firstName: string;
  middleName: string;
  surname: string;
  dateOfBirth: string;
  sex: "MALE" | "FEMALE" | "OTHER" | "UNKNOWN";
  phone: string;
  email: string;
  addressLine: string;
  cityOrVillage: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
};

export function PatientProfile({
  initialPatient,
  canUpdate,
  canReadEncounters = false,
  canCreateEncounters = false,
  canReadVitals = false,
  canReadDiagnoses = false,
  canReadMedications = false,
  canReadAllergies = false,
  canCreateAllergies = false,
  canUpdateAllergies = false,
  canReadLabs = false,
  canReadRisk = false,
  canCreateRisk = false,
}: {
  initialPatient: PatientDetail;
  canUpdate: boolean;
  canReadEncounters?: boolean;
  canCreateEncounters?: boolean;
  canReadVitals?: boolean;
  canReadDiagnoses?: boolean;
  canReadMedications?: boolean;
  canReadAllergies?: boolean;
  canCreateAllergies?: boolean;
  canUpdateAllergies?: boolean;
  canReadLabs?: boolean;
  canReadRisk?: boolean;
  canCreateRisk?: boolean;
}) {
  const router = useRouter();
  const [patient, setPatient] = useState(initialPatient);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const { register, handleSubmit, reset } = useForm<FormValues>({
    defaultValues: {
      firstName: patient.firstName,
      middleName: patient.middleName ?? "",
      surname: patient.surname,
      dateOfBirth: patient.dateOfBirth,
      sex: patient.sex,
      phone: patient.phone ?? "",
      email: patient.email ?? "",
      addressLine: patient.addressLine ?? "",
      cityOrVillage: patient.cityOrVillage ?? "",
      emergencyContactName: patient.emergencyContactName ?? "",
      emergencyContactPhone: patient.emergencyContactPhone ?? "",
    },
  });

  const fieldClass =
    "w-full rounded-lg border border-border bg-white px-3 py-2 text-sm outline-none ring-brand focus:ring-2";

  const onSave = handleSubmit((values) => {
    setError(null);
    startTransition(async () => {
      const response = await fetch(`/api/v1/patients/${patient.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          firstName: values.firstName,
          middleName: values.middleName || null,
          surname: values.surname,
          dateOfBirth: values.dateOfBirth,
          sex: values.sex,
          phone: values.phone || null,
          email: values.email || null,
          addressLine: values.addressLine || null,
          cityOrVillage: values.cityOrVillage || null,
          emergencyContactName: values.emergencyContactName || null,
          emergencyContactPhone: values.emergencyContactPhone || null,
        }),
      });
      const body = (await response.json()) as { message?: string; patient?: PatientDetail };
      if (!response.ok) {
        setError(body.message ?? "Unable to update patient.");
        return;
      }
      setPatient(body.patient!);
      reset({
        firstName: body.patient!.firstName,
        middleName: body.patient!.middleName ?? "",
        surname: body.patient!.surname,
        dateOfBirth: body.patient!.dateOfBirth,
        sex: body.patient!.sex,
        phone: body.patient!.phone ?? "",
        email: body.patient!.email ?? "",
        addressLine: body.patient!.addressLine ?? "",
        cityOrVillage: body.patient!.cityOrVillage ?? "",
        emergencyContactName: body.patient!.emergencyContactName ?? "",
        emergencyContactPhone: body.patient!.emergencyContactPhone ?? "",
      });
      setEditing(false);
      router.refresh();
    });
  });

  function toggleActive() {
    setError(null);
    startTransition(async () => {
      const response = await fetch(
        patient.isActive
          ? `/api/v1/patients/${patient.id}`
          : `/api/v1/patients/${patient.id}/reactivate`,
        { method: patient.isActive ? "DELETE" : "POST" },
      );
      const body = (await response.json()) as { message?: string; patient?: PatientDetail };
      if (!response.ok) {
        setError(body.message ?? "Unable to update patient status.");
        return;
      }
      setPatient(body.patient!);
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      <div className="rise flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-border bg-white/80 p-5">
        <div className="flex items-center gap-4">
          <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#08382b] font-[family-name:var(--font-display)] text-lg font-semibold text-white">
            {patient.firstName.slice(0, 1)}
            {patient.surname.slice(0, 1)}
          </span>
          <div>
            <h2 className="font-[family-name:var(--font-display)] text-3xl font-semibold tracking-tight">
              {patient.surname}, {patient.firstName}
              {patient.middleName ? ` ${patient.middleName}` : ""}
            </h2>
            <p className="text-sm text-foreground/70">
              {patient.isActive ? "Active record" : "Inactive record"} · {patient.registeredFacility.name}
            </p>
          </div>
        </div>
        {canUpdate ? (
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              className="rounded-lg border border-border bg-white px-3 py-2 text-sm"
              onClick={() => setEditing((v) => !v)}
              disabled={pending}
            >
              {editing ? "Cancel edit" : "Edit demographics"}
            </button>
            <button
              type="button"
              className="rounded-lg border border-border bg-white px-3 py-2 text-sm"
              onClick={toggleActive}
              disabled={pending}
            >
              {patient.isActive ? "Deactivate" : "Reactivate"}
            </button>
          </div>
        ) : null}
      </div>

      {isDemoScorableChart(patient.identifiers.map((item) => item.identifierValue)) ? (
        <a
          href="#risk-assessment"
          className="block rounded-2xl bg-[#08382b] px-4 py-3 text-sm font-medium text-white"
        >
          This is a demonstration chart with a complete research vector. Jump to risk assessment to run the AI score.
        </a>
      ) : null}

      {error ? (
        <div
          className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800"
          role="alert"
        >
          {error}
        </div>
      ) : null}

      <PatientClinicalOverview patientId={patient.id} />

      <ClinicalSectionNav
        links={[
          { href: "#demographics", label: "Demographics" },
          { href: "#identifiers", label: "Identifiers" },
          ...(canReadAllergies ? [{ href: "#allergies", label: "Allergies" }] : []),
          ...(canReadEncounters ? [{ href: "#encounters", label: "Encounters" }] : []),
          ...(canReadVitals ? [{ href: "#vitals", label: "Vitals" }] : []),
          ...(canReadDiagnoses ? [{ href: "#diagnoses", label: "Diagnoses" }] : []),
          ...(canReadMedications ? [{ href: "#medications", label: "Medications" }] : []),
          ...(canReadLabs ? [{ href: "#laboratory", label: "Laboratory" }] : []),
          ...(canReadRisk || canCreateRisk
            ? [
                { href: "#research-fields", label: "Research fields" },
                { href: "#risk-assessment", label: "Risk assessment" },
              ]
            : []),
        ]}
      />

      {editing ? (
        <form onSubmit={onSave} className="grid gap-4 rounded-2xl border border-border bg-surface/90 p-6 sm:grid-cols-2">
          {(
            [
              ["firstName", "First name"],
              ["middleName", "Middle name"],
              ["surname", "Surname"],
              ["dateOfBirth", "Date of birth"],
              ["phone", "Phone"],
              ["email", "Email"],
              ["addressLine", "Address"],
              ["cityOrVillage", "City / village"],
              ["emergencyContactName", "Emergency contact name"],
              ["emergencyContactPhone", "Emergency contact phone"],
            ] as const
          ).map(([name, label]) => (
            <div key={name}>
              <label className="mb-1 block text-sm font-medium" htmlFor={name}>
                {label}
              </label>
              <input
                id={name}
                type={name === "dateOfBirth" ? "date" : name === "email" ? "email" : "text"}
                className={fieldClass}
                disabled={pending}
                {...register(name)}
              />
            </div>
          ))}
          <div>
            <label className="mb-1 block text-sm font-medium" htmlFor="sex">
              Sex
            </label>
            <select id="sex" className={fieldClass} disabled={pending} {...register("sex")}>
              <option value="FEMALE">Female</option>
              <option value="MALE">Male</option>
              <option value="OTHER">Other</option>
              <option value="UNKNOWN">Unknown</option>
            </select>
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
          id="demographics"
          className="scroll-mt-24 rounded-2xl border border-border bg-surface/90 p-6"
        >
          <h3 className="text-lg font-medium">Demographics</h3>
          <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-foreground/60">Date of birth</dt>
              <dd className="font-medium">{patient.dateOfBirth}</dd>
            </div>
            <div>
              <dt className="text-foreground/60">Sex</dt>
              <dd className="font-medium">{patient.sex}</dd>
            </div>
            <div>
              <dt className="text-foreground/60">Phone</dt>
              <dd className="font-medium">{patient.phone ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-foreground/60">Email</dt>
              <dd className="font-medium">{patient.email ?? "—"}</dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-foreground/60">Address</dt>
              <dd className="font-medium">
                {[patient.addressLine, patient.cityOrVillage].filter(Boolean).join(", ") || "—"}
              </dd>
            </div>
            <div>
              <dt className="text-foreground/60">Emergency contact</dt>
              <dd className="font-medium">{patient.emergencyContactName ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-foreground/60">Emergency phone</dt>
              <dd className="font-medium">{patient.emergencyContactPhone ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-foreground/60">Registered</dt>
              <dd className="font-medium">{new Date(patient.createdAt).toLocaleString()}</dd>
            </div>
            <div>
              <dt className="text-foreground/60">Created by</dt>
              <dd className="font-medium">
                {patient.createdBy
                  ? `${patient.createdBy.firstName} ${patient.createdBy.lastName}`
                  : "—"}
              </dd>
            </div>
          </dl>
        </section>
      )}

      <section
        id="identifiers"
        className="scroll-mt-24 rounded-2xl border border-border bg-surface/90 p-6"
      >
        <h3 className="text-lg font-medium">Identifiers</h3>
        <ul className="mt-4 space-y-2 text-sm">
          {patient.identifiers.map((identifier) => (
            <li
              key={identifier.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border/70 px-3 py-2"
            >
              <span>
                <span className="font-medium">{identifier.identifierType}</span>
                {identifier.isPrimary ? " · primary" : ""}
                {identifier.facility ? ` · ${identifier.facility.code}` : ""}
              </span>
              <span className="font-mono text-xs">{identifier.identifierValue}</span>
            </li>
          ))}
        </ul>
      </section>

      <PatientAllergySection
        patientId={patient.id}
        canRead={canReadAllergies}
        canCreate={canCreateAllergies}
        canUpdate={canUpdateAllergies}
        patientActive={patient.isActive}
      />

      <PatientEncounterList
        patientId={patient.id}
        canRead={canReadEncounters}
        canCreate={canCreateEncounters && patient.isActive}
      />

      <PatientVitalList patientId={patient.id} canRead={canReadVitals} />

      <PatientDiagnosisList patientId={patient.id} canRead={canReadDiagnoses} />

      <PatientMedicationList patientId={patient.id} canRead={canReadMedications} />

      <PatientLaboratoryList patientId={patient.id} canRead={canReadLabs} />

      {canReadRisk || canCreateRisk ? (
        <ResearchCodedForm
          patientId={patient.id}
          initialSnapshot={patient.researchCodedFeatures}
          canSave={canCreateRisk && patient.isActive}
        />
      ) : null}

      <PatientRiskSection
        patientId={patient.id}
        canRead={canReadRisk}
        canCreate={canCreateRisk}
        patientActive={patient.isActive}
        canReadEncounters={canReadEncounters}
        identifierValues={patient.identifiers.map((item) => item.identifierValue)}
        researchCodedReady={Boolean(patient.researchCodedReady)}
      />
    </div>
  );
}
