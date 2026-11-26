import Link from "next/link";

import { PERMISSIONS } from "@/lib/auth/constants";
import { canReadResearch } from "@/lib/research/access";
import type { AuthenticatedUser } from "@/server/domain/auth-context";

type StepId = "patients" | "research" | "surveillance";

const STEPS: Array<{
  id: StepId;
  n: string;
  href: string;
  title: string;
  hint: string;
  show: (user: AuthenticatedUser) => boolean;
}> = [
  {
    id: "patients",
    n: "1",
    href: `/patients?scoring=ready`,
    title: "Score a patient",
    hint: "Click a name, then Run risk assessment",
    show: (user) => user.permissions.includes(PERMISSIONS.PATIENT_READ),
  },
  {
    id: "research",
    n: "2",
    href: "/research",
    title: "Compare the models",
    hint: "Load sample, then run both models",
    show: (user) => canReadResearch(user.permissions),
  },
  {
    id: "surveillance",
    n: "3",
    href: "/surveillance",
    title: "Check outbreak signals",
    hint: "Cholera and typhoid counts — not AI",
    show: (user) => user.permissions.includes(PERMISSIONS.SURVEILLANCE_READ),
  },
];

export function DemoPath({
  user,
  current,
}: {
  user: AuthenticatedUser;
  current?: "dashboard" | "patients" | "research" | "surveillance" | "assistant" | "data-quality";
}) {
  const steps = STEPS.filter((step) => step.show(user));
  if (steps.length === 0) return null;

  return (
    <nav aria-label="How to show AfriCare" className="rounded-2xl border border-brand/20 bg-brand-muted/40 p-3">
      <p className="mb-2 text-sm font-medium text-[#08382b]">How to show AfriCare — click 1, then 2, then 3</p>
      <div className="grid gap-2 sm:grid-cols-3">
        {steps.map((step) => {
          const active = current === step.id;
          return (
            <Link
              key={step.id}
              href={step.href}
              className={`flex items-center gap-3 rounded-xl px-3 py-2 ${
                active ? "bg-[#08382b] text-white" : "bg-white text-foreground hover:bg-white/80"
              }`}
            >
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-sm font-semibold ${
                  active ? "bg-white text-[#08382b]" : "bg-[#08382b] text-white"
                }`}
              >
                {step.n}
              </span>
              <span>
                <span className="block text-sm font-medium">{step.title}</span>
                <span className={`block text-xs ${active ? "text-white/75" : "text-foreground/60"}`}>{step.hint}</span>
              </span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
