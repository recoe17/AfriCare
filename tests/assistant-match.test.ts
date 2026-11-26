import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { AskAfriCare } from "@/components/assistant/ask-africare";
import { matchAssistantQuestion, questionDateConflict } from "@/lib/assistant/match";
import { assistantExamplesFor } from "@/lib/assistant/operations";
import { assertAssistantNotRateLimited, clearAssistantRateLimitsForTests, AssistantRateLimitError } from "@/lib/assistant/rate-limit";
import { PERMISSIONS } from "@/lib/auth/constants";

describe("Ask AfriCare question matching", () => {
  it("maps supported questions onto one operation", () => {
    expect(matchAssistantQuestion("How many patients were registered?")).toEqual({ kind: "operation", id: "patient_registrations" });
    expect(matchAssistantQuestion("How many patients are on the register?")).toEqual({ kind: "operation", id: "patient_register_total" });
    expect(matchAssistantQuestion("How many visits were recorded?")).toEqual({ kind: "operation", id: "encounters" });
    expect(matchAssistantQuestion("Compare visits by clinic")).toEqual({ kind: "operation", id: "visits_by_clinic" });
    expect(matchAssistantQuestion("How many diagnoses were recorded?")).toEqual({ kind: "operation", id: "diagnoses" });
    expect(matchAssistantQuestion("How many vital signs were recorded?")).toEqual({ kind: "operation", id: "vitals" });
    expect(matchAssistantQuestion("How many laboratory results were recorded?")).toEqual({ kind: "operation", id: "laboratory_results" });
    expect(matchAssistantQuestion("How many medicines were recorded?")).toEqual({ kind: "operation", id: "medications" });
    expect(matchAssistantQuestion("How many visits are missing vital signs?")).toEqual({ kind: "operation", id: "visits_without_vitals" });
    expect(matchAssistantQuestion("How many visits have no diagnosis?")).toEqual({ kind: "operation", id: "visits_without_diagnosis" });
    expect(matchAssistantQuestion("How many visits are missing a reason for the visit?")).toEqual({ kind: "operation", id: "visits_missing_complaint" });
    expect(matchAssistantQuestion("How many vital signs are missing blood pressure?")).toEqual({ kind: "operation", id: "vitals_missing_bp" });
    expect(matchAssistantQuestion("How many diagnoses have no code?")).toEqual({ kind: "operation", id: "diagnoses_missing_code" });
    expect(matchAssistantQuestion("How many medicines are missing a dosage?")).toEqual({ kind: "operation", id: "medications_missing_dosage" });
    expect(matchAssistantQuestion("Are there duplicate patient identifiers?")).toEqual({ kind: "operation", id: "duplicate_identifiers" });
    expect(matchAssistantQuestion("How many cholera cases were recorded?")).toEqual({ kind: "operation", id: "surveillance_cases" });
    expect(matchAssistantQuestion("How many surveillance alerts are active?")).toEqual({ kind: "operation", id: "surveillance_alerts" });
    expect(matchAssistantQuestion("What's the visit count?")).toEqual({ kind: "operation", id: "encounters" });
    expect(matchAssistantQuestion("Any cholera cases?")).toEqual({ kind: "operation", id: "surveillance_cases" });
    expect(matchAssistantQuestion("How many people are on the register?")).toEqual({ kind: "operation", id: "patient_register_total" });
  });

  it("rejects unsupported, misleading, and ambiguous questions without choosing a query", () => {
    expect(matchAssistantQuestion("select * from patients")).toMatchObject({ kind: "unsupported", reason: "sql" });
    expect(matchAssistantQuestion("How many patients named Tendai?")).toMatchObject({ kind: "unsupported", reason: "phi" });
    expect(matchAssistantQuestion("Predict the diabetes risk score")).toMatchObject({ kind: "unsupported", reason: "prediction" });
    expect(matchAssistantQuestion("Is there a cholera outbreak?")).toMatchObject({ kind: "unsupported", reason: "conclusion" });
    expect(matchAssistantQuestion("What is the weather?")).toMatchObject({ kind: "unsupported", reason: "unknown" });
    expect(matchAssistantQuestion("How many patients and visits?")).toMatchObject({ kind: "ambiguous" });
    expect(questionDateConflict("How many visits in January 2026?", "2026-06-01", "2026-06-30")).toBe(true);
    expect(questionDateConflict("How many visits were recorded?", "2026-06-01", "2026-06-30")).toBe(false);
  });

  it("lists examples only for permissions the user holds and rate-limits a burst", () => {
    const examples = assistantExamplesFor([PERMISSIONS.SURVEILLANCE_READ]);
    expect(examples.map((item) => item.id)).toEqual(["surveillance_cases", "surveillance_alerts"]);
    clearAssistantRateLimitsForTests();
    for (let attempt = 0; attempt < 20; attempt += 1) assertAssistantNotRateLimited("assistant-limit");
    expect(() => assertAssistantNotRateLimited("assistant-limit")).toThrow(AssistantRateLimitError);
  });

  it("renders the question box and an example", () => {
    const html = renderToStaticMarkup(createElement(AskAfriCare, {
      examples: [{ id: "encounters", title: "Visits", example: "How many visits were recorded?" }],
      facilities: [],
    }));
    expect(html).toContain("How many visits were recorded?");
    expect(html).toContain("Ask AfriCare");
    expect(html).toContain('role="log"');
    expect(html).toContain(">Send<");
  });
});
