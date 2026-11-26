"use client";

import { useMemo, useState } from "react";

import { pickDummyClinicPerson } from "@/lib/demo/clinic-placeholders";
import { summarizeIndividualScores } from "@/lib/research/individual-prediction";
import { researchFeatureHint, researchFeatureLabel } from "@/lib/research/feature-labels";
import { demoResearchFeaturesForModel } from "@/lib/risk/demo-scorable-chart";
import type { LabModel, LabPersonResult, LabPrediction } from "@/server/research/lab";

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

const QUESTION: Record<string, string> = {
  DIABETES: "Does this survey row look like prediabetes or diabetes?",
  HYPERTENSION: "Does this survey row look like high blood pressure?",
  CARDIOVASCULAR_DISEASE: "Does this Cleveland row look like angiographic heart disease?",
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
  const [person, setPerson] = useState<LabPersonResult | null>(null);
  const [pending, setPending] = useState(false);
  const [firstName, setFirstName] = useState("");
  const [surname, setSurname] = useState("");
  const personLabel = [firstName.trim(), surname.trim()].filter(Boolean).join(" ");

  function chooseDisease(next: string) {
    const nextDisease = next as LabModel["disease"];
    setDisease(nextDisease);
    const first = catalogue.find((model) => model.disease === nextDisease);
    setModelId(first?.modelId ?? "");
    setValues({});
    setResult(null);
    setPerson(null);
    setNotice(null);
    setError(null);
  }

  function chooseModel(next: string) {
    setModelId(next);
    setValues({});
    setResult(null);
    setPerson(null);
    setNotice(null);
    setError(null);
  }

  async function loadSample() {
    if (!selected) return;
    setPending(true);
    setError(null);
    setResult(null);
    setPerson(null);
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
      if (!firstName.trim() || !surname.trim()) {
        const dummy = pickDummyClinicPerson();
        setFirstName(dummy.firstName);
        setSurname(dummy.surname);
      }
      setNotice("Prepared research row. The name is a label only. It is not sent to the model.");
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
    setPerson(null);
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

  async function scorePerson() {
    setPending(true);
    setError(null);
    setResult(null);
    setPerson(null);
    try {
      const response = await fetch("/api/v1/research/lab/person", { method: "POST" });
      const body = (await response.json()) as LabPersonResult & ErrorBody;
      if (!response.ok) {
        setError(body.message ?? "This person could not be scored.");
        return;
      }
      if (body.savedToClinicalRecord !== false) {
        setError("Unexpected response from the prediction lab. Nothing was shown as a clinical save.");
        return;
      }
      setPerson(body);
      if (!firstName.trim() || !surname.trim()) {
        const dummy = pickDummyClinicPerson();
        setFirstName(dummy.firstName);
        setSurname(dummy.surname);
      }
      setNotice("Name is a label only. It is not sent to the model. Not saved to a chart.");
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
          Prediction Lab
        </h2>
        <p className="mt-2 max-w-2xl text-lg font-medium leading-snug">{QUESTION[disease]}</p>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-foreground/75">
          Load sample, switch the model, then run prediction. Empty boxes are not filled with defaults. Not saved to a
          chart.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid gap-1 text-sm">
          First name
          <input
            className="rounded-lg border border-border px-3 py-2"
            value={firstName}
            onChange={(event) => setFirstName(event.target.value)}
            autoComplete="off"
          />
        </label>
        <label className="grid gap-1 text-sm">
          Surname
          <input
            className="rounded-lg border border-border px-3 py-2"
            value={surname}
            onChange={(event) => setSurname(event.target.value)}
            autoComplete="off"
          />
        </label>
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
          Model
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

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          className="rounded-lg border border-border bg-white px-3 py-2 text-sm"
          disabled={pending}
          onClick={() => void loadSample()}
        >
          Load sample
        </button>
        <button
          type="button"
          className="rounded-lg bg-brand px-3 py-2 text-sm font-medium text-white disabled:opacity-60"
          disabled={pending}
          onClick={() => void predict()}
        >
          {pending ? "Working…" : "Run prediction"}
        </button>
        <button
          type="button"
          className="rounded-lg bg-[#08382b] px-3 py-2 text-sm font-medium text-white disabled:opacity-60"
          disabled={pending}
          onClick={() => void scorePerson()}
        >
          {pending ? "Working…" : "Score this person on all three"}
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

      <details open className="rounded-2xl border border-border/80 bg-brand-muted/20 p-3">
        <summary className="cursor-pointer text-sm font-medium">
          Research features ({selected.features.length}) — empty boxes are not filled with defaults
        </summary>
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {selected.features.map((name) => {
            const hint = researchFeatureHint(name);
            const sample = demoResearchFeaturesForModel(selected.modelId);
            const placeholder = sample && typeof sample[name] === "number" ? String(sample[name]) : "";
            return (
              <label key={name} className="grid gap-1 text-sm">
                <span className="font-medium">{researchFeatureLabel(name)}</span>
                <span className="font-mono text-xs text-foreground/50">{name}</span>
                {hint ? <span className="text-xs leading-snug text-foreground/60">{hint}</span> : null}
                <input
                  className="rounded-lg border border-border px-3 py-2"
                  inputMode="decimal"
                  aria-label={researchFeatureLabel(name)}
                  placeholder={placeholder}
                  value={values[name] ?? ""}
                  onChange={(event) => setValues((current) => ({ ...current, [name]: event.target.value }))}
                />
              </label>
            );
          })}
        </div>
      </details>

      {result ? (
        <article className="rounded-3xl border border-l-4 border-border border-l-brand bg-white p-5" aria-label="Research prediction">
          <p className="text-sm text-foreground/60">{personLabel ? `Answer for ${personLabel}` : "Answer"}</p>
          <h3 className="mt-1 font-[family-name:var(--font-display)] text-4xl font-semibold">
            {result.predictedClass === 1 ? "Yes" : "No"}
          </h3>
          <p className="mt-2 text-sm leading-relaxed text-foreground/80">{result.classMeaning}</p>
          <p className="mt-3 text-sm text-foreground/75">
            Probability {result.probability.toFixed(2)} against threshold {result.threshold.toFixed(2)}. Model {result.modelId}.
            Not saved to a chart. Not a diagnosis.
          </p>
        </article>
      ) : null}

      {person ? <PersonScoreCard person={person} label={personLabel} /> : null}
    </section>
  );
}

function PersonScoreCard({ person, label }: { person: LabPersonResult; label: string }) {
  const summary = summarizeIndividualScores(
    person.scores.map((score) => ({
      disease: score.disease,
      modelId: score.modelId,
      probability: score.probability,
      predictedClass: score.predictedClass,
      missingFeatures: score.missingFeatures,
    })),
  );
  return (
    <article className="rounded-3xl border border-l-4 border-border border-l-brand bg-white p-5" aria-label="Person score">
      <p className="text-sm text-foreground/60">{label ? label : "This person"}</p>
      <h3 className="mt-1 font-[family-name:var(--font-display)] text-3xl font-semibold">
        {summary.likelyLabels.length === 0
          ? "No likely condition at 0.50"
          : summary.likelyLabels.join(" + ")}
      </h3>
      <p className="mt-2 text-sm text-foreground/75">
        {summary.moreThanOne
          ? "More than one condition is class 1 for this person."
          : "This person is on at most one likely list."}{" "}
        Threshold {person.threshold.toFixed(2)}. Not saved to a chart. Not a diagnosis.
      </p>
      <ul className="mt-4 grid gap-2 sm:grid-cols-3">
        {person.scores.map((score) => (
          <li key={score.disease} className="rounded-2xl border border-border px-3 py-2 text-sm">
            <p className="font-medium">{score.diseaseLabel}</p>
            {score.scored ? (
              <p className="mt-1">
                {score.predictedClass === 1 ? "Likely (class 1)" : "Not likely (class 0)"} ·{" "}
                {score.probability != null ? score.probability.toFixed(2) : "—"}
              </p>
            ) : (
              <p className="mt-1 text-foreground/70">
                Not scored. Missing {score.missingFeatures.length} required field
                {score.missingFeatures.length === 1 ? "" : "s"}.
              </p>
            )}
          </li>
        ))}
      </ul>
    </article>
  );
}
