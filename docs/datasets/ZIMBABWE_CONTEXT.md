# Zimbabwe NCD Context & Dataset Reality Check (Phase 4A)

## Target deployment context

AfriCare is intended for a **Zimbabwean healthcare** context (facility EMR + decision-support risk tools).

## Training population (Phase 4 research datasets)

Public individual-level training candidates identified in Phase 4A are **not Zimbabwean**:

| Disease | Candidate training population |
|---------|-------------------------------|
| Diabetes | U.S. BRFSS-derived CDC Diabetes Health Indicators |
| Hypertension | U.S. BRFSS-derived `HighBP` candidate (pending 4B) |
| CVD | UCI Heart Disease Cleveland clinical cohort (U.S./multi-site historic DB) |

## Mandatory distinction

```text
Training population  ≠  Target deployment context
```

Do **not**:

- Claim a U.S. dataset is representative of Zimbabwe
- Silently relabel foreign datasets as Zimbabwean data
- Treat foreign prevalence as identical to Zimbabwe prevalence

## Population-shift / external-validity risks

Non-Zimbabwean training data may introduce differences in:

- Population structure and demographics
- Healthcare-system access and utilization
- Disease prevalence and comorbidity patterns
- Measurement practices (survey vs clinic vs lab)
- Socioeconomic conditions
- Geography and environment
- Health literacy and self-report behavior

These risks must remain visible in Capstone reporting and later UI disclaimers (Phase 4I).

## Zimbabwe STEPS / public microdata investigation

### What exists publicly

- WHO / Ministry materials for Zimbabwe NCD STEPS **country reports** and survey documentation (aggregate / report level), including the **2005 STEPS Country Report Zimbabwe**.
- WHO Zimbabwe NCD surveillance page summarizing available reports:  
  https://www.who.int/teams/noncommunicable-diseases/surveillance/data/zimbabwe

### Individual-level microdata

Investigation finding (Phase 4A research note, 2026-09-15):

- IHSN catalog entry **“Zimbabwe - STEPwise Survey for Non Communicable Diseases Risk Factors 2005”** lists **“Data Access Not Available”** for microdata download:  
  https://catalog.ihsn.org/catalog/6968/get-microdata

Therefore AfriCare **must not assume** a Zimbabwe STEPS microdataset is publicly downloadable merely because a STEPS report exists.

### Allowed use of Zimbabwe aggregate reports

Use for:

- Contextual justification of NCD focus (diabetes, hypertension, CVD risk factors)
- Feature-selection rationale (e.g., BMI, tobacco, physical activity, blood pressure, glucose themes)
- Epidemiological narrative in Capstone writing

### Forbidden use

- Do **not** expand aggregate percentages into fake individual training rows
- Do **not** train Logistic Regression / Decision Tree on report tables as if they were microdata

## AfriCare EMR clinical data (Phase 3)

Phase 3 clinical records (patients, encounters, vitals, diagnoses, medications, allergies, labs) are the **production EMR**.  

Phase 4A–4F research training uses **external public datasets** with provenance.  
Using live EMR rows as ML training data would require separate ethics, consent, and protocol decisions — **out of scope for Phase 4A** and not started here.

## Summary statement for Capstone

AfriCare’s supervised NCD risk models will be trained (in later sub-phases) on documented public research datasets whose populations differ from Zimbabwe. Zimbabwe STEPS aggregate evidence informs context and feature rationale only. Model outputs remain **model-estimated risk / risk classification** for clinician decision support — not diagnoses.
