# AfriCare Schema Invariants (Phase 1A)

These rules are part of the approved data model. They are enforced primarily in the
**service layer** using transactional operations. Prisma relations alone cannot express
all of them.

## 1. Patient consistency (denormalised `patientId`)

Where a clinical child references both `Patient` and a parent `Encounter` or
`RiskAssessment`:

```
child.patientId MUST equal parent.patientId
```

Applies to:

- `VitalSign.patientId` ≡ `Encounter.patientId`
- `Diagnosis.patientId` ≡ `Encounter.patientId`
- `Medication.patientId` ≡ `Encounter.patientId`
- `LaboratoryResult.patientId` ≡ `Encounter.patientId`
- `RiskPrediction.patientId` ≡ `RiskAssessment.patientId`

Denormalised `patientId` fields are retained for query performance and must be set
inside the same transaction that creates the child record, after loading the parent.

## 2. RiskPrediction immutability (application-level)

`RiskPrediction` rows are historical clinical **decision-support** outputs.

- Do **not** UPDATE an existing prediction to point at a newer model version.
- When a new model is deployed, create a **new** `RiskPrediction` row.
- Example: Model v1 → Prediction A; Model v2 → Prediction B; Prediction A retains Model v1 forever.

No database triggers are required for Capstone Phase 1A; repositories/services must
refuse update operations on prediction content fields.

## 3. Encounter → RiskAssessment cardinality

```
Encounter 1 ── 0..* RiskAssessment
```

A patient encounter may have zero or multiple risk assessments.
`RiskAssessment.encounterId` is optional. There is no unique constraint on
`(encounterId)` that would limit assessments per encounter.

## 4. BMI

`VitalSign.bmi` is stored for reproducibility but must be **calculated** from
`heightCm` and `weightKg` when both are present. Arbitrary client-supplied BMI that
conflicts with height/weight must be rejected or overwritten by the service.

## 5. Auth deferred

`User` has no `passwordHash` in Phase 1A. Authentication fields arrive in Phase 2.
