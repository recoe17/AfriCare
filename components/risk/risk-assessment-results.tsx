import type { DemoDiseaseId } from "@/lib/research/demo-prediction-overview";
import { summarizeIndividualScores, type IndividualConditionScore } from "@/lib/research/individual-prediction";
import { DEMONSTRATION_BANNER, isInsertedDemonstration } from "@/lib/risk/demonstration";
import {
  CLINICAL_DISCLAIMER,
  CVD_CANDIDATE_NOTE,
  EXPLAINABILITY_LIMITATIONS,
  algorithmLabel,
  classificationLabel,
  diseaseLabel,
  formatProbabilityPercent,
} from "@/lib/risk/presentation";

export type RiskPredictionView = {
  id: string;
  disease: string;
  algorithm: string;
  modelName: string;
  modelVersion: string | null;
  riskClassification: string;
  probabilityScore: number | null;
  predictedAt: string;
};

export type RiskAssessmentView = {
  id: string;
  patientId: string;
  encounterId: string | null;
  assessedAt: string;
  status: string;
  diseases: string[];
  predictions: RiskPredictionView[];
  clinicalDisclaimer?: string | undefined;
  notes?: string | null;
};

export function RiskAssessmentResults({
  assessment,
  heading = "Model-estimated risk",
}: {
  assessment: RiskAssessmentView;
  heading?: string;
}) {
  const includesCvd = assessment.diseases.includes("CARDIOVASCULAR_DISEASE");
  const demonstration = isInsertedDemonstration(assessment);
  return (
    <article className="space-y-4" aria-label="Risk assessment results">
      <header>
        <h3 className="text-lg font-medium">{demonstration ? DEMONSTRATION_BANNER : heading}</h3>
        {demonstration ? (
          <p className="mt-2 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-950" role="note">
            This stored sample was inserted for the prototype. It is not a successful live prediction, and the model service was not called.
          </p>
        ) : null}
        <p className="mt-1 text-sm text-foreground/70">
          Assessment {new Date(assessment.assessedAt).toLocaleString()}
          {assessment.encounterId ? ` · Encounter ${assessment.encounterId}` : " · No encounter linked"}
          {" · "}
          {assessment.status}
        </p>
      </header>

      {assessment.notes ? (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-950" role="note">
          {assessment.notes}
        </p>
      ) : null}

      <p className="rounded-lg border border-border bg-white px-3 py-2 text-sm" role="note">
        {assessment.clinicalDisclaimer ?? CLINICAL_DISCLAIMER}
      </p>

      {assessment.predictions.length > 0 ? (
        <PersonConditionSummary assessment={assessment} />
      ) : null}

      <ul className="space-y-3">
        {assessment.predictions.map((prediction) => (
          <li key={prediction.id} className="rounded-xl border border-border bg-white p-4">
            <h4 className="font-medium">{diseaseLabel(prediction.disease)}</h4>
            <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-foreground/60">Algorithm</dt>
                <dd>{algorithmLabel(prediction.algorithm)}</dd>
              </div>
              <div>
                <dt className="text-foreground/60">Model ID</dt>
                <dd className="font-mono text-xs">{prediction.modelName}</dd>
              </div>
              <div>
                <dt className="text-foreground/60">Probability</dt>
                <dd>
                  {formatProbabilityPercent(prediction.probabilityScore)}
                  {prediction.probabilityScore != null
                    ? ` (${prediction.probabilityScore.toFixed(4)})`
                    : ""}
                </dd>
                {prediction.probabilityScore != null ? (
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-brand-muted" aria-hidden="true">
                    <div
                      className="chart-bar h-2 rounded-full bg-brand"
                      style={{ width: `${Math.max(0, Math.min(1, prediction.probabilityScore)) * 100}%` }}
                    />
                  </div>
                ) : null}
              </div>
              <div>
                <dt className="text-foreground/60">Risk classification</dt>
                <dd>
                  <span className="font-medium">{classificationLabel(prediction.riskClassification)}</span>
                  <span className="text-foreground/60"> ({prediction.riskClassification})</span>
                </dd>
              </div>
              <div>
                <dt className="text-foreground/60">Predicted at</dt>
                <dd>{new Date(prediction.predictedAt).toLocaleString()}</dd>
              </div>
              {prediction.modelVersion ? (
                <div>
                  <dt className="text-foreground/60">Model version</dt>
                  <dd>{prediction.modelVersion}</dd>
                </div>
              ) : null}
            </dl>
          </li>
        ))}
      </ul>

      <section aria-label="Explainability">
        <h4 className="text-sm font-medium">What this result means</h4>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-foreground/80">
          {EXPLAINABILITY_LIMITATIONS.map((item) => (
            <li key={item}>{item}</li>
          ))}
          {includesCvd ? <li>{CVD_CANDIDATE_NOTE}</li> : null}
        </ul>
      </section>

      <p className="text-xs text-foreground/60">
        Historical record. Opening this assessment does not rerun the model.
      </p>
    </article>
  );
}

function asDemoDisease(value: string): DemoDiseaseId | null {
  if (value === "DIABETES" || value === "HYPERTENSION" || value === "CARDIOVASCULAR_DISEASE") return value;
  return null;
}

function predictedClassFromAssessment(classification: string, probability: number | null): 0 | 1 {
  if (classification === "HIGH") return 1;
  if (classification === "LOW") return 0;
  if (probability != null && probability >= 0.5) return 1;
  return 0;
}

function PersonConditionSummary({ assessment }: { assessment: RiskAssessmentView }) {
  const scores: IndividualConditionScore[] = assessment.predictions.flatMap((prediction) => {
    const disease = asDemoDisease(prediction.disease);
    if (!disease) return [];
    return [
      {
        disease,
        modelId: prediction.modelName,
        probability: prediction.probabilityScore,
        predictedClass: predictedClassFromAssessment(prediction.riskClassification, prediction.probabilityScore),
        missingFeatures: [] as string[],
      },
    ];
  });
  if (scores.length === 0) return null;
  const summary = summarizeIndividualScores(scores);
  return (
    <p className="rounded-xl border border-brand/30 bg-brand-muted/40 px-3 py-2 text-sm">
      {summary.likelyLabels.length === 0
        ? "This person is not class 1 for the scored conditions at threshold 0.50."
        : `This person is classed as likely: ${summary.likelyLabels.join(", ")}.`}
      {summary.moreThanOne ? " More than one condition can be positive for the same person." : ""}
    </p>
  );
}
