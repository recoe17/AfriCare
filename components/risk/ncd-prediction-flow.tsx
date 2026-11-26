const STEPS = [
  {
    title: "Run an AI score on the demonstration patient, or use Prediction lab",
    body: "Open the demonstration patient (number DEMO-CHART-001), choose diabetes or hypertension, and press Run risk assessment. Prediction lab scores a prepared research sample the same way.",
  },
  {
    title: "This chart does not invent survey answers",
    body: "Diabetes and hypertension models were trained on US BRFSS questions AfriCare does not collect. If those fields are missing here, the run stops. Nothing is guessed.",
  },
  {
    title: "A saved result is decision support only",
    body: "When a complete vector exists, the estimate is stored on the chart. It is not a diagnosis and not Zimbabwean clinical validation.",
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
