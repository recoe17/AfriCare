# AfriCare ML data directories (Phase 4A)

Datasets are **not** committed to git.

| Directory | Purpose |
|-----------|---------|
| `raw/` | Immutable downloads from approved sources |
| `interim/` | Intermediate transforms |
| `processed/` | Train/ready matrices for experiments (Phase 4B+) |
| `external/` | Reference materials that are not training rows (e.g., Zimbabwe STEPS aggregate excerpts notes) |

## Rules

1. Document provenance in `docs/datasets/provenance/` **before** relying on a file.
2. Do not fabricate CSV contents.
3. Do not treat aggregate prevalence tables as individual training records.
4. Bulk data files are gitignored; only `.gitkeep` / README stay in version control.
5. Phase 4A does **not** download or preprocess datasets — that begins in Phase 4B.

## Obtaining datasets (later — Phase 4B)

Follow the provenance documents:

- Diabetes: `docs/datasets/provenance/cdc-diabetes-health-indicators.md`
- Hypertension candidate: `docs/datasets/provenance/brfss-hypertension-candidate.md`
- CVD: `docs/datasets/provenance/uci-heart-disease-cleveland.md`
