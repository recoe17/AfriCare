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
          Visits missing a stored field, such as vitals or a diagnosis. Open the visit and add it only if it was collected.
        </p>
      </div>
      <DataQualityCentre facilities={user.facilities.map((facility) => ({ id: facility.id, name: facility.name }))} />
    </AppShell>
  );
}
