import Link from "next/link";
import { redirect } from "next/navigation";

import { RiskAssessmentResults } from "@/components/risk/risk-assessment-results";
import { AppShell } from "@/components/shared/app-shell";
import { PERMISSIONS } from "@/lib/auth/constants";
import { getRequestAuthMeta, requireCurrentUser } from "@/lib/auth/current-user";
import { RiskAssessmentServiceError } from "@/server/domain/risk-assessment-errors";
import { getRiskAssessmentById } from "@/server/services/risk-assessment.service";

type PageProps = { params: Promise<{ id: string; assessmentId: string }> };

export default async function RiskAssessmentDetailPage({ params }: PageProps) {
  const { id, assessmentId } = await params;
  let user;
  try {
    user = await requireCurrentUser();
  } catch {
    redirect(`/login?next=/patients/${id}/risk-assessments/${assessmentId}`);
  }

  if (!user.permissions.includes(PERMISSIONS.RISK_ASSESSMENT_READ)) {
    redirect(`/patients/${id}`);
  }

  let assessment;
  try {
    const meta = await getRequestAuthMeta();
    const result = await getRiskAssessmentById(user, assessmentId, meta);
    assessment = result.assessment;
  } catch (error) {
    if (error instanceof RiskAssessmentServiceError) {
      redirect(`/patients/${id}`);
    }
    redirect(`/patients/${id}`);
  }

  if (assessment.patientId !== id) {
    redirect(`/patients/${id}`);
  }

  return (
    <AppShell user={user} current="patients" width="narrow">
      <div>
        <Link href={`/patients/${id}#risk-assessment`} className="text-sm text-brand hover:underline">
          ← Patient clinical record
        </Link>
      </div>
      <section className="rounded-2xl border border-border bg-surface/90 p-6">
        <RiskAssessmentResults assessment={assessment} heading="Risk assessment" />
      </section>
    </AppShell>
  );
}
