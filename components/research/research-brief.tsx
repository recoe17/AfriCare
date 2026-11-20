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
        <p className="text-sm font-medium tracking-[0.16em] text-brand uppercase">Prediction lab</p>
        <h1 className="mt-2 font-[family-name:var(--font-display)] text-4xl font-semibold tracking-tight">
          Likely diabetes, hypertension, and heart disease
        </h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-foreground/75">
          The board below groups demonstration people as class 1 (likely) or class 0 at threshold 0.50. One person can
          appear under more than one condition. This is not a diagnosis and not the ordinary clinic register.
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

      <Evidence title="Held-out scores">
        <p className="max-w-2xl text-sm leading-relaxed text-foreground/75">
          Saved test metrics only. Not a percentage of AfriCare patients and not Zimbabwean clinical validation.
        </p>
        <MetricComparison rows={brief.heldOut} />
        <div className="overflow-x-auto rounded-3xl border border-border bg-white p-4">
          <table className="w-full min-w-[720px] text-left text-sm">
            <caption className="mb-2 text-left font-medium">Test metrics at threshold {brief.threshold.toFixed(2)}</caption>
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
        <ul className="grid gap-2 text-sm md:grid-cols-3">
          {brief.recommendations.map((item) => (
            <li key={item.disease} className="rounded-2xl border border-border bg-white px-4 py-3">
              <p className="font-medium">{diseaseName(item.disease)}</p>
              <p className="mt-1 text-foreground/75">{item.language}</p>
            </li>
          ))}
        </ul>
      </Evidence>

      <Evidence title="Confusion matrices">
        <p className="max-w-2xl text-sm text-foreground/75">
          Saved confusion counts from held-out evaluation. Darker cells are larger counts. These are not live predictions.
        </p>
        <div className="grid gap-3 md:grid-cols-2">
          {brief.heldOut.map((row) => (
            <article key={`${row.modelId}-matrix`} className="rounded-2xl border border-border bg-white p-4 text-sm">
              <h3 className="font-medium">{row.modelId}</h3>
              <p className="mt-1 text-foreground/65">
                {row.label}. Test rows {count(row.nTest)}. Held-out accuracy {metric(row.accuracy)}.
              </p>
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
              Split: {dataset.splitMethod.replaceAll("_", " ")}, seed {dataset.randomSeed}. Train {count(dataset.nTrain)},
              validation {count(dataset.nValidation)}, test {count(dataset.nTest)}.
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

      <Evidence title="Registered models">
        <table className="w-full text-left text-sm">
          <caption className="mb-2 text-left font-medium">Training artefacts on this page</caption>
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
        <p className="text-sm text-foreground/70">Every registered model is marked not clinically validated.</p>
      </Evidence>

      <Evidence title="Why an ordinary chart cannot be scored">
        <p className="max-w-3xl text-sm leading-relaxed text-foreground/75">
          An ordinary AfriCare chart is scored only when every required research field is recorded. Until then the request
          stops, no value is invented, and nothing is saved. A complete person can be classed for diabetes, hypertension,
          and cardiovascular disease, including more than one condition.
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

      <Evidence title="Limits for Zimbabwe">
        <p className="max-w-3xl text-sm leading-relaxed text-foreground/75">
          Local clinical validation in Zimbabwe has not been performed. These models were trained on U.S. survey data and a small Cleveland heart-disease sample. {brief.limitations.zimbabwe}
        </p>
      </Evidence>
    </div>
  );
}
