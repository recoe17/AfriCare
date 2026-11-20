import { diseasePresentationLabel } from "@/lib/presentation/disease-label";

export type AreaCaseRow = {
  disease: string;
  district: string;
  province?: string;
  eligibleCount: number;
  recordedCount: number;
};

export type AreaAlertRow = {
  disease: string;
  status: string;
  district: { name: string } | null;
  province: { name: string } | null;
};

export type AreaCaseFile = {
  disease: string;
  status: string;
  caseClassification: string;
  district: { name: string };
};

type DistrictCard = {
  district: string;
  province: string;
  choleraEligible: number;
  typhoidEligible: number;
  choleraRecorded: number;
  typhoidRecorded: number;
  choleraClosed: number;
  typhoidClosed: number;
  activeSignals: string[];
  resolvedSignals: string[];
};

function emptyCard(district: string, province = ""): DistrictCard {
  return {
    district,
    province,
    choleraEligible: 0,
    typhoidEligible: 0,
    choleraRecorded: 0,
    typhoidRecorded: 0,
    choleraClosed: 0,
    typhoidClosed: 0,
    activeSignals: [],
    resolvedSignals: [],
  };
}

export function groupSurveillanceAreas(
  rows: AreaCaseRow[],
  alerts: AreaAlertRow[] = [],
  files: AreaCaseFile[] = [],
): DistrictCard[] {
  const cards = new Map<string, DistrictCard>();
  for (const row of rows) {
    const current = cards.get(row.district) ?? emptyCard(row.district, row.province ?? "");
    if (row.province) current.province = row.province;
    if (row.disease === "CHOLERA") {
      current.choleraEligible += row.eligibleCount;
      current.choleraRecorded += row.recordedCount;
    }
    if (row.disease === "TYPHOID") {
      current.typhoidEligible += row.eligibleCount;
      current.typhoidRecorded += row.recordedCount;
    }
    cards.set(row.district, current);
  }
  for (const file of files) {
    if (file.caseClassification === "DISCARDED") continue;
    const name = file.district.name;
    const current = cards.get(name) ?? emptyCard(name);
    if (file.status === "CLOSED") {
      if (file.disease === "CHOLERA") current.choleraClosed += 1;
      if (file.disease === "TYPHOID") current.typhoidClosed += 1;
    }
    cards.set(name, current);
  }
  for (const alert of alerts) {
    const name = alert.district?.name;
    if (!name) continue;
    const current = cards.get(name) ?? emptyCard(name);
    const label = diseasePresentationLabel(alert.disease);
    if (alert.status === "ACTIVE" && !current.activeSignals.includes(label)) current.activeSignals.push(label);
    if (alert.status === "RESOLVED" && !current.resolvedSignals.includes(label)) current.resolvedSignals.push(label);
    cards.set(name, current);
  }
  return [...cards.values()].sort((left, right) => left.district.localeCompare(right.district));
}

function heat(value: number, max: number) {
  const t = max <= 0 ? 0 : value / max;
  const light = 92 - Math.round(t * 48);
  return `hsl(162 42% ${light}%)`;
}

function DiseaseMap({
  title,
  disease,
  cards,
  max,
  valueOf,
  closedOf,
}: {
  title: string;
  disease: "Cholera" | "Typhoid";
  cards: DistrictCard[];
  max: number;
  valueOf: (card: DistrictCard) => number;
  closedOf: (card: DistrictCard) => number;
}) {
  return (
    <article className="rounded-2xl border border-border bg-white p-4">
      <h4 className="font-medium">{title}</h4>
      <p className="mt-1 text-xs text-foreground/60">
        Eligible reports in these dates. Closed means the surveillance file was closed, not that the person recovered.
      </p>
      {cards.length === 0 ? (
        <p className="mt-3 text-sm text-foreground/70">No stored cases.</p>
      ) : (
        <ul className="mt-3 grid gap-2">
          {cards.map((card) => {
            const value = valueOf(card);
            const closed = closedOf(card);
            const flagged = card.activeSignals.includes(disease);
            const resolved = card.resolvedSignals.includes(disease);
            return (
              <li
                key={`${disease}-${card.district}`}
                className={`rounded-xl border px-3 py-3 ${flagged ? "border-[#08382b] ring-2 ring-[#08382b]/15" : "border-border/70"}`}
                style={{ background: heat(value, max) }}
              >
                <div className="flex items-baseline justify-between gap-3">
                  <span>
                    <span className="block text-sm font-medium">{card.district}</span>
                    <span className="block text-xs text-foreground/65">{card.province || "Assigned province"}</span>
                  </span>
                  <span className="text-lg font-semibold tabular-nums">{value}</span>
                </div>
                <p className="mt-1 text-xs text-foreground/70">Closed files: {closed}</p>
                {flagged ? <p className="mt-1 text-xs font-medium">Active {disease.toLowerCase()} signal to review</p> : null}
                {resolved && !flagged ? (
                  <p className="mt-1 text-xs text-foreground/70">Resolved {disease.toLowerCase()} signal</p>
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </article>
  );
}

export function SurveillanceAreaBoard({
  rows,
  alerts = [],
  files = [],
}: {
  rows: AreaCaseRow[];
  alerts?: AreaAlertRow[];
  files?: AreaCaseFile[];
}) {
  const cards = groupSurveillanceAreas(rows, alerts, files);
  const choleraMax = Math.max(0, ...cards.map((card) => card.choleraEligible));
  const typhoidMax = Math.max(0, ...cards.map((card) => card.typhoidEligible));

  return (
    <section className="grid gap-3" aria-labelledby="area-board-heading">
      <div>
        <h3 id="area-board-heading" className="font-[family-name:var(--font-display)] text-xl font-semibold">
          Cholera and typhoid by district
        </h3>
        <p className="mt-1 max-w-2xl text-sm leading-relaxed text-foreground/70">
          Darker tiles have more eligible reported cases. Closed files are shown separately. A closed file is not a clinical
          cure. This is not a national GIS map and not a confirmed outbreak.
        </p>
      </div>
      <div className="grid gap-3 lg:grid-cols-2">
        <DiseaseMap
          title="Cholera"
          disease="Cholera"
          cards={cards}
          max={choleraMax}
          valueOf={(card) => card.choleraEligible}
          closedOf={(card) => card.choleraClosed}
        />
        <DiseaseMap
          title="Typhoid"
          disease="Typhoid"
          cards={cards}
          max={typhoidMax}
          valueOf={(card) => card.typhoidEligible}
          closedOf={(card) => card.typhoidClosed}
        />
      </div>
    </section>
  );
}
