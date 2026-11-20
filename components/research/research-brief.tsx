import type { ReactNode } from "react";

export function ResearchBriefView({ children }: { children?: ReactNode }) {
  return (
    <div className="grid gap-8">
      <header>
        <p className="text-sm font-medium tracking-[0.16em] text-brand uppercase">Prediction lab</p>
        <h1 className="mt-2 font-[family-name:var(--font-display)] text-4xl font-semibold tracking-tight">
          Likely diabetes, hypertension, and heart disease
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-foreground/75">
          The board below groups demonstration people as class 1 (likely) or class 0 at threshold 0.50. One person can
          appear under more than one condition. This is not a diagnosis.
        </p>
        <ul className="mt-4 grid gap-3 sm:grid-cols-3">
          <li className="rounded-2xl border border-border bg-white p-4 text-sm">
            <p className="font-medium">Diabetes</p>
            <p className="mt-1 text-foreground/70">Yes means survey-coded prediabetes or diabetes.</p>
          </li>
          <li className="rounded-2xl border border-border bg-white p-4 text-sm">
            <p className="font-medium">Hypertension</p>
            <p className="mt-1 text-foreground/70">Yes means survey-coded high blood pressure.</p>
          </li>
          <li className="rounded-2xl border border-border bg-white p-4 text-sm">
            <p className="font-medium">Heart disease</p>
            <p className="mt-1 text-foreground/70">Yes means angiographic disease present on Cleveland data.</p>
          </li>
        </ul>
      </header>
      {children}
    </div>
  );
}
