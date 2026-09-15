# ML Target Definitions

All targets support **supervised classification** for **model-estimated risk** research.  
None of these targets authorize AfriCare to claim a clinical diagnosis.

Updated in **Phase 4B** after raw acquisition and target preparation.

---

## Shared rules

1. One disease → one documented target definition.
2. Positive class means higher modelled risk / presence label in the research dataset — **not** an AfriCare diagnosis write.
3. Target columns must not appear in feature lists (leakage prevention tested).
4. Encoding: `0` = negative / lower-risk class; `1` = positive / higher-risk class.

---

## Diabetes

| Field | Value |
|-------|--------|
| Config | `ml/configs/diseases/diabetes.yaml` |
| Dataset | CDC Diabetes Health Indicators (UCI #891 / BRFSS-derived) |
| Source column | `Diabetes_binary` |
| Negative (0) | no diabetes (survey-coded) |
| Positive (1) | prediabetes or diabetes (survey-coded) |
| Unknown handling | rows outside `{0,1}` dropped |
| Terminology | diabetes-related classification target |
| Prepared class counts (after duplicate drop) | 0: 194,377 (84.7%); 1: 35,097 (15.3%) |
| Imbalance ratio (maj/min) | ≈ 5.54 (substantially imbalanced) |
| Product mapping | Prisma `RiskDisease.DIABETES` |

Future imbalance strategy (not applied in 4B): `class_weight='balanced'`; optional threshold review in 4E; no automatic SMOTE.

---

## Hypertension

| Field | Value |
|-------|--------|
| Config | `ml/configs/diseases/hypertension.yaml` |
| Phase 4B decision | **APPROVED** |
| Dataset | Same BRFSS indicators file; target `HighBP` |
| Negative (0) | no high BP (survey-coded) |
| Positive (1) | high BP (survey-coded) |
| Terminology | hypertension-related survey classification target |
| Prepared class counts (after duplicate drop) | 0: 125,214 (54.6%); 1: 104,260 (45.4%) |
| Imbalance ratio | ≈ 1.20 (not substantially imbalanced) |
| Product mapping | Prisma `RiskDisease.HYPERTENSION` |

**Not** defined as AfriCare `VitalSign` BP thresholds.

---

## Cardiovascular disease

| Field | Value |
|-------|--------|
| Config | `ml/configs/diseases/cardiovascular_disease.yaml` |
| Dataset | UCI Heart Disease Cleveland |
| Source column | `num` (0–4) |
| Binary rule | `0` if `num == 0`; `1` if `num > 0` |
| Terminology | cardiovascular disease-related classification target |
| Class counts | 0: 164 (54.1%); 1: 139 (45.9%) |
| Product mapping | Prisma `RiskDisease.CARDIOVASCULAR_DISEASE` |

---

## Output semantics (all diseases)

Later inference (Phases 4G–4I) should express predicted risk probability / risk classification with decision-support disclaimer.  
Forbidden: “AI diagnosed the patient.”
