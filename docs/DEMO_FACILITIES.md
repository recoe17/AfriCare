# TEST DATA ONLY — demonstration facilities

AfriCare’s development seed creates six fictional clinics under Harare so multi-facility membership and district contrast can be shown without inventing real Zimbabwean facilities.

| Code | Name | District |
| --- | --- | --- |
| `AFRI-DEMO-01` | AfriCare Demo Clinic | Harare Central (`HRE-CEN`) |
| `AFRI-DEMO-02` | AfriCare Second Clinic | Harare Central (`HRE-CEN`) |
| `AFRI-DEMO-03` | Northridge Demonstration Clinic | Harare Central (`HRE-CEN`) |
| `AFRI-DEMO-04` | Hillcrest Demonstration Surgery | Harare Central (`HRE-CEN`) |
| `AFRI-DEMO-05` | Riverside Demonstration Polyclinic | Harare East Demonstration (`HRE-EAST`) |
| `AFRI-DEMO-06` | Lakeside Demonstration Clinic | Harare East Demonstration (`HRE-EAST`) |

The six-month `SYN6M` synthetic clinical dataset remains limited to `AFRI-DEMO-01`. Creating or re-seeding the other clinics does not reseed or relocate that dataset. See [SYNTHETIC_CLINIC_DATASET.md](./SYNTHETIC_CLINIC_DATASET.md).

An optional companion batch (`SYNMC`) can add smaller synthetic volumes to clinics `02`–`06` without touching SYN6M or surveillance alerts. See [MULTI_CLINIC_SYNTHETIC_DATASET.md](./MULTI_CLINIC_SYNTHETIC_DATASET.md).

## Development user assignments

Every development user has primary membership at `AFRI-DEMO-01`.

- `admin@africare.local` and `publichealth@africare.local`: also assigned to clinics `02`–`06`
- `clinician@africare.local`: also assigned to `AFRI-DEMO-02` and `AFRI-DEMO-03`
- Other development roles: primary clinic only

Catalogue and assignment helpers live in `prisma/demo-facilities.ts` and are applied by `npm run db:seed`.

## How to demonstrate multi-clinic scope

1. Sign in as `admin@africare.local` or `publichealth@africare.local`. The sidebar should show **6 clinics** with AfriCare Demo Clinic as the primary.
2. On Overview, leave **District** as “All assigned districts” to see pooled counts (SYN6M volume lives under Harare Central clinics).
3. Set **District** to **Harare Central** and apply filters — visits and cases stay visible.
4. Set **District** to **Harare East Demonstration** and apply filters — clinical and surveillance counts for that district are zero because SYN6M was never written there. That empty result is intentional scoping, not a missing feature.
5. Sign in as `clinician@africare.local` to see only three clinics (`01`, `02`, `03`) and no surveillance menu.
6. Sign in as `nurse@africare.local` to see a single clinic assignment.
