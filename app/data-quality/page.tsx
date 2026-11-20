import { redirect } from "next/navigation";

import { DataQualityCentre } from "@/components/data-quality/review-centre";
import { AppShell } from "@/components/shared/app-shell";
import { requireCurrentUser } from "@/lib/auth/current-user";

export default async function DataQualityPage() {
  let user;
  try {
    user = await requireCurrentUser();
  } catch {
    redirect("/login?next=/data-quality");
  }

  return (
    <AppShell user={user} current="data-quality">
      <div>
        <p className="text-sm font-medium tracking-[0.16em] text-brand uppercase">Incomplete records</p>
        <h1 className="mt-2 font-[family-name:var(--font-display)] text-4xl font-semibold tracking-tight">
          Charts missing a detail
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-foreground/75">
          This list is visits and rows that are missing a stored field — vitals, diagnosis, reason for visit, blood pressure,
          diagnosis code, dosage, or a repeated identifier. Open the chart and complete it only if that information was
          actually collected. This page does not invent, delete, or merge records.
        </p>
      </div>
      <DataQualityCentre facilities={user.facilities.map((facility) => ({ id: facility.id, name: facility.name }))} />
    </AppShell>
  );
}
