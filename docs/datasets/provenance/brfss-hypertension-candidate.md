# BRFSS HighBP Hypertension — Provenance (Phase 4B)

**Dataset ID:** `brfss2015_highbp_candidate`  
**AfriCare disease:** Hypertension  
**Phase 4B status:** **APPROVED** (research with limitations)  
**Access date:** 2026-09-15

---

## Dataset name

Cleaned BRFSS health-indicators table (same file as CDC Diabetes Health Indicators / UCI #891), using **`HighBP` as the classification target**.

## Source file

- Path: `ml/data/raw/cdc_diabetes_health_indicators.csv`
- SHA-256: `0f8ff13c40c0908fc6e9bf43dc05b3be706c6195481ac595b8e0adb256a79774`
- Not a separate download

## Publisher / URL / license

- CDC BRFSS lineage; UCI packaging https://archive.ics.uci.edu/dataset/891/cdc+diabetes+health+indicators
- DOI: 10.24432/C53919
- License: CC BY 4.0

## Target

| Column | Meaning |
|--------|---------|
| `HighBP` | 0 = no high BP (coded); 1 = high BP (coded) |

Survey-coded hypertension-related status — **not** clinic-confirmed hypertension and **not** AfriCare VitalSign thresholds.

## Features

All BRFSS indicator columns except `HighBP`, plus `Diabetes_binary` as optional history proxy.  
Leakage: `HighBP` excluded from features (tested).

## Prepared class distribution (after duplicate drop)

| Class | Count | % |
|-------|-------|---|
| 0 | 125,214 | 54.6% |
| 1 | 104,260 | 45.4% |

## Approval rationale

1. Documented binary supervised target
2. Sufficient non-target predictors
3. Public license / provenance
4. Limitations explicitly retained (self-report, US population, sparse AfriCare mapping)

## Training vs deployment

| | |
|--|--|
| Training population | U.S. BRFSS respondents |
| Target deployment context | Zimbabwean healthcare / AfriCare EMR |

Do not claim representativeness for Zimbabwe.
