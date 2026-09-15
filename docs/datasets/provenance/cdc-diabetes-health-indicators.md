# CDC Diabetes Health Indicators (BRFSS-derived) — Provenance

**Dataset ID:** `cdc_diabetes_health_indicators_brfss2015`  
**AfriCare disease:** Diabetes  
**Phase 4A status:** Candidate selected for Phase 4B preparation  
**Access date for this research note:** 2026-09-15

---

## Dataset name

CDC Diabetes Health Indicators (UCI Machine Learning Repository dataset 891; also distributed as cleaned BRFSS 2015 diabetes health-indicators CSV variants).

## Dataset provider

- Original survey system: U.S. Centers for Disease Control and Prevention (CDC) — Behavioral Risk Factor Surveillance System (BRFSS)
- UCI curated/published research packaging: UCI Machine Learning Repository

## Dataset URL / reference

- UCI: https://archive.ics.uci.edu/dataset/891/cdc+diabetes+health+indicators
- DOI: https://doi.org/10.24432/C53919
- Suggested citation (UCI):  
  `CDC Diabetes Health Indicators [Dataset]. (2017). UCI Machine Learning Repository. https://doi.org/10.24432/C53919.`
- BRFSS annual data reference noted by UCI: https://www.cdc.gov/brfss/annual_data/annual_2014.html  
  (Kaggle/community cleanups commonly describe **BRFSS 2015** cleaned extracts — record the exact file version used in Phase 4B.)

## Dataset version or access date

- UCI linked: 2023-09-25 (per UCI page “Linked on” note)
- AfriCare acquisition date: **2026-09-15**
- Filename: `ml/data/raw/cdc_diabetes_health_indicators.csv`
- SHA-256: `0f8ff13c40c0908fc6e9bf43dc05b3be706c6195481ac595b8e0adb256a79774`
- Rows × cols at acquisition: **253,680 × 22** (21 features + `Diabetes_binary`)

## Dataset size

- UCI lists **21** features for the packaged indicators table
- Common cleaned BRFSS 2015 diabetes-indicators extracts report **253,680** survey responses (imbalanced binary / 3-class variants) and a balanced 50/50 binary subset of **70,692** responses  
  Exact row count for the file AfriCare will freeze: **confirm in Phase 4B**

## Population

Non-institutionalized U.S. adults responding to BRFSS (telephone health survey). Instances represent survey respondents, not AfriCare EMR patients.

## Geographic origin

United States (BRFSS). **Not Zimbabwe.**

## Target variable

Documented options in the public packaging:

| Column | Meaning (per dataset docs) |
|--------|----------------------------|
| `Diabetes_binary` | 0 = no diabetes; 1 = prediabetes or diabetes |
| `Diabetes_012` (alternate file) | 0 = no diabetes / pregnancy-only; 1 = prediabetes; 2 = diabetes |

**AfriCare Phase 4A intended research target:** `Diabetes_binary` (binary classification for model-estimated diabetes risk research).

## Feature variables

Survey / demographic / lifestyle indicators including (non-exhaustive; verify on download):  
`HighBP`, `HighChol`, `CholCheck`, `BMI`, `Smoker`, `Stroke`, `HeartDiseaseorAttack`, `PhysActivity`, fruit/vegetable indicators, alcohol, healthcare access, general/mental/physical health days, difficulty walking, sex, age coding, education, income.

Full draft mapping: `ml/configs/feature_schemas/diabetes_brfss_v0_1.yaml`

## Missing-value characteristics

UCI variable table marks listed core fields as **no** missing values for the packaged indicators.  
Any residual missingness after AfriCare transforms: **confirm in Phase 4B**.

## Class distribution

Raw `Diabetes_binary` at acquisition:

| Class | Count |
|-------|-------|
| 0 | 218,334 |
| 1 | 35,346 |

After Phase 4B duplicate feature+target row drop (research matrix):

| Class | Count | % |
|-------|-------|---|
| 0 | 194,377 | 84.7% |
| 1 | 35,097 | 15.3% |

## License

UCI states the dataset is under **Creative Commons Attribution 4.0 International (CC BY 4.0)**.  
Attribute the source and indicate modifications.

## Known limitations

- U.S. survey population → population shift vs Zimbabwe deployment context
- Self-report / survey coding ≠ clinic-confirmed diabetes diagnosis
- Socioeconomic and healthcare-system differences vs Zimbabwe
- `HighBP` is a **feature** for diabetes experiments, not the hypertension research target (see separate hypertension provenance)
- Not individual-level Zimbabwe STEPS microdata

## Intended use (AfriCare)

Supervised binary classification research comparing Logistic Regression and Decision Tree for **model-estimated diabetes risk** (decision support).  
Not for automatic diagnosis, prescribing, or silent writing of AfriCare `Diagnosis` records.

## Training population vs deployment context

| | |
|--|--|
| **Training population** | U.S. BRFSS respondents (public research table) |
| **Target deployment context** | Zimbabwean healthcare / AfriCare EMR decision-support |

Do **not** relabel this dataset as Zimbabwean data.
