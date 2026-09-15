# UCI Heart Disease (Cleveland) — Provenance

**Dataset ID:** `uci_heart_disease_cleveland`  
**AfriCare disease:** Cardiovascular Disease  
**Phase 4A status:** Candidate selected for Phase 4B preparation  
**Access date for this research note:** 2026-09-15

---

## Dataset name

Heart Disease (UCI Machine Learning Repository dataset 45) — Cleveland Clinic Foundation processed subset commonly used in ML literature.

## Dataset provider

- Data collection sites documented by UCI: Cleveland Clinic Foundation; Hungarian Institute of Cardiology; VA Medical Center Long Beach; University Hospital Zurich
- Research packaging: UCI Machine Learning Repository

## Dataset URL / reference

- https://archive.ics.uci.edu/dataset/45/heart+disease
- Names / description file historically: http://archive.ics.uci.edu/ml/machine-learning-databases/heart-disease/heart-disease.names

## Dataset version or access date

- AfriCare acquisition date: **2026-09-15**
- Filename: `ml/data/raw/processed.cleveland.data`
- SHA-256: `a74b7efa387bc9d108d7d0115d831fe9b414b29ae7124f331b622b4efa0427c8`
- Rows × cols: **303 × 14**

## Dataset size

| Site | Instances (per UCI / heart-disease.names) |
|------|-------------------------------------------|
| Cleveland | 303 |
| Hungarian | 294 |
| Switzerland | 123 |
| Long Beach VA | 200 |

Published ML experiments typically use **Cleveland** with **13** predictors + target (`num`).

## Population

Patients evaluated for heart disease at the documented clinical sites (hospital/clinic cohorts). Not a general population survey and not AfriCare EMR patients.

## Geographic origin

Primarily United States (Cleveland; also Hungary, Switzerland, Long Beach VA for other files). **Not Zimbabwe.**

## Target variable

- `num`: angiographic disease status, integer 0–4  
  - 0 = no presence  
  - 1–4 = presence / severity coding per documentation  
- Common ML binary task: distinguish **absence (0)** vs **presence (1–4)**

**AfriCare Phase 4A intended research target:** binary presence/absence derived from `num`.

## Feature variables (standard 13)

`age`, `sex`, `cp`, `trestbps`, `chol`, `fbs`, `restecg`, `thalach`, `exang`, `oldpeak`, `slope`, `ca`, `thal`

Draft schema: `ml/configs/feature_schemas/cvd_cleveland_v0_1.yaml`

## Missing-value characteristics

Missing values exist (historically marked, e.g. `-9.0` in raw files). UCI notes missingness especially for attributes such as `ca` and `thal`.  
Handling strategy: **Phase 4B**.

## Class distribution

Cleveland (from heart-disease.names documentation):

| num | 0 | 1 | 2 | 3 | 4 | Total |
|-----|---|---|---|---|---|-------|
| Count | 164 | 55 | 36 | 35 | 13 | 303 |

Binary collapse changes the positive-class count — recompute after Phase 4B transform; do not invent metrics.

## License

UCI states **Creative Commons Attribution 4.0 International (CC BY 4.0)**.

## Known limitations

- Small sample size (Cleveland ≈ 303)
- Clinical / angiographic features poorly aligned with AfriCare Phase 3 EMR fields
- Historical hospital cohorts ≠ Zimbabwe primary-care context
- Multi-site files must not be silently merged without a documented protocol
- Not representative of Zimbabwe population prevalence or care pathways

## Intended use (AfriCare)

Supervised classification research for **model-estimated cardiovascular disease risk** comparing Logistic Regression and Decision Tree.  
Decision support only — not diagnosis or automated EMR mutation.

## Training population vs deployment context

| | |
|--|--|
| **Training population** | Cleveland (and optionally other UCI sites if separately justified) clinical heart-disease database |
| **Target deployment context** | Zimbabwean healthcare / AfriCare EMR decision-support |

Do **not** claim U.S./European hospital cohorts represent Zimbabwe.
