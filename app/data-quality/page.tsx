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
        <p className="text-sm font-medium tracking-[0.16em] text-brand uppercase">Missing fields</p>
        <h1 className="mt-2 font-[family-name:var(--font-display)] text-4xl font-semibold tracking-tight">
          Visits still missing a stored field
        </h1>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-foreground/75">
          If a visit was saved without vitals, a diagnosis, a reason for visit, blood pressure, a diagnosis code, or a
          medicine dosage, it appears here. Repeated identifiers appear here too. Open the chart and type the field in
          only if it was actually collected. This is not prediction, and AfriCare does not fill, delete, or merge records.
        </p>
      </div>
      <DataQualityCentre facilities={user.facilities.map((facility) => ({ id: facility.id, name: facility.name }))} />
    </AppShell>
  );
}
