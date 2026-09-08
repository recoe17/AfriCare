"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";

export function LogoutButton({ className = "" }: { className?: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <button
      type="button"
      disabled={pending}
      className={`rounded-lg border border-border bg-white px-4 py-2 text-sm font-medium text-foreground transition hover:bg-brand-muted/40 disabled:opacity-60 ${className}`}
      onClick={() => {
        startTransition(async () => {
          await fetch("/api/v1/auth/logout", { method: "POST" });
          router.replace("/login");
          router.refresh();
        });
      }}
    >
      {pending ? "Signing out…" : "Sign out"}
    </button>
  );
}
