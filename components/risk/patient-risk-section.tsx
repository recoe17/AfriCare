"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, useTransition, type FormEvent } from "react";

import { RiskAssessmentResults, type RiskAssessmentView } from "@/components/risk/risk-assessment-results";
import { DEMO_SCORABLE_MRN, isDemoScorableChart } from "@/lib/risk/demo-scorable-chart";
import {
  CLINICAL_DISCLAIMER,
  CVD_CANDIDATE_NOTE,
  CVD_MODEL_OPTIONS,
  DISEASE_OPTIONS,
  type RiskDiseaseId,
  buildRiskAssessmentRequest,
  clinicianFacingRiskError,
  diseaseLabel,
  historyRequest,
  validateDiseaseSelection,
} from "@/lib/risk/presentation";

type EncounterOption = {
  id: string;
  encounterType: string;
  encounterAt: string;
  status: string;
};

type ListResponse = {
  items?: RiskAssessmentView[];
  clinicalDisclaimer?: string;
  code?: string;
  message?: string;
  details?: { missingFeatures?: string[]; modelId?: string };
};

function newIdempotencyKey() {
  return crypto.randomUUID();
}

export function PatientRiskSection({
  patientId,
  canRead,
  canCreate,
  patientActive,
  canReadEncounters,
  identifierValues = [],
}: {
  patientId: string;
  canRead: boolean;
  canCreate: boolean;
  patientActive: boolean;
  canReadEncounters: boolean;
  identifierValues?: string[];
}) {
  const scorableDemo = isDemoScorableChart(identifierValues);
  const [diseases, setDiseases] = useState<RiskDiseaseId[]>(
    scorableDemo ? ["DIABETES", "HYPERTENSION", "CARDIOVASCULAR_DISEASE"] : [],
  );
  const [cvdModels, setCvdModels] = useState<string[]>(scorableDemo ? ["LR-CVD-001"] : []);
  const [encounterId, setEncounterId] = useState("");
  const [encounters, setEncounters] = useState<EncounterOption[]>([]);
  const [history, setHistory] = useState<RiskAssessmentView[]>([]);
  const [latest, setLatest] = useState<RiskAssessmentView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const idempotencyKey = useRef<string>(newIdempotencyKey());

  const fieldClass =
    "w-full rounded-lg border border-border bg-white px-3 py-2 text-sm outline-none ring-brand focus:ring-2";

  const loadHistory = useCallback(() => {
    if (!canRead) return;
    const request = historyRequest(patientId);
    startTransition(async () => {
      const response = await fetch(request.path, { method: request.method });
      const body = (await response.json()) as ListResponse;
      if (!response.ok) {
        setError(
          clinicianFacingRiskError({
            status: response.status,
            code: body.code,
            message: body.message,
          }),
        );
        return;
      }
      setHistory(body.items ?? []);
    });
  }, [canRead, patientId]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  useEffect(() => {
    if (!canCreate || !canReadEncounters) return;
    let cancelled = false;
    void (async () => {
      const response = await fetch(`/api/v1/patients/${patientId}/encounters?pageSize=20`);
      if (!response.ok || cancelled) return;
      const body = (await response.json()) as { items?: EncounterOption[] };
      if (!cancelled) {
        setEncounters((body.items ?? []).filter((item) => item.status !== "CANCELLED"));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [canCreate, canReadEncounters, patientId]);

  function toggleDisease(id: RiskDiseaseId) {
    setDiseases((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );
    if (id === "CARDIOVASCULAR_DISEASE") {
      setCvdModels([]);
    }
  }

  function toggleCvdModel(id: string) {
    setCvdModels((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id],
    );
  }

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setError(null);
    const selection = validateDiseaseSelection({ diseases, cvdModels });
    if (!selection.ok) {
      setFormError(selection.message);
      return;
    }
    const key = idempotencyKey.current;
    const payload = buildRiskAssessmentRequest({
      patientId,
      encounterId: encounterId || null,
      diseases,
      cvdModels,
      idempotencyKey: key,
    });
    startTransition(async () => {
      const response = await fetch("/api/v1/risk-assessments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = (await response.json()) as ListResponse & {
        assessment?: RiskAssessmentView;
        clinicalDisclaimer?: string;
      };
      if (!response.ok) {
        idempotencyKey.current = newIdempotencyKey();
        setFormError(
          clinicianFacingRiskError({
            status: response.status,
            code: body.code,
            message: body.message,
            details: body.details,
          }),
        );
        return;
      }
      if (body.assessment) {
        const disclaimer = body.clinicalDisclaimer ?? body.assessment.clinicalDisclaimer;
        setLatest(
          disclaimer
            ? { ...body.assessment, clinicalDisclaimer: disclaimer }
            : body.assessment,
        );
      }
      idempotencyKey.current = newIdempotencyKey();
      setDiseases(scorableDemo ? ["DIABETES", "HYPERTENSION", "CARDIOVASCULAR_DISEASE"] : []);
      setCvdModels(scorableDemo ? ["LR-CVD-001"] : []);
      setEncounterId("");
      loadHistory();
    });
  }

  if (!canRead && !canCreate) return null;

  return (
    <section id="risk-assessment" className="scroll-mt-24 space-y-4 rounded-2xl border border-border bg-surface/90 p-6">
      <div>
        <h3 className="text-lg font-medium">Risk assessment</h3>
        <p className="mt-1 text-sm text-foreground/70">
          {scorableDemo
            ? "This DEMO-CHART patient already has the research codes the models need. Press Run risk assessment. Then open Prediction lab to show the same numbers on logistic regression and the decision tree."
            : "Clinic vitals and notes are not the research vector. Filling this form does not invent BRFSS or Cleveland fields. Open a Ready-to-score DEMO-CHART patient, or type the grey placeholders in Prediction lab."}
        </p>
      </div>

      {scorableDemo ? (
        <p className="rounded-lg border border-border bg-white px-3 py-2 text-sm" role="note">
          {CLINICAL_DISCLAIMER}
        </p>
      ) : (
        <p className="flex flex-wrap gap-3 text-sm">
          <Link href={`/patients?q=${DEMO_SCORABLE_MRN}`} className="rounded-full bg-[#08382b] px-4 py-2 font-medium text-white">
            Open demonstration patient
          </Link>
          <Link href="/research" className="rounded-full border border-border bg-white px-4 py-2 font-medium">
            Open Prediction lab
          </Link>
        </p>
      )}

      {error ? (
        <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">
          {error}
        </p>
      ) : null}

      {canCreate && patientActive ? (
        <form onSubmit={onSubmit} className="space-y-4" aria-label="Request risk assessment">
          <fieldset>
            <legend className="text-sm font-medium">Diseases (1–3)</legend>
            <div className="mt-2 space-y-2">
              {DISEASE_OPTIONS.map((disease) => (
                <label key={disease.id} className="flex items-start gap-2 text-sm">
                  <input
                    type="checkbox"
                    className="mt-1"
                    checked={diseases.includes(disease.id)}
                    onChange={() => toggleDisease(disease.id)}
                    disabled={pending}
                  />
                  <span>
                    <span className="font-medium">{disease.label}</span>
                    {disease.defaultModel ? (
                      <span className="block text-foreground/65">
                        Default model: {disease.defaultModel.algorithm} ({disease.defaultModel.id})
                      </span>
                    ) : (
                      <span className="block text-foreground/65">No default model. Choose a candidate below.</span>
                    )}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          {diseases.includes("CARDIOVASCULAR_DISEASE") ? (
            <fieldset>
              <legend className="text-sm font-medium">Cardiovascular disease candidate models</legend>
              <p className="mt-1 text-sm text-foreground/70">{CVD_CANDIDATE_NOTE}</p>
              <div className="mt-2 space-y-2">
                {CVD_MODEL_OPTIONS.map((model) => (
                  <label key={model.id} className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={cvdModels.includes(model.id)}
                      onChange={() => toggleCvdModel(model.id)}
                      disabled={pending}
                    />
                    <span>
                      {model.algorithm} <span className="font-mono text-xs">({model.id})</span>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>
          ) : null}

          {canReadEncounters ? (
            <div>
              <label className="mb-1 block text-sm font-medium" htmlFor="risk-encounter">
                Encounter (optional)
              </label>
              <select
                id="risk-encounter"
                className={fieldClass}
                value={encounterId}
                disabled={pending}
                onChange={(event) => setEncounterId(event.target.value)}
              >
                <option value="">No encounter</option>
                {encounters.map((encounter) => (
                  <option key={encounter.id} value={encounter.id}>
                    {new Date(encounter.encounterAt).toLocaleString()} · {encounter.encounterType.replaceAll("_", " ")} · {encounter.status}
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          {formError ? (
            <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800" role="alert">
              {formError}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={pending}
            className="rounded-lg bg-brand px-4 py-2 text-sm font-medium text-white hover:opacity-90 disabled:opacity-60"
          >
            {pending ? "Running risk assessment…" : "Run risk assessment"}
          </button>
        </form>
      ) : canCreate && !patientActive ? (
        <p className="text-sm text-foreground/70">Risk assessment cannot be requested for an inactive patient.</p>
      ) : (
        <p className="text-sm text-foreground/70">You can review existing risk assessments. Requesting a new one requires create permission.</p>
      )}

      {latest ? (
        <div className="rounded-xl border border-border bg-white p-4">
          <RiskAssessmentResults assessment={latest} heading="Latest model-estimated risk" />
        </div>
      ) : null}

      {canRead ? (
        <div>
          <h4 className="text-sm font-medium">Risk assessment history</h4>
          {history.length === 0 ? (
            <p className="mt-2 text-sm text-foreground/65">No risk assessments recorded.</p>
          ) : (
            <ul className="mt-2 space-y-2">
              {history.map((item) => (
                <li key={item.id} className="rounded-lg border border-border bg-white px-3 py-2 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span>
                      {new Date(item.assessedAt).toLocaleString()} · {item.diseases.map(diseaseLabel).join(", ")}
                    </span>
                    <Link
                      href={`/patients/${patientId}/risk-assessments/${item.id}`}
                      className="text-brand underline"
                    >
                      View assessment
                    </Link>
                  </div>
                  <p className="mt-1 text-xs text-foreground/60">Read-only. Viewing does not rerun the model.</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </section>
  );
}
