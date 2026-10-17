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
        <p className="text-sm font-medium tracking-[0.16em] text-brand uppercase">Data quality</p>
        <h1 className="mt-2 font-[family-name:var(--font-display)] text-4xl font-semibold tracking-tight">Review centre</h1>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-foreground/75">
          These queues use the same clinic-scoped checks as the overview. Open a chart to inspect it. This page does not delete, merge, or fill in medical information.
        </p>
      </div>
      <DataQualityCentre facilities={user.facilities.map((facility) => ({ id: facility.id, name: facility.name }))} />
    </AppShell>
  );
}
