import Link from "next/link";

import { Logo } from "@/components/brand/logo";
import { ActivityChart, TrendChart } from "@/components/charts/activity-chart";

const previewBars = [
  { label: "Records", value: 42 },
  { label: "Encounters", value: 28 },
  { label: "Labs", value: 16 },
  { label: "Signals", value: 5 },
];

const previewTrend = [
  { label: "Jan", value: 4 },
  { label: "Feb", value: 6 },
  { label: "Mar", value: 5 },
  { label: "Apr", value: 9 },
  { label: "May", value: 7 },
  { label: "Jun", value: 11 },
];

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-6xl flex-col gap-16 px-6 py-8">
      <header className="flex items-center justify-between">
        <Logo />
        <Link href="/login" className="rounded-full bg-brand px-4 py-2 text-sm font-medium text-white">
          Sign in
        </Link>
      </header>

      <section className="rise grid items-center gap-10 lg:grid-cols-[1.1fr_0.9fr]">
        <div className="space-y-6">
          <p className="text-sm font-medium tracking-[0.22em] text-brand uppercase">Clinical records for Zimbabwe</p>
          <h1 className="font-[family-name:var(--font-display)] text-5xl leading-[1.05] font-semibold tracking-tight sm:text-6xl">
            Care that stays with the record.
          </h1>
          <p className="max-w-xl text-lg leading-relaxed text-foreground/75">
            AfriCare keeps patient charts, model-estimated NCD risk, and cholera and typhoid signals in one authorised workspace.
          </p>
          <div className="flex flex-wrap gap-3">
            <Link href="/login" className="rounded-full bg-[#08382b] px-5 py-3 text-sm font-medium text-white">
              Enter the clinic workspace
            </Link>
            <Link href="/dashboard" className="rounded-full border border-border bg-white px-5 py-3 text-sm font-medium">
              Open dashboard
            </Link>
          </div>
        </div>
        <div className="rise relative rounded-[2rem] border border-white/70 bg-white/70 p-6 shadow-[0_30px_80px_-40px_rgba(8,56,43,0.55)] backdrop-blur">
          <div className="mb-6 flex items-center justify-between">
            <Logo size={36} wordmark={false} />
            <span className="rounded-full bg-brand-muted px-3 py-1 text-xs font-medium text-brand">Assigned facilities</span>
          </div>
          <ActivityChart
            title="Recorded activity"
            caption="Illustration of the dashboard chart. These bars are not live patient counts."
            rows={previewBars}
          />
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        {[
          ["Clinical record", "Encounters, vitals, diagnoses, medicines, allergies, and laboratory results stay on the patient chart."],
          ["Risk, stated plainly", "Stored model results show the model identifier, probability, and classification. Missing features stop the request."],
          ["Surveillance signals", "Cholera and typhoid alerts are potential signals for public-health review, not confirmed outbreaks."],
        ].map(([title, body], index) => (
          <article key={title} className="rise rounded-3xl border border-border bg-white/80 p-6" style={{ animationDelay: `${index * 80}ms` }}>
            <h2 className="font-[family-name:var(--font-display)] text-xl font-semibold">{title}</h2>
            <p className="mt-3 text-sm leading-relaxed text-foreground/75">{body}</p>
          </article>
        ))}
      </section>

      <TrendChart
        title="How a monthly trend is drawn"
        caption="Sample shape only. Signed-in dashboards plot the counts stored for your facilities."
        points={previewTrend}
      />
    </main>
  );
}
