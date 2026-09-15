# Dataset Research Comparison (Phase 4A)

**Rule:** Do not force one dataset to support every disease. Prefer disease-specific datasets / experiment definitions.  
**Rule:** Do not select solely by sample size.  
**Rule:** Do not fabricate metadata — mark unknowns explicitly.

| Disease | Dataset | Source | Population | Sample size | Target | Features | Geographic origin | Missing data | Class balance | License | Advantages | Limitations | Suitability |
|---------|---------|--------|------------|-------------|--------|----------|-------------------|--------------|---------------|---------|------------|-------------|-------------|
| Diabetes | CDC Diabetes Health Indicators (BRFSS-derived) | UCI #891 / CDC BRFSS; DOI 10.24432/C53919 | U.S. BRFSS adults | Commonly cited 253,680 (confirm on download); balanced subset 70,692 exists | `Diabetes_binary` (0/1) or `Diabetes_012` | ~21 survey/lifestyle/demographic indicators | United States | Packaged tables often report none for core fields — confirm | Imbalanced full set; balanced subset available | CC BY 4.0 (UCI) | Large, public, documented binary target, CC license | Not Zimbabwe; survey self-report; population shift | **Selected candidate for 4B** |
| Hypertension | BRFSS `HighBP` (same indicators file) | CDC BRFSS cleaned indicators; UCI packaging | U.S. BRFSS adults | 253,680 raw (229,474 after duplicate drop) | `HighBP` (0/1) | Indicators excluding `HighBP` (+ `Diabetes_binary` proxy) | United States | Confirm on download (core fields present) | ~54.6% / 45.4% after prep | CC BY 4.0 | Documented binary HTN-related field; public | Self-report ≠ clinical HTN; U.S.-only; sparse AfriCare mapping | **APPROVED (research with limitations)** |
| Cardiovascular disease | UCI Heart Disease (Cleveland) | UCI #45 | Clinical heart-disease evaluation cohorts | Cleveland 303 (other sites documented separately) | `num` (0 vs 1–4 binary) | Classic 13 clinical attributes | U.S. Cleveland (+ other sites if used) | Yes (`ca`, `thal`, etc.) | Documented per `num` levels (see provenance) | CC BY 4.0 (UCI) | Standard ML benchmark; clear CVD target | Small n; feature mismatch vs AfriCare EMR; not Zimbabwe | **Selected candidate for 4B** |
| Context only | Zimbabwe STEPS 2005 report | WHO / MoHCW | Zimbabwe adults (survey provinces) | Aggregate report — **not training rows** | N/A (aggregate) | Risk-factor themes in report | Zimbabwe | N/A | N/A (aggregate) | Report publication terms | Local epidemiological context | Microdata access not publicly available (IHSN: Data Access Not Available) | **Context / rationale only — not a training set** |

## Disease-specific dataset policy

```text
Diabetes model  → diabetes-approved dataset + diabetes feature/target schema
Hypertension    → hypertension-approved dataset + hypertension schema (no HighBP leakage)
CVD model       → CVD-approved dataset + CVD schema
```

Do not combine datasets merely to appear larger.

## Provenance files

- `docs/datasets/provenance/cdc-diabetes-health-indicators.md`
- `docs/datasets/provenance/brfss-hypertension-candidate.md`
- `docs/datasets/provenance/uci-heart-disease-cleveland.md`
- `docs/datasets/ZIMBABWE_CONTEXT.md`

## Phase 4B decision summary

| Disease | Decision |
|---------|----------|
| Diabetes | Prepared from CDC Diabetes Health Indicators (253,680 raw rows) |
| CVD | Prepared from UCI Cleveland (303 rows) |
| Hypertension | **APPROVED** — BRFSS `HighBP` research target (limitations documented) |
| Zimbabwe microdata | Not publicly available for training |

See `docs/ML_PHASE4B_PREPARATION.md`.
