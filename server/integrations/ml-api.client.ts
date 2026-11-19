/**
 * Server-side FastAPI ML client (Phase 4G/4H).
 * Browser must never call this — credentials stay on the server.
 */

export type MlPredictRequest = {
  model_id: string;
  features: Record<string, number>;
};

export type MlPredictResponse = {
  model_id: string;
  algorithm: string;
  disease: string;
  risk_probability: number;
  risk_class: number;
  threshold: number;
  model_version?: string | null;
  feature_schema_version: string;
  preprocessing_version: string;
  target_schema_id?: string | null;
  positive_class_meaning?: string | null;
  negative_class_meaning?: string | null;
  prediction_type: string;
  clinical_boundary: string;
  correlation_id: string;
  latency_ms?: number | null;
};

export class MlApiClientError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(message: string, status: number, code: string) {
    super(message);
    this.name = "MlApiClientError";
    this.status = status;
    this.code = code;
  }
}

function getConfig() {
  const baseUrl = (process.env.ML_API_URL ?? "http://localhost:8000").replace(/\/$/, "");
  const token =
    process.env.ML_SERVICE_API_KEY?.trim() ||
    process.env.ML_API_SERVICE_TOKEN?.trim() ||
    "";
  const timeoutMs = Number(process.env.ML_API_TIMEOUT_MS ?? "15000");
  return { baseUrl, token, timeoutMs: Number.isFinite(timeoutMs) ? timeoutMs : 15_000 };
}

export function validateMlPredictResponse(
  body: unknown,
  expectedModelId: string,
  expectedMlDisease: string,
): MlPredictResponse {
  if (!body || typeof body !== "object") {
    throw new MlApiClientError("Invalid ML response body.", 502, "RISK_ML_RESPONSE_INVALID");
  }
  const r = body as Record<string, unknown>;
  if (r.model_id !== expectedModelId) {
    throw new MlApiClientError("ML model_id mismatch.", 502, "RISK_ML_RESPONSE_INVALID");
  }
  if (r.disease !== expectedMlDisease) {
    throw new MlApiClientError("ML disease mismatch.", 502, "RISK_ML_RESPONSE_INVALID");
  }
  if (r.prediction_type !== "model_estimated_risk_classification") {
    throw new MlApiClientError("Unexpected prediction_type.", 502, "RISK_ML_RESPONSE_INVALID");
  }
  const expectedAlgorithm = expectedModelId.startsWith("DT-")
    ? "decision_tree"
    : expectedModelId.startsWith("LR-")
      ? "logistic_regression"
      : null;
  if (!expectedAlgorithm || r.algorithm !== expectedAlgorithm) {
    throw new MlApiClientError("ML algorithm mismatch.", 502, "RISK_ML_RESPONSE_INVALID");
  }
  for (const forbidden of ["artifact_path", "model_path", "filepath", "filename"]) {
    if (forbidden in r) {
      throw new MlApiClientError("ML response included a model path.", 502, "RISK_ML_RESPONSE_INVALID");
    }
  }
  if (typeof r.risk_probability !== "number" || typeof r.risk_class !== "number" || typeof r.threshold !== "number") {
    throw new MlApiClientError("ML numeric fields must be numbers.", 502, "RISK_ML_RESPONSE_INVALID");
  }
  const prob = r.risk_probability;
  const riskClass = r.risk_class;
  const threshold = r.threshold;
  if (!Number.isFinite(prob) || prob < 0 || prob > 1) {
    throw new MlApiClientError("Invalid risk_probability.", 502, "RISK_ML_RESPONSE_INVALID");
  }
  if (riskClass !== 0 && riskClass !== 1) {
    throw new MlApiClientError("Invalid risk_class.", 502, "RISK_ML_RESPONSE_INVALID");
  }
  if (!Number.isFinite(threshold) || threshold < 0 || threshold > 1) {
    throw new MlApiClientError("Invalid threshold.", 502, "RISK_ML_RESPONSE_INVALID");
  }
  const expectedClass = prob >= threshold ? 1 : 0;
  if (riskClass !== expectedClass) {
    throw new MlApiClientError(
      "ML classification does not match probability and threshold.",
      502,
      "RISK_ML_RESPONSE_INVALID",
    );
  }
  if (typeof r.feature_schema_version !== "string" || typeof r.correlation_id !== "string") {
    throw new MlApiClientError("Missing ML metadata fields.", 502, "RISK_ML_RESPONSE_INVALID");
  }
  return {
    model_id: String(r.model_id),
    algorithm: String(r.algorithm),
    disease: String(r.disease),
    risk_probability: prob,
    risk_class: riskClass,
    threshold,
    model_version: (r.model_version as string | null | undefined) ?? null,
    feature_schema_version: String(r.feature_schema_version),
    preprocessing_version: String(r.preprocessing_version ?? ""),
    target_schema_id: (r.target_schema_id as string | null | undefined) ?? null,
    positive_class_meaning: (r.positive_class_meaning as string | null | undefined) ?? null,
    negative_class_meaning: (r.negative_class_meaning as string | null | undefined) ?? null,
    prediction_type: String(r.prediction_type),
    clinical_boundary: String(r.clinical_boundary ?? ""),
    correlation_id: String(r.correlation_id),
    latency_ms: r.latency_ms == null ? null : Number(r.latency_ms),
  };
}

export async function callMlPredict(
  request: MlPredictRequest,
  expectedMlDisease: string,
  options?: { correlationId?: string },
): Promise<MlPredictResponse> {
  const { baseUrl, token, timeoutMs } = getConfig();
  if (!token || token.startsWith("replace-with-")) {
    throw new MlApiClientError(
      "ML service is not configured.",
      503,
      "RISK_ML_SERVICE_UNAVAILABLE",
    );
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(`${baseUrl}/ml/v1/predict`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-ML-Service-Token": token,
        ...(options?.correlationId
          ? { "X-Correlation-ID": options.correlationId }
          : {}),
      },
      body: JSON.stringify(request),
      signal: controller.signal,
    });

    let payload: unknown = null;
    try {
      payload = await response.json();
    } catch {
      payload = null;
    }

    if (response.status === 401 || response.status === 403) {
      throw new MlApiClientError(
        "ML service authentication failed.",
        503,
        "RISK_ML_SERVICE_UNAVAILABLE",
      );
    }
    if (response.status === 404) {
      throw new MlApiClientError("Requested model is unavailable.", 503, "RISK_MODEL_UNAVAILABLE");
    }
    if (response.status === 422) {
      throw new MlApiClientError(
        "ML service rejected the feature vector.",
        502,
        "RISK_INVALID_FEATURES",
      );
    }
    if (response.status === 503) {
      throw new MlApiClientError(
        "ML model integrity or registry unavailable.",
        503,
        "RISK_MODEL_UNAVAILABLE",
      );
    }
    if (!response.ok) {
      throw new MlApiClientError(
        "ML service request failed.",
        503,
        "RISK_ML_SERVICE_UNAVAILABLE",
      );
    }

    return validateMlPredictResponse(payload, request.model_id, expectedMlDisease);
  } catch (error) {
    if (error instanceof MlApiClientError) throw error;
    if (error instanceof Error && error.name === "AbortError") {
      throw new MlApiClientError(
        "ML service timed out.",
        503,
        "RISK_ML_SERVICE_UNAVAILABLE",
      );
    }
    throw new MlApiClientError(
      "ML service is unavailable.",
      503,
      "RISK_ML_SERVICE_UNAVAILABLE",
    );
  } finally {
    clearTimeout(timer);
  }
}

async function defaultPredict(
  request: MlPredictRequest,
  expectedMlDisease: string,
  options?: { correlationId?: string },
): Promise<MlPredictResponse> {
  const { predictWithBundledModel } = await import("@/server/integrations/local-predict");
  return predictWithBundledModel(request, expectedMlDisease, options);
}

/** Injectable for tests. Local bundled models are the proof-of-concept default. */
let predictImpl: typeof callMlPredict = defaultPredict;

export function setMlPredictImpl(impl: typeof callMlPredict | null) {
  predictImpl = impl ?? callMlPredict;
}

export function mlPredict(
  request: MlPredictRequest,
  expectedMlDisease: string,
  options?: { correlationId?: string },
) {
  return predictImpl(request, expectedMlDisease, options);
}
