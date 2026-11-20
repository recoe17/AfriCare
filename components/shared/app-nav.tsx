import Link from "next/link";

import { LogoutButton } from "@/components/auth/logout-button";
import { Logo } from "@/components/brand/logo";
import type { AuthenticatedUser } from "@/server/domain/auth-context";
import { PERMISSIONS } from "@/lib/auth/constants";
import { canReadResearch } from "@/lib/research/access";

export function AppNav({
  user,
  current,
}: {
  user: AuthenticatedUser;
  current?: "dashboard" | "patients" | "research" | "surveillance" | "assistant" | "data-quality";
}) {
  const canReadPatients = user.permissions.includes(PERMISSIONS.PATIENT_READ);
  const canReviewQuality = [
    PERMISSIONS.PATIENT_READ,
    PERMISSIONS.ENCOUNTER_READ,
    PERMISSIONS.VITAL_READ,
    PERMISSIONS.DIAGNOSIS_READ,
    PERMISSIONS.MEDICATION_READ,
  ].some((permission) => user.permissions.includes(permission));
  const canReadSurveillance = user.permissions.includes(PERMISSIONS.SURVEILLANCE_READ);
  const showResearch = canReadResearch(user.permissions);
  const primary = [
    { href: "/dashboard", id: "dashboard" as const, label: "Overview" },
    ...(canReadPatients ? [{ href: "/patients", id: "patients" as const, label: "Records" }] : []),
    ...(showResearch ? [{ href: "/research", id: "research" as const, label: "Prediction lab" }] : []),
    ...(canReadSurveillance ? [{ href: "/surveillance", id: "surveillance" as const, label: "Surveillance" }] : []),
  ];
  const more = [
    { href: "/assistant", id: "assistant" as const, label: "Ask AfriCare" },
    ...(canReviewQuality ? [{ href: "/data-quality", id: "data-quality" as const, label: "Incomplete records" }] : []),
  ];
  const linkClass = (active: boolean, dark: boolean) =>
    active
      ? dark
        ? "bg-white/15 text-white"
        : "bg-brand text-white"
      : dark
        ? "text-white/75 hover:bg-white/10 hover:text-white"
        : "text-foreground/70 hover:bg-white";

  const links = (
    items: Array<{ href: string; id: NonNullable<typeof current>; label: string }>,
    dark: boolean,
  ) =>
    items.map((item) => (
      <Link key={item.href} href={item.href} className={`rounded-xl px-3 py-2 text-sm font-medium ${linkClass(current === item.id, dark)}`}>
        {item.label}
      </Link>
    ));

  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-64 flex-col border-r border-white/10 bg-[#08382b] px-4 py-5 text-white md:flex">
        <Link href="/dashboard" className="px-2">
          <Logo size={36} wordmarkClassName="text-white" accentClassName="text-[#b7f3d4]" />
        </Link>
        <nav className="mt-8 flex flex-1 flex-col gap-1" aria-label="Primary">
          {links(primary, true)}
        </nav>
        <nav className="mt-4 border-t border-white/15 pt-3" aria-label="More">
          <p className="px-3 pb-1 text-[11px] font-medium tracking-[0.14em] text-white/45 uppercase">More</p>
          {links(more, true)}
        </nav>
        <div className="mt-4 border-t border-white/15 pt-4">
          <p className="px-2 text-sm font-medium">{user.firstName} {user.lastName}</p>
          <p className="px-2 text-xs text-white/60">
            {user.facilities.length === 0
              ? "No clinic assigned"
              : user.facilities.length === 1
                ? user.facilities[0]?.name
                : `${user.facilities.length} clinics · ${user.primaryFacility?.name ?? user.facilities[0]?.name}`}
          </p>
          <div className="mt-3">
            <LogoutButton className="w-full border-white/20 bg-transparent text-white hover:bg-white/10" />
          </div>
        </div>
      </aside>
      <header className="sticky top-0 z-10 border-b border-border bg-white/90 px-4 py-3 backdrop-blur md:hidden">
        <div className="flex items-center justify-between gap-3">
          <Link href="/dashboard"><Logo size={32} /></Link>
          <LogoutButton />
        </div>
        <nav className="mt-3 flex gap-1 overflow-x-auto whitespace-nowrap text-sm" aria-label="Primary">
          {links([...primary, ...more], false)}
        </nav>
      </header>
    </>
  );
}
