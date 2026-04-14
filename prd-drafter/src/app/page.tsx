"use client";

import { useMemo, useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

type FormState = {
  problem: string;
  domain: string;
  targetUsers: string;
  successMetric: string;
  rawNotes: string;
};

const initialForm: FormState = {
  problem: "",
  domain: "",
  targetUsers: "",
  successMetric: "",
  rawNotes: "",
};

const STEP_ICONS: Record<string, string> = {
  "Planning research...": "🔍",
  "Drafting PRD...": "✍️",
};

function stepIcon(text: string): string {
  if (STEP_ICONS[text]) return STEP_ICONS[text];
  if (text.startsWith("Searching:")) return "🔎";
  if (text.startsWith("Reading:")) return "📄";
  return "•";
}

export default function Home() {
  const [form, setForm] = useState<FormState>(initialForm);
  const [refine, setRefine] = useState("");

  const [draft, setDraft] = useState("");
  const [steps, setSteps] = useState<string[]>([]);
  const [stepsOpen, setStepsOpen] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const outputRef = useRef<HTMLDivElement | null>(null);
  const canSubmit = useMemo(
    () => form.problem.trim().length > 0 && !loading,
    [form.problem, loading]
  );

  async function runDraft(opts: { refine?: string } = {}) {
    setError(null);
    setLoading(true);
    setDraft("");
    setSteps([]);
    setStepsOpen(true);

    try {
      const res = await fetch("/api/draft-prd", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          refine: opts.refine?.trim() ? opts.refine.trim() : undefined,
          previousDraft: opts.refine?.trim() ? draft : undefined,
        }),
      });

      if (!res.ok) {
        const msg = await res.text().catch(() => "");
        throw new Error(msg || `Request failed (${res.status})`);
      }
      if (!res.body) throw new Error("No response body");

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";

        for (const line of lines) {
          if (!line.trim()) continue;
          try {
            const event = JSON.parse(line) as {
              type: "status" | "content";
              text: string;
            };
            if (event.type === "status") {
              setSteps((prev) => [...prev, event.text]);
            } else if (event.type === "content") {
              setDraft((prev) => prev + event.text);
            }
          } catch {
            // non-JSON line — ignore
          }
        }
      }

      requestAnimationFrame(() => {
        outputRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canSubmit) return;
    setRefine("");
    await runDraft();
  }

  async function onRefine(e: React.FormEvent) {
    e.preventDefault();
    if (!draft.trim() || !refine.trim() || loading) return;
    await runDraft({ refine });
  }

  const isDrafting =
    loading && steps.some((s) => s === "Drafting PRD...");
  const isResearching = loading && !isDrafting;

  return (
    <div className="min-h-dvh bg-zinc-50 text-zinc-900">
      <div className="mx-auto w-full max-w-4xl px-4 py-10">
        <header className="mb-8">
          <h1 className="text-2xl font-semibold tracking-tight">PRD Drafter</h1>
          <p className="mt-1 text-sm text-zinc-600">
            Paste a problem statement. The agent researches context, then
            produces a clean PRD draft you can refine.
          </p>
        </header>

        <form
          onSubmit={onSubmit}
          className="rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm"
        >
          <div className="grid gap-4">
            <div>
              <label
                className="text-sm font-medium text-zinc-900"
                htmlFor="problem"
              >
                Problem <span className="text-zinc-500">(required)</span>
              </label>
              <textarea
                id="problem"
                value={form.problem}
                onChange={(e) =>
                  setForm((p) => ({ ...p, problem: e.target.value }))
                }
                rows={6}
                placeholder="What problem are we solving? What's broken or missing? Why now?"
                className="mt-2 w-full resize-y rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm outline-none ring-0 focus:border-zinc-400"
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  className="text-sm font-medium text-zinc-900"
                  htmlFor="domain"
                >
                  Domain <span className="text-zinc-500">(optional)</span>
                </label>
                <input
                  id="domain"
                  value={form.domain}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, domain: e.target.value }))
                  }
                  placeholder="e.g., Fintech, B2B SaaS, Healthcare"
                  className="mt-2 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-400"
                />
              </div>

              <div>
                <label
                  className="text-sm font-medium text-zinc-900"
                  htmlFor="targetUsers"
                >
                  Target users <span className="text-zinc-500">(optional)</span>
                </label>
                <input
                  id="targetUsers"
                  value={form.targetUsers}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, targetUsers: e.target.value }))
                  }
                  placeholder="e.g., PMs at startups, warehouse operators"
                  className="mt-2 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-400"
                />
              </div>

              <div>
                <label
                  className="text-sm font-medium text-zinc-900"
                  htmlFor="successMetric"
                >
                  Success metric{" "}
                  <span className="text-zinc-500">(optional)</span>
                </label>
                <input
                  id="successMetric"
                  value={form.successMetric}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, successMetric: e.target.value }))
                  }
                  placeholder="e.g., +15% activation, -30% time-to-complete"
                  className="mt-2 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-400"
                />
              </div>

              <div>
                <label
                  className="text-sm font-medium text-zinc-900"
                  htmlFor="rawNotes"
                >
                  Raw notes <span className="text-zinc-500">(optional)</span>
                </label>
                <input
                  id="rawNotes"
                  value={form.rawNotes}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, rawNotes: e.target.value }))
                  }
                  placeholder="Links, constraints, context, research snippets"
                  className="mt-2 w-full rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-400"
                />
              </div>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="submit"
                disabled={!canSubmit}
                className="inline-flex items-center justify-center rounded-xl bg-zinc-900 px-4 py-2 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-50"
              >
                {loading ? (isResearching ? "Researching…" : "Drafting…") : "Draft PRD"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setForm(initialForm);
                  setRefine("");
                  setDraft("");
                  setSteps([]);
                  setError(null);
                }}
                className="text-sm text-zinc-600 hover:text-zinc-900"
              >
                Reset
              </button>
            </div>

            {error ? (
              <div className="rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
                {error}
              </div>
            ) : null}
          </div>
        </form>

        <div ref={outputRef} className="mt-8" />

        {/* Research steps panel */}
        {steps.length > 0 ? (
          <section className="mt-6 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
            <button
              type="button"
              onClick={() => setStepsOpen((o) => !o)}
              className="flex w-full items-center justify-between gap-2 text-left"
            >
              <span className="text-sm font-semibold text-zinc-700">
                Agent steps
                {isResearching ? (
                  <span className="ml-2 text-xs font-normal text-zinc-400">
                    Running…
                  </span>
                ) : null}
              </span>
              <span className="text-xs text-zinc-400">
                {stepsOpen ? "hide" : "show"}
              </span>
            </button>

            {stepsOpen ? (
              <ol className="mt-3 space-y-1.5">
                {steps.map((step, i) => (
                  <li
                    key={i}
                    className="flex items-start gap-2 text-xs text-zinc-600"
                  >
                    <span className="mt-px shrink-0">{stepIcon(step)}</span>
                    <span>{step}</span>
                  </li>
                ))}
                {loading ? (
                  <li className="flex items-start gap-2 text-xs text-zinc-400">
                    <span className="mt-px shrink-0 animate-pulse">●</span>
                    <span>Working…</span>
                  </li>
                ) : null}
              </ol>
            ) : null}
          </section>
        ) : null}

        {/* Draft output */}
        {draft ? (
          <section className="mt-6 rounded-2xl border border-zinc-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between gap-4">
              <h2 className="text-base font-semibold">Draft</h2>
              {isDrafting ? (
                <span className="text-xs text-zinc-500">Streaming…</span>
              ) : null}
            </div>

            <div className="prose prose-zinc mt-4 max-w-none">
              <ReactMarkdown remarkPlugins={[remarkGfm]}>{draft}</ReactMarkdown>
            </div>

            <form
              onSubmit={onRefine}
              className="mt-6 border-t border-zinc-100 pt-5"
            >
              <label
                className="text-sm font-medium text-zinc-900"
                htmlFor="refine"
              >
                Refine <span className="text-zinc-500">(feedback)</span>
              </label>
              <div className="mt-2 flex flex-col gap-3 sm:flex-row">
                <input
                  id="refine"
                  value={refine}
                  onChange={(e) => setRefine(e.target.value)}
                  placeholder="e.g., tighten MVP scope, add edge cases, rewrite for exec audience"
                  className="w-full flex-1 rounded-xl border border-zinc-200 bg-white px-3 py-2 text-sm outline-none focus:border-zinc-400"
                />
                <button
                  type="submit"
                  disabled={!refine.trim() || loading}
                  className="inline-flex items-center justify-center rounded-xl bg-zinc-900 px-4 py-2 text-sm font-medium text-white disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {loading ? "Re-drafting…" : "Refine"}
                </button>
              </div>
            </form>
          </section>
        ) : null}
      </div>
    </div>
  );
}
