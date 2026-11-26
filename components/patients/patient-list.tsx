"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useState, useTransition } from "react";

import { DEMO_SCORABLE_MRN } from "@/lib/risk/demo-scorable-chart";

type Facility = { id: string; code: string; name: string; isPrimary: boolean };

type PatientListItem = {
  id: string;
  firstName: string;
  middleName: string | null;
  surname: string;
  dateOfBirth: string;
  sex: string;
  isActive: boolean;
  facilityMrn: string | null;
  registeredFacility: { id: string; code: string; name: string };
  createdAt: string;
};

type ListResponse = {
  items: PatientListItem[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
};

export function PatientList({ canCreate }: { canCreate: boolean }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [pending, startTransition] = useTransition();
  const [data, setData] = useState<ListResponse | null>(null);
  const [facilities, setFacilities] = useState<Facility[]>([]);
  const [error, setError] = useState<string | null>(null);

  const q = searchParams.get("q") ?? "";
  const facilityId = searchParams.get("facilityId") ?? "";
  const status = searchParams.get("status") ?? "active";
  const scoring = searchParams.get("scoring") ?? "all";
  const page = searchParams.get("page") ?? "1";

  const load = useCallback(() => {
    startTransition(async () => {
      setError(null);
      try {
        const params = new URLSearchParams();
        if (q) params.set("q", q);
        if (facilityId) params.set("facilityId", facilityId);
        if (status) params.set("status", status);
        if (scoring) params.set("scoring", scoring);
        params.set("page", page);
        params.set("pageSize", "20");
        const [listRes, facRes] = await Promise.all([
          fetch(`/api/v1/patients?${params.toString()}`),
          fetch("/api/v1/facilities/mine"),
        ]);
        if (!listRes.ok) {
          const body = (await listRes.json()) as { message?: string };
          setError(body.message ?? "Unable to load patients.");
          return;
        }
        setData((await listRes.json()) as ListResponse);
        if (facRes.ok) {
          const facBody = (await facRes.json()) as { facilities: Facility[] };
          setFacilities(facBody.facilities);
        }
      } catch {
        setError("Unable to load patients.");
      }
    });
  }, [q, facilityId, status, scoring, page]);

  useEffect(() => {
    load();
  }, [load]);

  function updateQuery(next: Record<string, string>) {
    const params = new URLSearchParams(searchParams.toString());
    for (const [key, value] of Object.entries(next)) {
      if (!value) params.delete(key);
      else params.set(key, value);
    }
    if (!("page" in next)) params.set("page", "1");
    router.push(`/patients?${params.toString()}`);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <form
          className="flex flex-wrap gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            const form = new FormData(event.currentTarget);
            updateQuery({
              q: String(form.get("q") ?? ""),
              facilityId: String(form.get("facilityId") ?? ""),
              status: String(form.get("status") ?? "active"),
              scoring: String(form.get("scoring") ?? "all"),
            });
          }}
        >
          <div>
            <label className="mb-1 block text-xs text-foreground/60" htmlFor="q">
              Search
            </label>
            <input
              id="q"
              name="q"
              defaultValue={q}
              placeholder="Name or MRN"
              className="rounded-lg border border-border bg-white px-3 py-2 text-sm outline-none ring-brand focus:ring-2"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-foreground/60" htmlFor="facilityId">
              Facility
            </label>
            <select
              id="facilityId"
              name="facilityId"
              defaultValue={facilityId}
              className="rounded-lg border border-border bg-white px-3 py-2 text-sm outline-none ring-brand focus:ring-2"
            >
              <option value="">All authorised</option>
              {facilities.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs text-foreground/60" htmlFor="status">
              Status
            </label>
            <select
              id="status"
              name="status"
              defaultValue={status}
              className="rounded-lg border border-border bg-white px-3 py-2 text-sm outline-none ring-brand focus:ring-2"
            >
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
              <option value="all">All</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs text-foreground/60" htmlFor="scoring">
              Scoring
            </label>
            <select
              id="scoring"
              name="scoring"
              defaultValue={scoring}
              className="rounded-lg border border-border bg-white px-3 py-2 text-sm outline-none ring-brand focus:ring-2"
            >
              <option value="all">All patients</option>
              <option value="ready">Ready to score</option>
              <option value="missing">Missing research fields</option>
            </select>
          </div>
          <button
            type="submit"
            className="self-end rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white hover:opacity-90"
          >
            Apply
          </button>
        </form>
        {canCreate ? (
          <Link
            href="/patients/new"
            className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white hover:opacity-90"
          >
            Register patient
          </Link>
        ) : null}
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => updateQuery({ scoring: "ready", q: DEMO_SCORABLE_MRN })}
          className="rounded-2xl border border-brand bg-[#e8f6ee] px-4 py-3 text-left"
        >
          <p className="text-sm font-medium text-[#08382b]">Ready to score</p>
          <p className="mt-1 text-sm text-foreground/70">DEMO-CHART-001 has every research field. Run the AI here.</p>
        </button>
        <button
          type="button"
          onClick={() => updateQuery({ scoring: "missing", q: "" })}
          className="rounded-2xl border border-border bg-white px-4 py-3 text-left"
        >
          <p className="text-sm font-medium">Missing research fields</p>
          <p className="mt-1 text-sm text-foreground/70">Ordinary clinic records. A live score stops; nothing is invented.</p>
        </button>
      </div>

      {error ? (
        <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          {error}
        </div>
      ) : null}

      <div className="overflow-x-auto rounded-2xl border border-border bg-surface/90">
        <table className="min-w-full text-left text-sm">
          <thead className="border-b border-border bg-brand-muted/30 text-foreground/70">
            <tr>
              <th className="px-4 py-3 font-medium">Name</th>
              <th className="px-4 py-3 font-medium">MRN</th>
              <th className="px-4 py-3 font-medium">DOB</th>
              <th className="px-4 py-3 font-medium">Facility</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Scoring</th>
            </tr>
          </thead>
          <tbody>
            {pending && !data ? (
              <tr>
                <td className="px-4 py-6 text-foreground/60" colSpan={6}>
                  Loading…
                </td>
              </tr>
            ) : null}
            {data?.items.length === 0 ? (
              <tr>
                <td className="px-4 py-6 text-foreground/60" colSpan={6}>
                  No patients found.
                </td>
              </tr>
            ) : null}
            {[...(data?.items ?? [])]
              .sort((left, right) => Number(right.facilityMrn === DEMO_SCORABLE_MRN) - Number(left.facilityMrn === DEMO_SCORABLE_MRN))
              .map((patient) => {
              const scorable = patient.facilityMrn === DEMO_SCORABLE_MRN;
              return (
              <tr key={patient.id} className={`border-b border-border/70 transition last:border-0 ${scorable ? "bg-[#e8f6ee]" : "hover:bg-brand-muted/40"}`}>
                <td className="px-4 py-3">
                  <Link href={`/patients/${patient.id}#risk-assessment`} className="font-medium text-brand hover:underline">
                    {patient.surname}, {patient.firstName}
                    {patient.middleName ? ` ${patient.middleName}` : ""}
                  </Link>
                  {scorable ? (
                    <span className="ml-2 rounded-full bg-[#08382b] px-2 py-0.5 text-[11px] font-medium text-white">
                      Score this chart
                    </span>
                  ) : null}
                </td>
                <td className="px-4 py-3 font-mono text-xs">{patient.facilityMrn ?? "—"}</td>
                <td className="px-4 py-3">{patient.dateOfBirth}</td>
                <td className="px-4 py-3">{patient.registeredFacility.name}</td>
                <td className="px-4 py-3">{patient.isActive ? "Active" : "Inactive"}</td>
                <td className="px-4 py-3">
                  {scorable ? (
                    <span className="rounded-full bg-[#08382b] px-2 py-0.5 text-[11px] font-medium text-white">Ready to score</span>
                  ) : (
                    <span className="text-foreground/60">Missing research fields</span>
                  )}
                </td>
              </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {data && data.totalPages > 1 ? (
        <div className="flex items-center justify-between text-sm">
          <p className="text-foreground/60">
            Page {data.page} of {data.totalPages} ({data.total} total)
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              disabled={data.page <= 1}
              className="rounded-lg border border-border px-3 py-1.5 disabled:opacity-40"
              onClick={() => updateQuery({ page: String(data.page - 1) })}
            >
              Previous
            </button>
            <button
              type="button"
              disabled={data.page >= data.totalPages}
              className="rounded-lg border border-border px-3 py-1.5 disabled:opacity-40"
              onClick={() => updateQuery({ page: String(data.page + 1) })}
            >
              Next
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
