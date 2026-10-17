import { redirect } from "next/navigation";

import { AskAfriCare } from "@/components/assistant/ask-africare";
import { AppShell } from "@/components/shared/app-shell";
import { assistantExamplesFor } from "@/lib/assistant/operations";
import { requireCurrentUser } from "@/lib/auth/current-user";

export default async function AssistantPage() {
  let user;
  try {
    user = await requireCurrentUser();
  } catch {
    redirect("/login?next=/assistant");
  }

  return (
    <AppShell user={user} current="assistant" width="narrow" fill>
      <h1 className="sr-only">Ask AfriCare</h1>
      <AskAfriCare
        examples={assistantExamplesFor(user.permissions)}
        facilities={user.facilities.map((facility) => ({ id: facility.id, name: facility.name }))}
      />
    </AppShell>
  );
}
