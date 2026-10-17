import type { ReactNode } from "react";

import { ConfusionHeatmap, MetricComparison } from "@/components/charts/analytics";
import { diseasePresentationLabel } from "@/lib/presentation/disease-label";
import type { ResearchBrief } from "@/server/research/brief";

function metric(value: number) {
  return value.toFixed(4);
}

function count(value: number) {
  return value.toLocaleString("en-GB");
}

function algorithmName(algorithm: string) {
  return algorithm === "logistic_regression" ? "Logistic regression" : "Decision tree";
}

function diseaseName(disease: string) {
  if (disease === "diabetes") return "Diabetes";
  if (disease === "hypertension") return "Hypertension";
  if (disease === "cardiovascular_disease") return "Cardiovascular disease";
  return diseasePresentationLabel(disease);
}

function Evidence({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="rounded-3xl border border-border bg-white p-5">
      <summary className="cursor-pointer font-[family-name:var(--font-display)] text-xl font-semibold">{title}</summary>
      <div className="mt-4 grid gap-4">{children}</div>
    </details>
  );
}

export function ResearchBriefView({ brief, children }: { brief: ResearchBrief; children?: ReactNode }) {
  return (
    <div className="grid gap-8">
        <header>
        <p className="text-sm font-medium tracking-[0.16em] text-brand uppercase">AI research and risk assessment</p>
        <h1 className="mt-2 font-[family-name:var(--font-display)] text-4xl font-semibold tracking-tight">Research evidence</h1>
        <p className="mt-3 max-w-3xl text-sm leading-relaxed text-foreground/75">
          The browser reads this page from AfriCare. It does not open model files and it does not call the model service. Training artefacts and held-out scores are separate from a result stored on a patient chart.
        </p>
      </header>
      {children}
      <MetricComparison rows={brief.heldOut} />
      <section className="grid gap-4" aria-labelledby="comparison-heading">
        <h2 id="comparison-heading" className="font-[family-name:var(--font-display)] text-2xl font-semibold">Held-out comparison</h2>
        <p className="max-w-3xl text-sm leading-relaxed text-foreground/75">
          {brief.limitations.zimbabwe} Logistic regression is the further-development candidate for diabetes and hypertension. Cardiovascular disease has no clear winner because the held-out sample is small.
        </p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <caption className="mb-2 text-left font-medium">Held-out test metrics at threshold {brief.threshold.toFixed(2)}</caption>
            <thead>
              <tr className="border-b border-border">
                <th className="py-2">Model</th>
                <th>Accuracy</th>
                <th>Precision</th>
                <th>Recall</th>
                <th>F1</th>
                <th>ROC-AUC</th>
                <th>PR-AUC</th>
                <th>Brier</th>
              </tr>
            </thead>
            <tbody>
              {brief.heldOut.map((row) => (
                <tr key={row.modelId} className="border-b border-border/70">
                  <td className="py-2 font-mono text-xs">{row.modelId}</td>
                  <td>{metric(row.accuracy)}</td>
                  <td>{metric(row.precision)}</td>
                  <td>{metric(row.recall)}</td>
                  <td>{metric(row.f1)}</td>
                  <td>{metric(row.rocAuc)}</td>
                  <td>{metric(row.prAuc)}</td>
                  <td>{metric(row.brier)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="grid gap-3 md:grid-cols-2">
          {brief.heldOut.map((row) => (
            <article key={`${row.modelId}-matrix`} className="rounded-2xl border border-border bg-white p-4 text-sm">
              <h3 className="font-medium">{row.modelId}</h3>
              <p className="mt-1 text-foreground/65">{row.label}. Test rows {count(row.nTest)}. Specificity {metric(row.specificity)}.</p>
              <p className="mt-1 text-xs text-foreground/60">Held-out accuracy {metric(row.accuracy)}. The heatmap uses the saved confusion counts, not a live prediction. Darker cells are the larger counts in this model.</p>
              <ConfusionHeatmap modelId={row.modelId} counts={row.confusion} />
              <table className="mt-3 w-full text-left text-sm">
                <caption className="mb-2 text-left font-medium">Confusion matrix counts</caption>
                <thead>
                  <tr className="border-b border-border">
                    <th className="py-1"></th>
                    <th>Predicted no</th>
                    <th>Predicted yes</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="border-b border-border/70">
                    <th className="py-1">Actual no</th>
                    <td>True negative {count(row.confusion.tn)}</td>
                    <td>False positive {count(row.confusion.fp)}</td>
                  </tr>
                  <tr>
                    <th className="py-1">Actual yes</th>
                    <td>False negative {count(row.confusion.fn)}</td>
                    <td>True positive {count(row.confusion.tp)}</td>
                  </tr>
                </tbody>
              </table>
            </article>
          ))}
        </div>
        <ul className="grid gap-2 text-sm">
          {brief.recommendations.map((item) => (
            <li key={item.disease} className="rounded-2xl border border-border bg-white px-4 py-3">
              <p className="font-medium">{diseaseName(item.disease)}</p>
              <p className="mt-1 text-foreground/75">{item.language}. {item.rationale}</p>
            </li>
          ))}
        </ul>
      </section>

      <Evidence title="How the system is organised">
        <p className="max-w-3xl text-sm leading-relaxed text-foreground/75">
          Next.js keeps the session, the medical record, the surveillance rules, and the saved results in PostgreSQL. When a chart already contains every research feature, Next.js asks the FastAPI service to score that vector. Surveillance never calls the model service, and a risk result never becomes a cholera or typhoid case.
        </p>
      </Evidence>

      <Evidence title="Dataset preparation">
        <p className="max-w-3xl text-sm leading-relaxed text-foreground/75">
          Figures below are read from the Phase 4B preparation manifests and leakage reports. They describe public research tables, not AfriCare patients.
        </p>
        {brief.datasets.map((dataset) => (
          <article key={dataset.datasetId} className="rounded-3xl border border-border bg-white p-5">
            <h3 className="text-lg font-semibold">{dataset.title}</h3>
            <p className="mt-1 text-sm text-foreground/60">{dataset.datasetId}</p>
            <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-foreground/60">Raw rows</dt>
                <dd>{count(dataset.rawRows)}</dd>
              </div>
              <div>
                <dt className="text-foreground/60">Rows after preparation</dt>
                <dd>{count(dataset.preparedRows)}</dd>
              </div>
              <div>
                <dt className="text-foreground/60">Duplicate rows dropped before the split</dt>
                <dd>{dataset.duplicatesDropped == null ? "Not recorded" : count(dataset.duplicatesDropped)}</dd>
              </div>
              <div>
                <dt className="text-foreground/60">Research features</dt>
                <dd>{dataset.features.length}</dd>
              </div>
              <div>
                <dt className="text-foreground/60">Target column</dt>
                <dd>{dataset.targetColumn}</dd>
              </div>
              <div>
                <dt className="text-foreground/60">Positive class</dt>
                <dd>{dataset.positiveMeaning}</dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-foreground/60">Negative class</dt>
                <dd>{dataset.negativeMeaning}. This target is not a clinical diagnosis.</dd>
              </div>
            </dl>
            <h4 className="mt-4 text-sm font-medium">Preprocessing</h4>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-foreground/75">
              {dataset.preprocessing.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
            <p className="mt-3 text-sm text-foreground/75">
              Split: {dataset.splitMethod.replaceAll("_", " ")}, seed {dataset.randomSeed}. Train {count(dataset.nTrain)}, validation {count(dataset.nValidation)}, test {count(dataset.nTest)}.
            </p>
            <p className="mt-2 text-sm text-foreground/75">
              Leakage control: {dataset.leakageExcluded.join(", ")} excluded. {dataset.leakageReason}
            </p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-foreground/75">
              {dataset.limitations.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
            <p className="mt-3 text-xs text-foreground/60">Features: {dataset.features.join(", ")}</p>
          </article>
        ))}
      </Evidence>

      <Evidence title="Model training">
        <p className="max-w-3xl text-sm leading-relaxed text-foreground/75">
          Logistic regression estimates the probability of the positive class from the prepared features, then classifies it at the documented threshold of {brief.threshold.toFixed(2)}. A decision tree reaches the same threshold by splitting those features into branches. Neither algorithm was retrained for this page, and neither model file is sent to the browser.
        </p>
        <table className="w-full text-left text-sm">
          <caption className="mb-2 text-left font-medium">Registered models</caption>
          <thead>
            <tr className="border-b border-border">
              <th className="py-2">Model</th>
              <th>Algorithm</th>
              <th>Disease</th>
              <th>Version</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {brief.models.map((model) => (
              <tr key={model.modelId} className="border-b border-border/70">
                <td className="py-2 font-mono text-xs">{model.modelId}</td>
                <td>{algorithmName(model.algorithm)}</td>
                <td>{diseaseName(model.disease)}</td>
                <td>{model.version}</td>
                <td>{model.status.replaceAll("_", " ").toLowerCase()}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="text-sm text-foreground/70">Every registered model is marked not clinically validated. A model id on this table is a training artefact, not a prediction for a named patient.</p>
      </Evidence>

      <Evidence title="Why an ordinary chart cannot be scored">
        <p className="max-w-3xl text-sm leading-relaxed text-foreground/75">
          None of the three diseases has a safe mapping onto the full research feature list. A request on an ordinary chart stops with missing features. No value is invented, the model service is not called, and no assessment is saved.
        </p>
        {brief.compatibility.map((item) => (
          <article key={item.disease} className="rounded-3xl border border-border bg-white p-5">
            <h3 className="font-semibold">{diseasePresentationLabel(item.disease)}</h3>
            <p className="mt-1 text-sm text-foreground/65">Safe full mapping: no. Models: {item.modelIds.join(", ")}.</p>
            <p className="mt-2 text-sm">Recorded when present: {item.availableWhenRecorded.join(", ")}.</p>
            <ul className="mt-3 grid gap-2 text-sm">
              {item.blockedFeatures.map((feature) => (
                <li key={feature.feature}>
                  <span className="font-medium">{feature.feature}.</span> {feature.reason}
                </li>
              ))}
            </ul>
            <p className="mt-3 text-sm text-foreground/75">{item.nextStep}</p>
          </article>
        ))}
      </Evidence>

      <Evidence title="Software evaluation for the Zimbabwean setting">
        <p className="max-w-3xl text-sm leading-relaxed text-foreground/75">
          Phase 7 checked that sign-in, facility scope, the clinical record, the missing-features stop, surveillance, and dashboard counts still work together. It also reloaded the registered models and compared held-out point metrics with the saved reports. That is software verification.
        </p>
        <p className="max-w-3xl text-sm leading-relaxed text-foreground/75">
          Local clinical validation in Zimbabwe has not been performed. These models were trained on U.S. survey data and a small Cleveland heart-disease sample. The provisional cholera and typhoid thresholds require public-health approval before operational use. They are not official outbreak criteria, and a signal is not a confirmed outbreak.
        </p>
      </Evidence>
    </div>
  );
}
