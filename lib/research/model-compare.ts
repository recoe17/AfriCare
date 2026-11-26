/**
 * Held-out test ROC-AUC from Phase 4E evidence files.
 * Rounded for panel speech. Not Zimbabwean clinical validation.
 */
export const MODEL_COMPARE = {
  threshold: 0.5,
  diabetes: {
    lrAuc: 0.81,
    dtAuc: 0.79,
    candidate: "logistic_regression" as const,
  },
  hypertension: {
    lrAuc: 0.79,
    dtAuc: 0.77,
    candidate: "logistic_regression" as const,
  },
  cardiovascular_disease: {
    lrAuc: 0.95,
    dtAuc: 0.75,
    candidate: "no_clear_winner" as const,
    note: "Cleveland test set is small (about 61 rows), so CVD is not called a winner.",
  },
} as const;
