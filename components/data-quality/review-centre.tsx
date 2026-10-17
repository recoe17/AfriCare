"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";

type Category = {
  id: string;
  title: string;
  missing: string;
  why: string;
  action: string;
  dated: boolean;
  recorded: number;
  incomplete: number;
  state: "no_records" | "no_issues" | "open";
  note: string;
};

type Item = {
  id: string;
  status: "open";
  occurredAt: string | null;
  facilityName: string;
  patient: { id: string; label: string } | null;
  patients: Array<{ id: string; label: string }>;
  href: string;
  identifierType: string | null;
  detail: string | null;
};

type Report = {
  period: { from: string; to: string };
  scope: { facilityCount: number; facilities: Array<{ name: string }> };
  categories: Category[];
  list: { category: string; page: number; pageSize: number; total: number; items: Item[] } | null;
};

export function DataQualityCentre({ facilities }: { facilities: Array<{ id: string; name: string }> }) {
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [facilityId, setFacilityId] = useState("");
  const [category, setCategory] = useState("");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [report, setReport] = useState<Report | null>(null);

  useEffect(() => {
    const params = new URLSearchParams();
    if (from) params.set("from", from);
    if (to) params.set("to", to);
    if (facilityId) params.set("facilityId", facilityId);
    if (category) params.set("category", category);
    params.set("page", String(page));
    const controller = new AbortController();
    setLoading(true);
    setError("");
    fetch(`/api/v1/data-quality?${params.toString()}`, { signal: controller.signal })
      .then(async (response) => {
        const body = (await response.json()) as Report & { message?: string };
        if (!response.ok) throw new Error(body.message ?? "The review centre could not be loaded.");
        setReport(body);
      })
      .catch((reason: unknown) => {
        if (reason instanceof DOMException && reason.name === "AbortError") return;
        setReport(null);
        setError(reason instanceof Error ? reason.message : "The review centre could not be loaded.");
      })
      .finally(() => setLoading(false));
    return () => controller.abort();
  }, [from, to, facilityId, category, page]);

  function onFilter(event: FormEvent) {
    event.preventDefault();
    setPage(1);
  }

  const ranked = [...(report?.categories ?? [])].sort((left, right) => {
    const rank = { open: 0, no_issues: 1, no_records: 2 };
    return rank[left.state] - rank[right.state];
  });
  const selected = ranked.find((item) => item.id === category) ?? null;
  const totalPages = report?.list ? Math.max(1, Math.ceil(report.list.total / report.list.pageSize)) : 1;

  const firstCategoryId = ranked[0]?.id ?? "";
  useEffect(() => {
    if (!category && firstCategoryId) setCategory(firstCategoryId);
  }, [category, firstCategoryId]);

  return (
    <div className="grid gap-6">
      <form onSubmit={onFilter} className="grid gap-3 rounded-3xl border border-border bg-white p-5 sm:grid-cols-3">
        <label className="grid gap-1 text-sm">
          <span>From</span>
          <input type="date" value={from} onChange={(event) => { setFrom(event.target.value); setPage(1); }} className="rounded-xl border border-border px-3 py-2" />
        </label>
        <label className="grid gap-1 text-sm">
          <span>To</span>
          <input type="date" value={to} onChange={(event) => { setTo(event.target.value); setPage(1); }} className="rounded-xl border border-border px-3 py-2" />
        </label>
        <label className="grid gap-1 text-sm">
          <span>Clinic</span>
          <select value={facilityId} onChange={(event) => { setFacilityId(event.target.value); setPage(1); }} className="rounded-xl border border-border px-3 py-2">
            <option value="">All assigned clinics</option>
            {facilities.map((facility) => (
              <option key={facility.id} value={facility.id}>{facility.name}</option>
            ))}
          </select>
        </label>
      </form>

      {loading ? <p className="text-sm text-foreground/70">Loading stored records…</p> : null}
      {error ? <p role="alert" className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm">{error}</p> : null}

      {report && report.categories.length === 0 ? (
        <p className="rounded-2xl border border-border bg-white px-4 py-3 text-sm">Your account does not include a review queue. No records were listed.</p>
      ) : null}

      {ranked.length > 0 ? (
        <div className="grid items-start gap-4 lg:grid-cols-[280px_1fr]">
          <div className="grid gap-2">
            {ranked.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => { setCategory(item.id); setPage(1); }}
                className={`rounded-2xl border px-4 py-3 text-left ${category === item.id ? "border-brand bg-brand-muted/50" : "border-border bg-white"}`}
              >
                <span className="text-xs font-medium tracking-wide text-brand uppercase">{item.state === "open" ? "Needs review" : item.state === "no_issues" ? "Clear" : "No stored rows"}</span>
                <p className="mt-1 font-medium">{item.title}</p>
                <p className="mt-1 font-[family-name:var(--font-display)] text-2xl font-semibold">{item.state === "no_records" ? "—" : item.incomplete}</p>
              </button>
            ))}
          </div>
          {selected ? (
        <section className="grid gap-3 rounded-3xl border border-border bg-white p-5">
          <h2 className="font-[family-name:var(--font-display)] text-2xl font-semibold">{selected.title}</h2>
          <p className="text-sm"><span className="font-medium">What is missing. </span>{selected.missing}</p>
          <p className="text-sm"><span className="font-medium">Why it matters. </span>{selected.why}</p>
          <p className="text-sm"><span className="font-medium">What you can do. </span>{selected.action}</p>
          {selected.state === "no_records" ? <p className="text-sm">No stored rows in these dates. The list is empty because the check was not applied.</p> : null}
          {selected.state === "no_issues" ? <p className="text-sm">No open issues in this review. Nothing was changed.</p> : null}
          {report?.list && report.list.items.length === 0 && selected.state === "open" ? (
            <p className="text-sm">This page of the list is empty.</p>
          ) : null}
          {report?.list && report.list.items.length > 0 ? (
            <ul className="grid gap-2">
              {report.list.items.map((item) => (
                <li key={item.id} className="rounded-2xl border border-border px-4 py-3 text-sm">
                  <p className="font-medium">Open for review</p>
                  <p className="text-foreground/70">
                    {item.facilityName}
                    {item.occurredAt ? ` · ${item.occurredAt.slice(0, 10)}` : ""}
                    {item.patient ? ` · ${item.patient.label}` : ""}
                    {item.identifierType ? ` · ${item.identifierType}` : ""}
                    {item.detail ? ` · ${item.detail}` : ""}
                  </p>
                  {item.patients.length > 0 ? (
                    <p className="mt-1 text-foreground/70">Possible matches: {item.patients.map((patient) => patient.label).join("; ")}. These records were not merged.</p>
                  ) : null}
                  <Link href={item.href} className="mt-2 inline-block text-brand hover:underline">Open the chart</Link>
                </li>
              ))}
            </ul>
          ) : null}
          {report?.list && report.list.total > report.list.pageSize ? (
            <div className="flex items-center gap-3 text-sm">
              <button type="button" disabled={page <= 1} onClick={() => setPage((current) => current - 1)} className="rounded-full border border-border px-3 py-1 disabled:opacity-50">Previous</button>
              <span>Page {page} of {totalPages}</span>
              <button type="button" disabled={page >= totalPages} onClick={() => setPage((current) => current + 1)} className="rounded-full border border-border px-3 py-1 disabled:opacity-50">Next</button>
            </div>
          ) : null}
        </section>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
