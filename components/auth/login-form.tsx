"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

const loginFormSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

type LoginFormValues = z.infer<typeof loginFormSchema>;

export function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const {
    register,
    handleSubmit,
    setError: setFieldError,
    formState: { errors },
  } = useForm<LoginFormValues>({
    defaultValues: { email: "", password: "" },
  });

  useEffect(() => {
    const ping = () => {
      void fetch("/api/v1/warmup", { cache: "no-store" });
    };
    ping();
    const timer = window.setInterval(ping, 4 * 60 * 1000);
    return () => window.clearInterval(timer);
  }, []);

  const onSubmit = handleSubmit((values) => {
    setError(null);
    const parsed = loginFormSchema.safeParse(values);
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const field = issue.path[0];
        if (field === "email" || field === "password") {
          setFieldError(field, { message: issue.message });
        }
      }
      return;
    }

    void (async () => {
      setPending(true);
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 20000);
      try {
        const response = await fetch("/api/v1/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(parsed.data),
          signal: controller.signal,
        });
        const data = (await response.json()) as { message?: string };
        if (!response.ok) {
          setError(data.message ?? "Invalid credentials.");
          return;
        }
        const next = searchParams.get("next");
        router.replace(next && next.startsWith("/") ? next : "/dashboard");
        router.refresh();
      } catch (caught) {
        if (caught instanceof DOMException && caught.name === "AbortError") {
          setError("Sign-in is taking too long. Wait a few seconds and try again.");
        } else {
          setError("Unable to sign in. Please try again.");
        }
      } finally {
        window.clearTimeout(timer);
        setPending(false);
      }
    })();
  });

  return (
    <form onSubmit={onSubmit} className="space-y-5" noValidate>
      <div className="space-y-2">
        <label htmlFor="email" className="block text-sm font-medium text-foreground">
          Email
        </label>
        <input
          id="email"
          type="email"
          autoComplete="username"
          className="w-full rounded-xl border border-border bg-white px-3 py-2.5 text-sm outline-none ring-brand focus:ring-2"
          disabled={pending}
          {...register("email")}
        />
        {errors.email ? <p className="text-sm text-red-700">{errors.email.message}</p> : null}
      </div>

      <div className="space-y-2">
        <label htmlFor="password" className="block text-sm font-medium text-foreground">
          Password
        </label>
        <input
          id="password"
          type="password"
          autoComplete="current-password"
          className="w-full rounded-xl border border-border bg-white px-3 py-2.5 text-sm outline-none ring-brand focus:ring-2"
          disabled={pending}
          {...register("password")}
        />
        {errors.password ? (
          <p className="text-sm text-red-700">{errors.password.message}</p>
        ) : null}
      </div>

      {error ? (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800"
        >
          {error}
        </div>
      ) : null}

      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-full bg-[#08382b] px-4 py-3 text-sm font-medium text-white transition hover:bg-brand disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
