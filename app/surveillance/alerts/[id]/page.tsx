import Link from "next/link";
import { redirect } from "next/navigation";

import { AlertReview } from "@/components/surveillance/alert-review";
import { AppShell } from "@/components/shared/app-shell";
import { PERMISSIONS } from "@/lib/auth/constants";
import { getRequestAuthMeta, requireCurrentUser } from "@/lib/auth/current-user";
import { SurveillanceServiceError } from "@/server/domain/surveillance-errors";
import { getSurveillanceAlert } from "@/server/services/surveillance.service";

type PageProps = { params: Promise<{ id: string }> };

export default async function SurveillanceAlertPage({ params }: PageProps) {
  const { id } = await params;
  let user;
  try {
    user = await requireCurrentUser();
  } catch {
    redirect(`/login?next=/surveillance/alerts/${id}`);
  }
  if (!user.permissions.includes(PERMISSIONS.SURVEILLANCE_READ)) {
    redirect("/dashboard");
  }
  let result;
  try {
    result = await getSurveillanceAlert(user, id, await getRequestAuthMeta());
  } catch (error) {
    if (error instanceof SurveillanceServiceError) redirect("/surveillance");
    redirect("/surveillance");
  }
  return (
    <AppShell user={user} current="surveillance" width="narrow">
      <Link href="/surveillance" className="text-sm text-brand hover:underline">← Surveillance</Link>
      <AlertReview
        alert={result.alert}
        cases={result.cases}
        canReview={user.permissions.includes(PERMISSIONS.SURVEILLANCE_CREATE)}
      />
    </AppShell>
  );
}
