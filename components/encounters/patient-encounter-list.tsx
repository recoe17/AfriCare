"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, useTransition } from "react";

type EncounterListItem = {
  id: string;
  encounterType: string;
  encounterAt: string;
  chiefComplaint: string | null;
  status: string;
  facility: { id: string; code: string; name: string };
  attendingUser: {
    id: string;
    firstName: string;
    lastName: string;
    email: string;
  } | null;
};

function formatType(type: string) {
  return type.replaceAll("_", " ");
}

function statusClass(status: string) {
  if (status === "COMPLETED") return "text-emerald-800";
  if (status === "CANCELLED") return "text-red-700";
  if (status === "SCHEDULED") return "text-amber-800";
  return "text-brand";
}

export function PatientEncounterList({
  patientId,
  canCreate,
  canRead,
}: {
  patientId: string;
  canCreate: boolean;
  canRead: boolean;
}) {
  const [items, setItems] = useState<EncounterListItem[]>([]);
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
          `/api/v1/patients/${patientId}/encounters?page=${nextPage}&pageSize=10`,
        );
        const body = (await response.json()) as {
          message?: string;
          items?: EncounterListItem[];
          page?: number;
          totalPages?: number;
          total?: number;
        };
        if (!response.ok) {
          setError(body.message ?? "Unable to load encounters.");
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
        id="encounters"
        className="scroll-mt-24 rounded-2xl border border-border bg-surface/90 p-6"
      >
        <h3 className="text-lg font-medium">Clinical encounters</h3>
        <p className="mt-2 text-sm text-foreground/70">
          You do not have permission to view clinical encounters.
        </p>
      </section>
    );
  }

  return (
    <section
      id="encounters"
      className="scroll-mt-24 rounded-2xl border border-border bg-surface/90 p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-medium">Clinical encounters</h3>
          <p className="text-sm text-foreground/70">{total} recorded</p>
        </div>
        {canCreate ? (
          <Link
            href={`/patients/${patientId}/encounters/new`}
            className="rounded-lg bg-brand px-3 py-2 text-sm font-medium text-white hover:opacity-90"
          >
            + New encounter
          </Link>
        ) : null}
      </div>

      {error ? (
        <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          {error}
        </div>
      ) : null}

      <div className="mt-4 overflow-x-auto">
        <table className="min-w-full text-left text-sm">
          <thead className="border-b border-border text-foreground/60">
            <tr>
              <th className="px-2 py-2 font-medium">Date</th>
              <th className="px-2 py-2 font-medium">Type</th>
              <th className="px-2 py-2 font-medium">Facility</th>
              <th className="px-2 py-2 font-medium">Reason</th>
              <th className="px-2 py-2 font-medium">Status</th>
              <th className="px-2 py-2 font-medium" />
            </tr>
          </thead>
          <tbody>
            {items.length === 0 && !pending ? (
              <tr>
                <td colSpan={6} className="px-2 py-6 text-foreground/60">
                  No encounters yet.
                </td>
              </tr>
            ) : null}
            {items.map((item) => (
              <tr key={item.id} className="border-b border-border/60">
                <td className="px-2 py-3 whitespace-nowrap">
                  {new Date(item.encounterAt).toLocaleString()}
                </td>
                <td className="px-2 py-3">{formatType(item.encounterType)}</td>
                <td className="px-2 py-3">{item.facility.name}</td>
                <td className="max-w-[14rem] truncate px-2 py-3">
                  {item.chiefComplaint ?? "—"}
                </td>
                <td className={`px-2 py-3 font-medium ${statusClass(item.status)}`}>
                  {formatType(item.status)}
                </td>
                <td className="px-2 py-3 text-right">
                  <Link
                    href={`/encounters/${item.id}`}
                    className="text-brand hover:underline"
                  >
                    Open encounter
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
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
