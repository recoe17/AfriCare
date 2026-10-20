"use client";

import { useMemo, useState } from "react";

import { researchFeatureHint, researchFeatureLabel } from "@/lib/research/feature-labels";
import type { LabModel, LabPrediction } from "@/server/research/lab";

type SampleResponse = {
  features?: Record<string, number>;
  notice?: string;
  origin?: string;
  message?: string;
  code?: string;
};

type ErrorBody = {
  message?: string;
  code?: string;
  details?: { missingFeatures?: string[]; unexpectedFeatures?: string[] };
};

export function PredictionLab({ catalogue }: { catalogue: LabModel[] }) {
  const [disease, setDisease] = useState(catalogue[0]?.disease ?? "DIABETES");
  const models = useMemo(
    () => catalogue.filter((model) => model.disease === disease),
    [catalogue, disease],
  );
  const [modelId, setModelId] = useState(models[0]?.modelId ?? "");
  const selected =
    catalogue.find((model) => model.modelId === modelId && model.disease === disease) ?? models[0] ?? null;
  const [values, setValues] = useState<Record<string, string>>({});
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<LabPrediction | null>(null);
  const [pending, setPending] = useState(false);

  function chooseDisease(next: string) {
    const nextDisease = next as LabModel["disease"];
    setDisease(nextDisease);
    const first = catalogue.find((model) => model.disease === nextDisease);
    setModelId(first?.modelId ?? "");
    setValues({});
    setResult(null);
    setNotice(null);
    setError(null);
  }

  function chooseModel(next: string) {
    setModelId(next);
    setValues({});
    setResult(null);
    setNotice(null);
    setError(null);
  }

  async function loadSample() {
    if (!selected) return;
    setPending(true);
    setError(null);
    setResult(null);
    try {
      const response = await fetch(`/api/v1/research/lab/sample?modelId=${encodeURIComponent(selected.modelId)}`);
      const body = (await response.json()) as SampleResponse;
      if (!response.ok || !body.features) {
        setError(body.message ?? "A prepared sample could not be loaded.");
        return;
      }
      const next: Record<string, string> = {};
      for (const name of selected.features) {
        const value = body.features[name];
        if (typeof value !== "number" || !Number.isFinite(value)) {
          setError("The prepared sample is incomplete. Missing values were not filled in.");
          return;
        }
        next[name] = String(value);
      }
      setValues(next);
      setNotice(body.notice ?? "Prepared research evaluation row. This is not an AfriCare patient.");
    } catch {
      setError("A prepared sample could not be loaded.");
    } finally {
      setPending(false);
    }
  }

  async function predict() {
    if (!selected) return;
    setPending(true);
    setError(null);
    setResult(null);
    const features: Record<string, number> = {};
    for (const name of selected.features) {
      const raw = values[name]?.trim() ?? "";
      if (raw.length === 0) {
        setError(`Feature ${name} is missing. Missing values are not filled in, and the model was not called.`);
        setPending(false);
        return;
      }
      const value = Number(raw);
      if (!Number.isFinite(value)) {
        setError(`Feature ${name} must be a finite number.`);
        setPending(false);
        return;
      }
      features[name] = value;
    }
    try {
      const response = await fetch("/api/v1/research/lab/predict", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ modelId: selected.modelId, features }),
      });
      const body = (await response.json()) as LabPrediction & ErrorBody;
      if (!response.ok) {
        const missing = body.details?.missingFeatures?.join(", ");
        setError(
          missing
            ? `${body.message ?? "The feature vector was rejected."} Missing: ${missing}.`
            : (body.message ?? "The model service rejected this vector."),
        );
        return;
      }
      if (body.savedToClinicalRecord !== false) {
        setError("Unexpected response from the prediction lab. Nothing was shown as a clinical save.");
        return;
      }
      setResult(body);
    } catch {
      setError("The model service is unavailable. Nothing was saved.");
    } finally {
      setPending(false);
    }
  }

  if (!selected) {
    return <p className="text-sm">No registered models are available for the prediction lab.</p>;
  }

  return (
    <section id="prediction-lab" className="grid gap-4 rounded-3xl border border-border bg-white p-5" aria-labelledby="prediction-lab-heading">
      <div>
        <h2 id="prediction-lab-heading" className="font-[family-name:var(--font-display)] text-2xl font-semibold">
          AI Prediction Lab
        </h2>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-foreground/75">
          Demonstrate live inference with a registered research model. Choose a disease and model, load a prepared research
          evaluation sample or type a complete feature vector, then run the prediction. AfriCare calls the model service from
          the server only. This is not a patient chart assessment and does not save a clinical risk record.
        </p>
      </div>

      <ol className="grid gap-2 text-sm text-foreground/80 sm:grid-cols-3">
        <li className="rounded-2xl border border-border/80 bg-brand-muted/40 px-3 py-2">
          <span className="font-medium text-brand">1. Choose</span>
          <p className="mt-1">Pick diabetes, hypertension, or cardiovascular disease, then a registered model.</p>
        </li>
        <li className="rounded-2xl border border-border/80 bg-brand-muted/40 px-3 py-2">
          <span className="font-medium text-brand">2. Enter features</span>
          <p className="mt-1">Load a prepared research evaluation sample, or enter every required research feature. Missing values are not filled in.</p>
        </li>
        <li className="rounded-2xl border border-border/80 bg-brand-muted/40 px-3 py-2">
          <span className="font-medium text-brand">3. Run prediction</span>
          <p className="mt-1">Review the research demonstration result. It is not written to any patient record.</p>
        </li>
      </ol>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1 text-sm">
          Disease
          <select
            className="rounded-lg border border-border px-3 py-2"
            value={disease}
            onChange={(event) => chooseDisease(event.target.value)}
          >
            <option value="DIABETES">Diabetes</option>
            <option value="HYPERTENSION">Hypertension</option>
            <option value="CARDIOVASCULAR_DISEASE">Cardiovascular disease</option>
          </select>
        </label>
        <label className="grid gap-1 text-sm">
          Registered model
          <select
            className="rounded-lg border border-border px-3 py-2"
            value={selected.modelId}
            onChange={(event) => chooseModel(event.target.value)}
          >
            {models.map((model) => (
              <option key={model.modelId} value={model.modelId}>
                {model.algorithmLabel} ({model.modelId})
              </option>
            ))}
          </select>
        </label>
      </div>

      <p className="text-sm text-foreground/70">
        Schema {selected.featureSchemaVersion}. {selected.features.length} research features required. Status{" "}
        {selected.status.replaceAll("_", " ").toLowerCase()}. Fields come from this model’s registered schema — clinic chart
        values are not substituted.
      </p>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="rounded-lg border border-border bg-white px-3 py-2 text-sm"
          disabled={pending}
          onClick={() => void loadSample()}
        >
          Load prepared research sample
        </button>
        <button
          type="button"
          className="rounded-lg bg-brand px-3 py-2 text-sm font-medium text-white disabled:opacity-60"
          disabled={pending}
          onClick={() => void predict()}
        >
          {pending ? "Working…" : "Run research prediction"}
        </button>
      </div>

      {notice ? (
        <p className="rounded-lg border border-border bg-brand-muted/50 px-3 py-2 text-sm text-foreground/80" role="status">
          {notice}
        </p>
      ) : null}
      {error ? (
        <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">
          {error}
        </p>
      ) : null}

      <p className="text-sm text-foreground/70">
        Each box keeps the research code the model expects. The label explains the research meaning. A survey or Cleveland
        code is not a clinic measurement. Empty boxes are not filled with defaults.
      </p>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {selected.features.map((name) => {
          const hint = researchFeatureHint(name);
          return (
            <label key={name} className="grid gap-1 text-sm">
              <span className="font-medium">{researchFeatureLabel(name)}</span>
              <span className="font-mono text-xs text-foreground/50">{name}</span>
              {hint ? <span className="text-xs leading-snug text-foreground/60">{hint}</span> : null}
              <input
                className="rounded-lg border border-border px-3 py-2"
                inputMode="decimal"
                aria-label={researchFeatureLabel(name)}
                value={values[name] ?? ""}
                onChange={(event) => setValues((current) => ({ ...current, [name]: event.target.value }))}
              />
            </label>
          );
        })}
      </div>

      {result ? (
        <article className="rounded-3xl border border-l-4 border-border border-l-brand bg-white p-5" aria-label="Research prediction">
          <h3 className="text-lg font-semibold">Research demonstration result</h3>
          <p className="mt-2 text-sm text-foreground/75">{result.disclaimer}</p>
          {result.clinicalBoundary ? (
            <p className="mt-2 text-sm text-foreground/75">Research limitation from the model service: {result.clinicalBoundary}</p>
          ) : null}
          <dl className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-foreground/60">Model</dt>
              <dd className="font-mono text-xs">{result.modelId}</dd>
            </div>
            <div>
              <dt className="text-foreground/60">Algorithm</dt>
              <dd>{result.algorithm}</dd>
            </div>
            <div>
              <dt className="text-foreground/60">Disease target</dt>
              <dd>{result.disease}</dd>
            </div>
            <div>
              <dt className="text-foreground/60">Predicted class</dt>
              <dd>
                {result.predictedClass} — {result.classMeaning}
              </dd>
            </div>
            <div>
              <dt className="text-foreground/60">Model-estimated probability</dt>
              <dd>{result.probability.toFixed(4)}</dd>
            </div>
            <div>
              <dt className="text-foreground/60">Classification threshold</dt>
              <dd>{result.threshold.toFixed(2)}</dd>
            </div>
            {result.modelVersion ? (
              <div>
                <dt className="text-foreground/60">Model version</dt>
                <dd className="font-mono text-xs">{result.modelVersion}</dd>
              </div>
            ) : null}
            <div>
              <dt className="text-foreground/60">Feature schema</dt>
              <dd className="font-mono text-xs">{result.featureSchemaVersion}</dd>
            </div>
          </dl>
          <p className="mt-4 rounded-lg border border-border bg-brand-muted/50 px-3 py-2 text-sm font-medium" role="status">
            Saved to a patient record: no. This research demonstration was not stored as a clinical assessment.
          </p>
        </article>
      ) : null}
    </section>
  );
}
