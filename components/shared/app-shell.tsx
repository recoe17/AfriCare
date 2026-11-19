import type { ReactNode } from "react";

import { AppNav } from "@/components/shared/app-nav";
import { DemoPath } from "@/components/shared/demo-path";
import type { AuthenticatedUser } from "@/server/domain/auth-context";

export function AppShell({
  user,
  current,
  width = "wide",
  fill = false,
  children,
}: {
  user: AuthenticatedUser;
  current?: "dashboard" | "patients" | "research" | "surveillance" | "assistant" | "data-quality";
  width?: "wide" | "content" | "narrow";
  fill?: boolean;
  children: ReactNode;
}) {
  const max = width === "narrow" ? "max-w-3xl" : width === "content" ? "max-w-5xl" : "max-w-6xl";
  return (
    <div className={fill ? "flex min-h-dvh flex-col md:pl-64" : "min-h-screen md:pl-64"}>
      <AppNav user={user} {...(current ? { current } : {})} />
      <main className={`mx-auto flex w-full ${max} flex-col gap-6 px-4 py-5 md:px-8 md:py-8 ${fill ? "min-h-0 flex-1" : ""}`}>
        <DemoPath user={user} {...(current ? { current } : {})} />
        {children}
      </main>
    </div>
  );
}
