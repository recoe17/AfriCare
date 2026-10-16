const STEPS = [
  {
    title: "Choose the disease",
    body: "Diabetes and hypertension use logistic regression by default. Cardiovascular disease has no winner, so the clinician must choose LR-CVD-001, DT-CVD-001, or both.",
  },
  {
    title: "Read the chart on the server",
    body: "Next.js builds the feature list from the record. Age, sex, and BMI can be used when they are actually recorded. Missing research questions are left missing.",
  },
  {
    title: "Stop if the model cannot be scored",
    body: "The registered models need a full research feature set. An ordinary chart usually cannot supply it. The request then ends with a missing-features message, the model is not called, and nothing is saved.",
  },
  {
    title: "Score only a complete vector",
    body: "When every required feature is present, the server sends that vector to the FastAPI service. The browser never calls the model and never sends a probability of its own.",
  },
  {
    title: "Store and show the estimate",
    body: "The saved result names the model, the probability, and a low or high classification. It is decision support. It does not diagnose, prescribe, or create a surveillance case.",
  },
] as const;

export function NcdPredictionFlow() {
  return (
    <section className="rounded-3xl border border-border bg-white/80 p-5" aria-labelledby="ncd-flow-heading">
      <h3 id="ncd-flow-heading" className="font-[family-name:var(--font-display)] text-xl font-semibold">
        How NCD prediction works
      </h3>
      <p className="mt-2 max-w-3xl text-sm leading-relaxed text-foreground/70">
        Non-communicable disease scoring covers diabetes, hypertension, and cardiovascular disease. The result is a model-estimated classification from a registered research model. It is not a Zimbabwean clinical validation and not a diagnosis.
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
