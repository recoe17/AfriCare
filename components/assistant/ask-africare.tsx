"use client";

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from "react";

import { RankedBars } from "@/components/charts/analytics";
import { diseasePresentationLabel } from "@/lib/presentation/disease-label";

type Example = { id: string; title: string; example: string };
type Answer = {
  outcome: "answered";
  answer: string;
  operation: { id: string; title: string };
  period: { from: string; to: string; inclusiveDays: number; appliesToCount: boolean };
  scope: { facilityCount: number; facilities: Array<{ name: string }> };
  counts: { recorded: number; incomplete: number | null };
  rows: Array<{ label: string; value: number }>;
  caveats: string[];
};
type Turn =
  | { id: string; role: "user"; text: string }
  | { id: string; role: "assistant"; answer: Answer }
  | { id: string; role: "assistant"; error: string; suggestions: string[] };

export function AskAfriCare({
  examples,
  facilities,
}: {
  examples: Example[];
  facilities: Array<{ id: string; name: string }>;
}) {
  const [question, setQuestion] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [facilityId, setFacilityId] = useState("");
  const [loading, setLoading] = useState(false);
  const [turns, setTurns] = useState<Turn[]>([]);
  const threadRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const thread = threadRef.current;
    if (thread && (turns.length > 0 || loading)) thread.scrollTop = thread.scrollHeight;
  }, [turns, loading]);

  async function ask(text: string) {
    const trimmed = text.trim();
    if (trimmed.length < 3 || loading) return;
    setTurns((current) => [...current, { id: crypto.randomUUID(), role: "user", text: trimmed }]);
    setQuestion("");
    setLoading(true);
    try {
      const response = await fetch("/api/v1/assistant/ask", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          question: trimmed,
          ...(from ? { from } : {}),
          ...(to ? { to } : {}),
          ...(facilityId ? { facilityId } : {}),
        }),
      });
      const body = (await response.json()) as Answer & { message?: string; details?: { options?: Example[] } };
      if (!response.ok) {
        setTurns((current) => [...current, {
          id: crypto.randomUUID(),
          role: "assistant",
          error: body.message ?? "Ask AfriCare could not answer.",
          suggestions: body.details?.options?.map((option) => option.example) ?? [],
        }]);
        return;
      }
      setTurns((current) => [...current, { id: crypto.randomUUID(), role: "assistant", answer: body }]);
    } catch {
      setTurns((current) => [...current, {
        id: crypto.randomUUID(),
        role: "assistant",
        error: "Ask AfriCare could not be reached. Nothing was counted.",
        suggestions: [],
      }]);
    } finally {
      setLoading(false);
      inputRef.current?.focus();
    }
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    void ask(question);
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void ask(question);
    }
  }

  return (
    <section className="flex h-[min(52rem,calc(100dvh-8.5rem))] min-h-[28rem] flex-col overflow-hidden rounded-3xl border border-border bg-white shadow-sm">
      <header className="border-b border-border px-5 py-4">
        <p className="font-[family-name:var(--font-display)] text-lg font-semibold">Ask AfriCare</p>
        <p className="mt-1 text-sm text-foreground/70">Ask a clinic question. AfriCare looks up the stored counts.</p>
      </header>

      <div ref={threadRef} role="log" aria-live="polite" aria-relevant="additions" className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-4 py-5">
        {turns.length === 0 ? (
          <div className="my-auto grid gap-4">
            <article className="mr-auto max-w-[90%] rounded-3xl rounded-tl-md bg-[#f3f7f4] px-4 py-3">
              <p className="text-xs font-medium text-brand">Ask AfriCare</p>
              <p className="mt-1 text-sm leading-relaxed">
                Ask in ordinary language. I will read the clinic records and answer with a count.
              </p>
            </article>
            {examples.length > 0 ? (
              <div className="grid gap-2">
                <div className="grid gap-2 sm:grid-cols-3">
                  {examples.slice(0, 3).map((example) => (
                    <button
                      key={example.id}
                      type="button"
                      onClick={() => {
                        setQuestion(example.example);
                        inputRef.current?.focus();
                      }}
                      className="rounded-2xl border border-border bg-white px-3 py-3 text-left text-sm hover:border-brand"
                    >
                      {example.example}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <p className="text-sm">Your account has no count questions available.</p>
            )}
          </div>
        ) : null}

        {turns.map((turn) => turn.role === "user" ? (
          <article key={turn.id} className="ml-auto max-w-[85%] rounded-3xl rounded-tr-md bg-[#08382b] px-4 py-3 text-sm text-white">
            {turn.text}
          </article>
        ) : "error" in turn ? (
          <article key={turn.id} role="alert" className="mr-auto max-w-[90%] rounded-3xl rounded-tl-md border border-red-200 bg-red-50 px-4 py-3 text-sm">
            <p className="text-xs font-medium text-red-800">Ask AfriCare</p>
            <p className="mt-1">{turn.error}</p>
            {turn.suggestions.length > 0 ? (
              <ul className="mt-2 grid gap-1">
                {turn.suggestions.map((suggestion) => (
                  <li key={suggestion}>
                    <button type="button" onClick={() => setQuestion(suggestion)} className="text-left text-brand underline">
                      {suggestion}
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </article>
        ) : (
          <article key={turn.id} className="mr-auto grid w-full max-w-[92%] gap-3 rounded-3xl rounded-tl-md border border-border bg-white px-4 py-3">
            <p className="text-xs font-medium text-brand">Ask AfriCare</p>
            <p className="font-[family-name:var(--font-display)] text-xl font-semibold leading-snug">{turn.answer.answer}</p>
            <p className="text-sm text-foreground/70">
              {turn.answer.period.from} to {turn.answer.period.to}
              {turn.answer.scope.facilityCount ? ` · ${turn.answer.scope.facilityCount} clinics` : ""}
            </p>
            {turn.answer.rows.length > 0 ? (
              <RankedBars
                title={turn.answer.operation.title}
                caption="Stored counts"
                rows={turn.answer.rows.map((row) => ({ label: diseasePresentationLabel(row.label), value: row.value }))}
              />
            ) : (
              <p className="rounded-2xl border border-border bg-[#f3f7f4] px-4 py-3 text-sm">No chart rows were returned for this question.</p>
            )}
            {examples.filter((example) => example.id !== turn.answer.operation.id).slice(0, 2).length > 0 ? (
              <div className="flex flex-wrap gap-2">
                {examples.filter((example) => example.id !== turn.answer.operation.id).slice(0, 2).map((example) => (
                  <button key={example.id} type="button" onClick={() => { setQuestion(example.example); inputRef.current?.focus(); }} className="rounded-full border border-border bg-white px-3 py-1 text-left text-xs">
                    {example.example}
                  </button>
                ))}
              </div>
            ) : null}
          </article>
        ))}

        {loading ? (
          <article className="mr-auto rounded-3xl rounded-tl-md bg-[#f3f7f4] px-4 py-3 text-sm text-foreground/70">
            Looking up stored counts…
          </article>
        ) : null}
      </div>

      <form onSubmit={onSubmit} className="border-t border-border bg-white px-4 py-3">
        <details className="mb-2">
          <summary className="cursor-pointer text-xs font-medium text-foreground/70">Dates and clinic</summary>
          <div className="mt-2 grid gap-2 sm:grid-cols-3">
            <label className="grid gap-1 text-xs text-foreground/70">
              From
              <input type="date" value={from} onChange={(event) => setFrom(event.target.value)} className="rounded-xl border border-border px-2 py-1.5 text-sm text-foreground" />
            </label>
            <label className="grid gap-1 text-xs text-foreground/70">
              To
              <input type="date" value={to} onChange={(event) => setTo(event.target.value)} className="rounded-xl border border-border px-2 py-1.5 text-sm text-foreground" />
            </label>
            <label className="grid gap-1 text-xs text-foreground/70">
              Clinic
              <select value={facilityId} onChange={(event) => setFacilityId(event.target.value)} className="rounded-xl border border-border px-2 py-1.5 text-sm text-foreground">
                <option value="">All assigned clinics</option>
                {facilities.map((facility) => (
                  <option key={facility.id} value={facility.id}>{facility.name}</option>
                ))}
              </select>
            </label>
          </div>
          <p className="mt-2 text-xs text-foreground/60">Empty dates use the last 30 days.</p>
        </details>
        <div className="flex items-end gap-2">
          <textarea
            ref={inputRef}
            value={question}
            onChange={(event) => setQuestion(event.target.value)}
            onKeyDown={onKeyDown}
            rows={2}
            maxLength={300}
            className="min-h-12 flex-1 resize-none rounded-2xl border border-border px-3 py-2 text-sm"
            placeholder="How many visits were recorded?"
            aria-label="Question"
          />
          <button
            type="submit"
            disabled={loading || question.trim().length < 3}
            className="rounded-full bg-[#08382b] px-4 py-2 text-sm font-medium text-white disabled:opacity-50"
          >
            Send
          </button>
        </div>
      </form>
    </section>
  );
}
