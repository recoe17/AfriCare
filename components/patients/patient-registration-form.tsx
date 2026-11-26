"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { useForm } from "react-hook-form";

import { CLINIC_PLACEHOLDERS } from "@/lib/demo/clinic-placeholders";

type Facility = { id: string; code: string; name: string; isPrimary: boolean };

type FormValues = {
  firstName: string;
  middleName: string;
  surname: string;
  dateOfBirth: string;
  sex: "MALE" | "FEMALE" | "OTHER" | "UNKNOWN";
  registeredFacilityId: string;
  phone: string;
  email: string;
  addressLine: string;
  cityOrVillage: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
  nationalId: string;
  otherIdentifier: string;
};

export function PatientRegistrationForm() {
  const router = useRouter();
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const { register, handleSubmit, setValue } = useForm<FormValues>({
    defaultValues: {
      firstName: "",
      middleName: "",
      surname: "",
      dateOfBirth: "",
      sex: "UNKNOWN",
      registeredFacilityId: "",
      phone: "",
      email: "",
      addressLine: "",
      cityOrVillage: "",
      emergencyContactName: "",
      emergencyContactPhone: "",
      nationalId: "",
      otherIdentifier: "",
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
        body.primaryFacilityId ?? body.facilities[0]?.id ?? "";
      if (preferred) setValue("registeredFacilityId", preferred);
    })();
  }, [setValue]);

  const onSubmit = handleSubmit((values) => {
    setError(null);
    startTransition(async () => {
      try {
        const payload = {
          firstName: values.firstName,
          middleName: values.middleName || undefined,
          surname: values.surname,
          dateOfBirth: values.dateOfBirth,
          sex: values.sex,
          registeredFacilityId: values.registeredFacilityId,
          phone: values.phone || undefined,
          email: values.email || undefined,
          addressLine: values.addressLine || undefined,
          cityOrVillage: values.cityOrVillage || undefined,
          emergencyContactName: values.emergencyContactName || undefined,
          emergencyContactPhone: values.emergencyContactPhone || undefined,
          nationalId: values.nationalId || undefined,
          otherIdentifier: values.otherIdentifier || undefined,
          generateMrn: true,
        };
        const response = await fetch("/api/v1/patients", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        });
        const body = (await response.json()) as {
          message?: string;
          patient?: { id: string };
        };
        if (!response.ok) {
          setError(body.message ?? "Unable to register patient.");
          return;
        }
        router.push(`/patients/${body.patient!.id}`);
        router.refresh();
      } catch {
        setError("Unable to register patient.");
      }
    });
  });

  const fieldClass =
    "w-full rounded-lg border border-border bg-white px-3 py-2 text-sm outline-none ring-brand focus:ring-2";

  function fillDummy() {
    setValue("firstName", CLINIC_PLACEHOLDERS.firstName);
    setValue("middleName", CLINIC_PLACEHOLDERS.middleName);
    setValue("surname", CLINIC_PLACEHOLDERS.surname);
    setValue("dateOfBirth", CLINIC_PLACEHOLDERS.dateOfBirth);
    setValue("sex", "FEMALE");
    setValue("phone", CLINIC_PLACEHOLDERS.phone);
    setValue("email", CLINIC_PLACEHOLDERS.email);
    setValue("addressLine", CLINIC_PLACEHOLDERS.addressLine);
    setValue("cityOrVillage", CLINIC_PLACEHOLDERS.cityOrVillage);
    setValue("nationalId", CLINIC_PLACEHOLDERS.nationalId);
    setValue("emergencyContactName", CLINIC_PLACEHOLDERS.emergencyContactName);
    setValue("emergencyContactPhone", CLINIC_PLACEHOLDERS.emergencyContactPhone);
    setValue("otherIdentifier", CLINIC_PLACEHOLDERS.otherIdentifier);
  }

  return (
    <form onSubmit={onSubmit} className="space-y-6" noValidate>
      <button
        type="button"
        className="rounded-lg border border-border bg-white px-3 py-2 text-sm"
        disabled={pending}
        onClick={fillDummy}
      >
        Fill dummy details
      </button>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-sm font-medium" htmlFor="firstName">
            First name *
          </label>
          <input id="firstName" className={fieldClass} placeholder={CLINIC_PLACEHOLDERS.firstName} disabled={pending} {...register("firstName")} />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium" htmlFor="middleName">
            Middle name
          </label>
          <input id="middleName" className={fieldClass} placeholder={CLINIC_PLACEHOLDERS.middleName} disabled={pending} {...register("middleName")} />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium" htmlFor="surname">
            Surname *
          </label>
          <input id="surname" className={fieldClass} placeholder={CLINIC_PLACEHOLDERS.surname} disabled={pending} {...register("surname")} />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium" htmlFor="dateOfBirth">
            Date of birth *
          </label>
          <input
            id="dateOfBirth"
            type="date"
            className={fieldClass}
            disabled={pending}
            {...register("dateOfBirth")}
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium" htmlFor="sex">
            Sex *
          </label>
          <select id="sex" className={fieldClass} disabled={pending} {...register("sex")}>
            <option value="FEMALE">Female</option>
            <option value="MALE">Male</option>
            <option value="OTHER">Other</option>
            <option value="UNKNOWN">Unknown</option>
          </select>
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium" htmlFor="registeredFacilityId">
            Registered facility *
          </label>
          <select
            id="registeredFacilityId"
            className={fieldClass}
            disabled={pending}
            {...register("registeredFacilityId")}
          >
            <option value="">Select facility</option>
            {facilities.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name} ({f.code})
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium" htmlFor="phone">
            Phone
          </label>
          <input id="phone" className={fieldClass} placeholder={CLINIC_PLACEHOLDERS.phone} disabled={pending} {...register("phone")} />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium" htmlFor="email">
            Email
          </label>
          <input id="email" type="email" className={fieldClass} placeholder={CLINIC_PLACEHOLDERS.email} disabled={pending} {...register("email")} />
        </div>
        <div className="sm:col-span-2">
          <label className="mb-1 block text-sm font-medium" htmlFor="addressLine">
            Address
          </label>
          <input id="addressLine" className={fieldClass} placeholder={CLINIC_PLACEHOLDERS.addressLine} disabled={pending} {...register("addressLine")} />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium" htmlFor="cityOrVillage">
            City / village
          </label>
          <input
            id="cityOrVillage"
            className={fieldClass}
            placeholder={CLINIC_PLACEHOLDERS.cityOrVillage}
            disabled={pending}
            {...register("cityOrVillage")}
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium" htmlFor="nationalId">
            National ID (optional)
          </label>
          <input id="nationalId" className={fieldClass} placeholder={CLINIC_PLACEHOLDERS.nationalId} disabled={pending} {...register("nationalId")} />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium" htmlFor="emergencyContactName">
            Emergency contact name
          </label>
          <input
            id="emergencyContactName"
            className={fieldClass}
            placeholder={CLINIC_PLACEHOLDERS.emergencyContactName}
            disabled={pending}
            {...register("emergencyContactName")}
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium" htmlFor="emergencyContactPhone">
            Emergency contact phone
          </label>
          <input
            id="emergencyContactPhone"
            className={fieldClass}
            placeholder={CLINIC_PLACEHOLDERS.emergencyContactPhone}
            disabled={pending}
            {...register("emergencyContactPhone")}
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium" htmlFor="otherIdentifier">
            Other identifier (optional)
          </label>
          <input
            id="otherIdentifier"
            className={fieldClass}
            placeholder={CLINIC_PLACEHOLDERS.otherIdentifier}
            disabled={pending}
            {...register("otherIdentifier")}
          />
        </div>
      </div>

      {error ? (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          {error}
        </div>
      ) : null}

      <button
        type="submit"
        disabled={pending}
        className="rounded-lg bg-brand px-4 py-2.5 text-sm font-medium text-white hover:opacity-90 disabled:opacity-60"
      >
        {pending ? "Registering…" : "Register patient"}
      </button>
    </form>
  );
}
