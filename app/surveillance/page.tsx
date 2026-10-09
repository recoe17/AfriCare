import { redirect } from "next/navigation";

import { SurveillanceHome } from "@/components/surveillance/surveillance-home";
import { AppShell } from "@/components/shared/app-shell";
import { PERMISSIONS } from "@/lib/auth/constants";
import { requireCurrentUser } from "@/lib/auth/current-user";

export default async function SurveillancePage() {
  let user;
  try {
    user = await requireCurrentUser();
  } catch {
    redirect("/login?next=/surveillance");
  }
  if (!user.permissions.includes(PERMISSIONS.SURVEILLANCE_READ)) {
    redirect("/dashboard");
  }
  return (
    <AppShell user={user} current="surveillance">
      <SurveillanceHome
        canCreate={user.permissions.includes(PERMISSIONS.SURVEILLANCE_CREATE)}
        facilities={user.facilities.map((facility) => ({ id: facility.id, name: facility.name }))}
      />
    </AppShell>
  );
}
