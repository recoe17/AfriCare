import { redirect } from "next/navigation";

import { AlgorithmCompare } from "@/components/research/algorithm-compare";
import { PredictionLab } from "@/components/research/prediction-lab";
import { PredictionOverview } from "@/components/research/prediction-overview";
import { ResearchBriefView } from "@/components/research/research-brief";
import { AppShell } from "@/components/shared/app-shell";
import { canReadResearch } from "@/lib/research/access";
import { requireCurrentUser } from "@/lib/auth/current-user";
import { getLabCatalogue } from "@/server/research/lab";
import { loadClinicNcdOverview } from "@/server/research/ncd-overview";

export const preferredRegion = "fra1";

export default async function ResearchPage() {
  let user;
  try {
    user = await requireCurrentUser();
  } catch {
    redirect("/login?next=/research");
  }
  if (!canReadResearch(user.permissions)) {
    redirect("/dashboard");
  }

  let catalogue: ReturnType<typeof getLabCatalogue> = [];
  try {
    catalogue = getLabCatalogue();
  } catch {
    catalogue = [];
  }
  const overviewPeople = await loadClinicNcdOverview(user);

  return (
    <AppShell user={user} current="research">
      <ResearchBriefView>
        <PredictionOverview people={overviewPeople} />
        <AlgorithmCompare />
        {catalogue.length > 0 ? (
          <PredictionLab catalogue={catalogue} />
        ) : (
          <p className="text-sm">The prediction lab catalogue could not be loaded.</p>
        )}
      </ResearchBriefView>
    </AppShell>
  );
}
