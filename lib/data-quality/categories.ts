import { PERMISSIONS } from "@/lib/auth/constants";

export const QUALITY_CATEGORIES = {
  visits_without_vitals: {
    title: "Visits without vital signs",
    missing: "This visit has no vital-sign row.",
    why: "Pulse, temperature, and blood pressure were not stored for this visit, so later review cannot see them.",
    action: "Open the visit and record vital signs only if they were measured. This screen does not invent measurements.",
    permissions: [PERMISSIONS.ENCOUNTER_READ, PERMISSIONS.VITAL_READ],
    dated: true,
  },
  visits_without_diagnosis: {
    title: "Visits without a diagnosis",
    missing: "This visit has no diagnosis row.",
    why: "The chart does not say what was assessed at this visit.",
    action: "Open the visit and add a diagnosis only when a clinician has made one. This screen does not invent a diagnosis.",
    permissions: [PERMISSIONS.ENCOUNTER_READ, PERMISSIONS.DIAGNOSIS_READ],
    dated: true,
  },
  visits_missing_complaint: {
    title: "Visits without a reason",
    missing: "This visit has no chief complaint.",
    why: "The reason for the visit was not stored. A reason is optional in the record rules, and a blank is not the same as a clinical finding.",
    action: "Open the visit. A user who can update visits can record the reason there. This screen does not write it.",
    permissions: [PERMISSIONS.ENCOUNTER_READ],
    dated: true,
  },
  vitals_missing_bp: {
    title: "Vital signs missing blood pressure",
    missing: "This vital-sign row has no systolic or diastolic pressure.",
    why: "Blood pressure is optional on a vital-sign row. When it is blank, this queue shows the row so someone can check whether a measurement was taken.",
    action: "Vital-sign rows are not edited in place. Open the visit and add a new observation if a blood pressure was measured.",
    permissions: [PERMISSIONS.VITAL_READ],
    dated: true,
  },
  diagnoses_missing_code: {
    title: "Diagnoses without a code",
    missing: "This diagnosis has a name and no diagnosis code.",
    why: "A code is optional. A missing code makes later reporting harder. It does not change the stored diagnosis name.",
    action: "There is no separate edit for a diagnosis code on this screen. Open the visit to review the diagnosis. Nothing is overwritten.",
    permissions: [PERMISSIONS.DIAGNOSIS_READ],
    dated: true,
  },
  medications_missing_dosage: {
    title: "Medicines without a dosage",
    missing: "This medicine row has no dosage text.",
    why: "Dosage is optional in the current record rules. A blank dosage is incomplete prescribing information, not a dose of zero.",
    action: "The medicine update that exists today changes status only. This screen does not fill in a dosage.",
    permissions: [PERMISSIONS.MEDICATION_READ],
    dated: true,
  },
  duplicate_identifiers: {
    title: "Possible duplicate identifiers",
    missing: "More than one patient at your clinics shares this identifier value.",
    why: "A repeated identifier is a reason to look at the charts. It is not proof that the records are the same person. National IDs cannot be stored twice. Facility numbers can repeat across clinics, and other identifiers can repeat.",
    action: "Open each patient chart and compare them. This screen does not merge or delete records.",
    permissions: [PERMISSIONS.PATIENT_READ],
    dated: false,
  },
} as const;

export type QualityCategoryId = keyof typeof QUALITY_CATEGORIES;

export function qualityState(recorded: number, incomplete: number, dated: boolean) {
  if (dated && recorded === 0) return "no_records" as const;
  if (incomplete === 0) return "no_issues" as const;
  return "open" as const;
}

export function qualityStateNote(state: ReturnType<typeof qualityState>) {
  if (state === "no_records") {
    return "No stored rows in these dates, so this check was not applied. Zero is not a finding that the data is complete.";
  }
  if (state === "no_issues") return "No open issues were found for the rows this account can review.";
  return "These rows are still missing the detail described below.";
}
