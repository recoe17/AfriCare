import {
  DEMO_DISEASE_LABEL,
  DEMO_DISEASE_ORDER,
  DEMO_PREDICTION_OVERVIEW_NOTICE,
  groupDemoPredictionOverview,
  positiveDiseases,
  type DemoDiseaseId,
  type DemoOverviewPerson,
} from "@/lib/research/demo-prediction-overview";

function percent(value: number) {
  return `${Math.round(value * 100)}%`;
}

function PersonRow({ person, disease }: { person: DemoOverviewPerson; disease?: DemoDiseaseId }) {
  const extras = positiveDiseases(person).filter((item) => item !== disease);
  return (
    <li className="rounded-xl border border-border/80 px-3 py-2 text-sm">
      <p className="font-medium">{person.displayName}</p>
      <p className="font-mono text-xs text-foreground/55">{person.code}</p>
      {disease ? (
        <p className="mt-1 text-foreground/70">
          Probability {percent(person.scores[disease].probability)} · class 1
        </p>
      ) : (
        <p className="mt-1 text-foreground/70">
          {positiveDiseases(person).map((item) => DEMO_DISEASE_LABEL[item]).join(" + ")}
        </p>
      )}
      {disease && extras.length > 0 ? (
        <p className="mt-1 text-xs text-foreground/60">Also listed under {extras.map((item) => DEMO_DISEASE_LABEL[item]).join(", ")}</p>
      ) : null}
    </li>
  );
}

export function PredictionOverview({ people }: { people: DemoOverviewPerson[] }) {
  const grouped = groupDemoPredictionOverview(people);
  if (people.length === 0) {
    return (
      <section className="rounded-3xl border border-border bg-white p-5" aria-labelledby="prediction-overview-heading">
        <h2 id="prediction-overview-heading" className="font-[family-name:var(--font-display)] text-2xl font-semibold">
          Who is classed as likely
        </h2>
        <p className="mt-2 text-sm text-foreground/75">
          No dummy clinic records have been labelled yet. Existing SYN6M patients must be assigned before this board
          fills.
        </p>
      </section>
    );
  }
  return (
    <section
      id="prediction-overview"
      className="grid gap-4 rounded-3xl border border-border bg-white p-5"
      aria-labelledby="prediction-overview-heading"
    >
      <div>
        <h2 id="prediction-overview-heading" className="font-[family-name:var(--font-display)] text-2xl font-semibold">
          Who is classed as likely
        </h2>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-foreground/75">{DEMO_PREDICTION_OVERVIEW_NOTICE}</p>
        <p className="mt-2 text-sm text-foreground/70">
          Threshold {grouped.threshold.toFixed(2)} · {grouped.cohortSize} existing dummy clinic records
        </p>
        <dl className="mt-3 grid gap-2 sm:grid-cols-4 text-sm">
          <div className="rounded-xl border border-border px-3 py-2">
            <dt className="text-foreground/60">One condition</dt>
            <dd className="font-[family-name:var(--font-display)] text-2xl font-semibold">{grouped.oneCondition}</dd>
          </div>
          <div className="rounded-xl border border-border px-3 py-2">
            <dt className="text-foreground/60">Two conditions</dt>
            <dd className="font-[family-name:var(--font-display)] text-2xl font-semibold">{grouped.twoConditions}</dd>
          </div>
          <div className="rounded-xl border border-border px-3 py-2">
            <dt className="text-foreground/60">All three</dt>
            <dd className="font-[family-name:var(--font-display)] text-2xl font-semibold">{grouped.threeConditions}</dd>
          </div>
          <div className="rounded-xl border border-border px-3 py-2">
            <dt className="text-foreground/60">None of the three</dt>
            <dd className="font-[family-name:var(--font-display)] text-2xl font-semibold">{grouped.nonePositive}</dd>
          </div>
        </dl>
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        {DEMO_DISEASE_ORDER.map((disease) => (
          <div key={disease} className="rounded-2xl border border-border bg-brand-muted/20 p-4">
            <h3 className="font-medium">{DEMO_DISEASE_LABEL[disease]}</h3>
            <p className="mt-1 font-[family-name:var(--font-display)] text-3xl font-semibold">
              {grouped.likely[disease].length}
            </p>
            <p className="text-xs text-foreground/60">Patients class 1 at the cut-off</p>
            <ul className="mt-3 grid max-h-80 gap-2 overflow-y-auto pr-1">
              {grouped.likely[disease].map((person) => (
                <PersonRow key={person.code} person={person} disease={disease} />
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="rounded-2xl border border-border bg-white p-4">
        <h3 className="font-medium">More than one condition</h3>
        <p className="mt-1 text-sm text-foreground/70">
          {grouped.moreThanOne.length} dummy clinic {grouped.moreThanOne.length === 1 ? "record appears" : "records appear"} on
          two or three lists ({grouped.twoConditions} with two, {grouped.threeConditions} with all three). That is
          comorbidity on this board, not a confirmed diagnosis.
        </p>
        <ul className="mt-3 grid max-h-80 gap-2 overflow-y-auto sm:grid-cols-2">
          {grouped.moreThanOne.map((person) => (
            <PersonRow key={person.code} person={person} />
          ))}
        </ul>
      </div>
    </section>
  );
}
