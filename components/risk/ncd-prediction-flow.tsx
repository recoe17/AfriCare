const STEPS = [
  {
    title: "Open a DEMO-CHART patient",
    body: "Ten demonstration charts are ready. Run risk assessment, or use Prediction lab for logistic regression and the decision tree.",
  },
  {
    title: "Missing fields stop the run",
    body: "Required answers are not filled in.",
  },
  {
    title: "A saved score is an estimate",
    body: "It is not a diagnosis.",
  },
] as const;

export function NcdPredictionFlow() {
  return (
    <section className="rounded-3xl border border-border bg-white/80 p-5" aria-labelledby="ncd-flow-heading">
      <h3 id="ncd-flow-heading" className="font-[family-name:var(--font-display)] text-xl font-semibold">
        How NCD prediction works
      </h3>
      <p className="mt-2 max-w-3xl text-sm leading-relaxed text-foreground/70">
        Diabetes, hypertension, and heart-disease scores. Estimates, not diagnoses.
      </p>
      <ol className="mt-5 grid gap-3">
        {STEPS.map((step, index) => (
          <li key={step.title} className="rise grid grid-cols-[auto_1fr] gap-3" style={{ animationDelay: `${index * 70}ms` }}>
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#08382b] text-sm font-semibold text-white">
              {index + 1}
            </span>
            <div>
              <p className="font-medium">{step.title}</p>
              <p className="mt-1 text-sm leading-relaxed text-foreground/70">{step.body}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
