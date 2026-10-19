import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { MonthlyActivity, RankedBars, monthCountLabel } from "@/components/charts/analytics";
import { ActivityChart, ScoreChart, TrendChart } from "@/components/charts/activity-chart";

describe("visible chart rendering", () => {
  it("draws a labeled bar for one month instead of a single dot", () => {
    const html = renderToStaticMarkup(createElement(TrendChart, {
      title: "Clinical visits",
      points: [{ label: "2026-10", value: 2 }],
    }));
    expect(html).toContain(">2<");
    expect(html).toContain("2026-10");
    expect(html).toContain("<rect");
    expect(html).not.toContain("chart-line");
  });

  it("states when a chart has no stored rows", () => {
    const trend = renderToStaticMarkup(createElement(TrendChart, { title: "Clinical visits", points: [] }));
    const bars = renderToStaticMarkup(createElement(ActivityChart, { title: "Diagnoses", rows: [] }));
    expect(trend).toContain("No trend points in this period");
    expect(bars).toContain("No recorded rows in this period");
  });

  it("keeps one category from filling the whole chart", () => {
    const html = renderToStaticMarkup(createElement(ActivityChart, {
      title: "Diagnoses",
      rows: [{ label: "Observation", value: 1 }],
    }));
    expect(html).toContain('width="72"');
    expect(html).toContain(">1<");
    expect(html).not.toContain("chart-bar");
  });

  it("draws saved accuracy scores on a 0 to 1 axis", () => {
    const html = renderToStaticMarkup(createElement(ScoreChart, {
      title: "Held-out accuracy",
      rows: [{ label: "LR-DIABETES-001", value: 0.713781457675128 }],
    }));
    expect(html).toContain("LR-DIABETES-001");
    expect(html).toContain(">0.5<");
    expect(html).toContain(">0.71<");
    expect(html).not.toContain("chart-bar");
  });

  it("does not invent months when only one month is stored", () => {
    const html = renderToStaticMarkup(createElement(MonthlyActivity, {
      title: "Clinic activity",
      series: [
        { name: "Visits", color: "#0f6b4c", points: [{ month: "2026-10", value: 3 }] },
        { name: "Registrations", color: "#08382b", points: [{ month: "2026-10", value: 3 }] },
      ],
    }));
    expect(html).toContain("at least two months");
    expect(html).toContain("2026-10");
    expect(html).toContain(">3<");
    expect(html).not.toContain("2026-09");
  });

  it("keeps diagnosis names beside a horizontal count", () => {
    const html = renderToStaticMarkup(createElement(RankedBars, {
      title: "Diagnoses",
      rows: [{ label: "Tension-type headache", value: 1 }],
    }));
    expect(html).toContain("Tension-type headache");
    expect(html).toContain(">1<");
    expect(html).toContain('aria-label="Tension-type headache: 1"');
  });

  it("names the month, series and count on a monthly bar", () => {
    expect(monthCountLabel("2026-07", "Visits", 72)).toBe("July 2026 · Visits · 72");
    const html = renderToStaticMarkup(createElement(MonthlyActivity, {
      title: "Clinic activity",
      series: [
        { name: "Visits", color: "#0f6b4c", points: [{ month: "2026-04", value: 40 }, { month: "2026-07", value: 72 }] },
        { name: "Registrations", color: "#08382b", points: [{ month: "2026-04", value: 22 }, { month: "2026-07", value: 42 }] },
      ],
    }));
    expect(html).toContain("July 2026 · Visits · 72");
    expect(html).toContain("April 2026 · Registrations · 22");
  });

  it("shows the leading diagnoses and keeps the rest behind show more", () => {
    const html = renderToStaticMarkup(createElement(RankedBars, {
      title: "Diagnoses",
      initialCount: 2,
      rows: [
        { label: "Skin infection review", value: 33 },
        { label: "Hypertension review", value: 32 },
        { label: "Minor injury review", value: 32 },
      ],
    }));
    expect(html).toContain("Skin infection review");
    expect(html).toContain(">33<");
    expect(html).toContain("Show 1 more");
    expect(html).toContain("Minor injury review");
  });
});
