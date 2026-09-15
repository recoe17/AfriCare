# ML Feature Definitions

Feature schemas are versioned drafts (`0.1.0-research`) frozen for Phase 4B research matrices.

---

## Schema files

| Disease | Schema ID | File |
|---------|-----------|------|
| Diabetes | `diabetes_brfss_v0_1` | `ml/configs/feature_schemas/diabetes_brfss_v0_1.yaml` |
| Hypertension | `hypertension_brfss_v0_1` | `ml/configs/feature_schemas/hypertension_brfss_v0_1.yaml` |
| CVD | `cvd_cleveland_v0_1` | `ml/configs/feature_schemas/cvd_cleveland_v0_1.yaml` |

## Design principles

1. Disease-specific schemas
2. No target leakage
3. Honest AfriCare EMR analogues (`DIRECT` / `DERIVED` / `PROXY` / `NOT_AVAILABLE` / `NOT_APPROPRIATE`)
4. Research feature set may be larger than deployment-candidate set
5. Prediction-time unavailable features are documented for Phase 4H — not silently assumed present in EMR

## Research feature sets (Phase 4B)

### Diabetes (21)

`HighBP`, `HighChol`, `CholCheck`, `BMI`, `Smoker`, `Stroke`, `HeartDiseaseorAttack`, `PhysActivity`, `Fruits`, `Veggies`, `HvyAlcoholConsump`, `AnyHealthcare`, `NoDocbcCost`, `GenHlth`, `MentHlth`, `PhysHlth`, `DiffWalk`, `Sex`, `Age`, `Education`, `Income`  
Excluded: `Diabetes_binary` (target)

### Hypertension (21)

Same BRFSS indicators **excluding** `HighBP`, **including** `Diabetes_binary` as optional history proxy.

### CVD Cleveland (13)

`age`, `sex`, `cp`, `trestbps`, `chol`, `fbs`, `restecg`, `thalach`, `exang`, `oldpeak`, `slope`, `ca`, `thal`  
Excluded: `num` (target; binarized separately)

## Preprocessing (defined, not used to train classifiers)

| | Logistic Regression | Decision Tree |
|--|---------------------|---------------|
| Numeric impute | median | median |
| Numeric scale | StandardScaler | none |
| Categorical impute | most_frequent | most_frequent |
| Categorical encode | one-hot (`handle_unknown=ignore`) | one-hot |

Fit of transformers occurs on **training split only** during Phase 4C/4D. Phase 4B validates pipeline shapes via fit/transform without a classifier.

## Age

AfriCare product age must be derived at prediction time:

```text
age = completed years between date_of_birth and prediction_date
```

Helper: `ml/src/preprocessing/age.py`. BRFSS `Age` is an ordinal bucket from the survey — not calendar age.

## Mapping implementation

`ml/src/preprocessing/mapping.py` — see manifests under `ml/data/processed/*/manifest.json` for research vs deployment-candidate lists.
