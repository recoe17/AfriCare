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

## Development user assignments

Every development user has primary membership at `AFRI-DEMO-01`.

- `admin@africare.local` and `publichealth@africare.local`: also assigned to clinics `02`–`06`
- `clinician@africare.local`: also assigned to `AFRI-DEMO-02` and `AFRI-DEMO-03`
- Other development roles: primary clinic only

Catalogue and assignment helpers live in `prisma/demo-facilities.ts` and are applied by `npm run db:seed`.
