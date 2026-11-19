import Link from "next/link";
import { Suspense } from "react";

import { LoginForm } from "@/components/auth/login-form";
import { Logo } from "@/components/brand/logo";
import { ActivityChart } from "@/components/charts/activity-chart";

export default function LoginPage() {
  return (
    <main className="relative mx-auto grid min-h-screen w-full max-w-6xl items-center gap-10 px-6 py-10 lg:grid-cols-2">
      <section className="rise pointer-events-none hidden flex-col gap-8 lg:flex">
        <Logo />
        <div>
          <h1 className="font-[family-name:var(--font-display)] text-5xl leading-tight font-semibold">
            The chart, the signal, and the next review.
          </h1>
          <p className="mt-4 max-w-md text-foreground/75">
            Staff sign in to the facilities they are assigned. Counts on the dashboard come from stored records.
          </p>
        </div>
        <ActivityChart
          title="Workspace preview"
          caption="Illustration only. Your dashboard uses authorised records after sign-in."
          rows={[
            { label: "Patients", value: 18 },
            { label: "Visits", value: 11 },
            { label: "Results", value: 7 },
          ]}
        />
      </section>

      <section className="rise relative z-20 mx-auto w-full max-w-md rounded-[2rem] border border-border bg-white/90 p-8 shadow-sm">
        <Link href="/" className="mb-8 inline-flex lg:hidden">
          <Logo />
        </Link>
        <h2 className="font-[family-name:var(--font-display)] text-3xl font-semibold">Sign in</h2>
        <p className="mt-2 text-sm text-foreground/70">For authorised clinic and public-health staff.</p>
        <div className="mt-6">
          <Suspense fallback={<p className="text-sm text-foreground/70">Loading sign-in form…</p>}>
            <LoginForm />
          </Suspense>
        </div>
      </section>
    </main>
  );
}
