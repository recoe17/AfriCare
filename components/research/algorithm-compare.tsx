import { MODEL_COMPARE } from "@/lib/research/model-compare";

export function AlgorithmCompare() {
  return (
    <section className="grid gap-4 rounded-3xl border border-border bg-white p-5" aria-labelledby="algorithm-compare-heading">
      <div>
        <h2 id="algorithm-compare-heading" className="font-[family-name:var(--font-display)] text-2xl font-semibold">
          Logistic regression and the decision tree
        </h2>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-foreground/75">
          Both models answer yes or no at threshold {MODEL_COMPARE.threshold.toFixed(2)}. They were trained on US BRFSS
          survey rows (diabetes, hypertension) and UCI Cleveland (heart disease). This is not Zimbabwean clinical
          validation.
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <article className="rounded-2xl border border-border bg-brand-muted/30 p-4">
          <h3 className="font-medium">Logistic regression</h3>
          <p className="mt-2 text-sm leading-relaxed text-foreground/75">
            One equation. Each research field has a weight. The weights are added, then turned into a probability
            between 0 and 1. If the probability is at least 0.50, the answer is class 1 (yes).
          </p>
        </article>
        <article className="rounded-2xl border border-border bg-brand-muted/30 p-4">
          <h3 className="font-medium">Decision tree</h3>
          <p className="mt-2 text-sm leading-relaxed text-foreground/75">
            A list of if-then splits. Example: if survey HighBP is 1, go left; otherwise go right. The leaf is class 0
            or class 1. Easier to narrate, but it was the weaker model on diabetes and hypertension in this study.
          </p>
        </article>
      </div>
      <ul className="grid gap-3 sm:grid-cols-3">
        <li className="rounded-2xl border border-border p-4 text-sm">
          <p className="font-medium">Diabetes</p>
          <p className="mt-1 text-foreground/70">
            LR ROC-AUC {MODEL_COMPARE.diabetes.lrAuc.toFixed(2)} · tree {MODEL_COMPARE.diabetes.dtAuc.toFixed(2)}. LR is
            the candidate for further work.
          </p>
        </li>
        <li className="rounded-2xl border border-border p-4 text-sm">
          <p className="font-medium">Hypertension</p>
          <p className="mt-1 text-foreground/70">
            LR ROC-AUC {MODEL_COMPARE.hypertension.lrAuc.toFixed(2)} · tree {MODEL_COMPARE.hypertension.dtAuc.toFixed(2)}.
            LR is the candidate for further work.
          </p>
        </li>
        <li className="rounded-2xl border border-border p-4 text-sm">
          <p className="font-medium">Heart disease</p>
          <p className="mt-1 text-foreground/70">
            LR ROC-AUC {MODEL_COMPARE.cardiovascular_disease.lrAuc.toFixed(2)} · tree{" "}
            {MODEL_COMPARE.cardiovascular_disease.dtAuc.toFixed(2)}. {MODEL_COMPARE.cardiovascular_disease.note}
          </p>
        </li>
      </ul>
    </section>
  );
}
