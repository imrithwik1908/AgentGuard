"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

const steps: Array<{ title: string; body: string; href: string; cta: string; visual: React.ReactNode }> = [
  {
    title: "Connect your app",
    body: "Wrap the function that answers a request. Every call becomes a run in AgentGuard, with each retrieval, model call, and tool call recorded as a step. Your users notice nothing.",
    href: "/docs#quickstart",
    cta: "See the 10-line quickstart",
    visual: (
      <pre className="overflow-x-auto font-mono text-[12px] leading-6 text-slate-200">
        <span className="text-accent-300">@ag.trace_run</span>(&quot;answer-question&quot;){"\n"}
        <span className="text-slate-400">def</span> answer(question):{"\n"}
        {"    "}docs = retrieve(question){"\n"}
        {"    "}<span className="text-slate-400">return</span> llm(question, docs)
      </pre>
    )
  },
  {
    title: "Define the scenarios that matter",
    body: "A test suite is a list of questions your app must keep handling well, each with what a good answer includes: required text, the right source document, the right tool.",
    href: "/datasets",
    cta: "Open test suites",
    visual: (
      <ul className="space-y-2 text-[13px]">
        {["Can I return an opened laptop after 45 days?", "Is January 20 inside the holiday window?", "How long do I have to return a monitor?"].map((q) => (
          <li key={q} className="rounded-lg bg-white/5 px-3 py-2 text-slate-200 ring-1 ring-white/10">{q}</li>
        ))}
      </ul>
    )
  },
  {
    title: "Compare two versions",
    body: "Pick the version you trust and the one you want to ship. AgentGuard runs every scenario on both and grades each answer the same way, so the results line up one to one.",
    href: "/datasets",
    cta: "Run a comparison",
    visual: (
      <div className="space-y-3 text-[13px] text-slate-300">
        {[["prod-v1", 86], ["candidate-v2", 90]].map(([label, value]) => (
          <div key={label as string}>
            <div className="flex justify-between"><span className="font-mono">{label}</span><span>{value}% passed</span></div>
            <div className="mt-1 h-2 rounded-full bg-white/10"><div className="h-full rounded-full bg-accent-400" style={{ width: `${value}%` }} /></div>
          </div>
        ))}
        <p className="text-xs text-slate-400">The average went up. That alone doesn’t mean it’s safe.</p>
      </div>
    )
  },
  {
    title: "See exactly what got worse",
    body: "Scenarios that passed before and fail now are listed first, with the expected answer, the new answer, and the reason side by side. One click opens the full run and the step where it went wrong.",
    href: "/releases",
    cta: "Open releases",
    visual: (
      <div className="rounded-lg bg-white p-3 text-[13px] text-ink-900">
        <div className="flex items-center justify-between">
          <b>Can I return an opened laptop after 45 days?</b>
        </div>
        <div className="mt-2 flex items-center gap-1.5 text-xs">
          <span className="pill bg-emerald-50 text-emerald-800">Pass</span>→<span className="pill bg-red-50 text-red-700">Fail</span>
        </div>
        <p className="mt-2 text-xs text-slate-600">The candidate no longer retrieved the opened-laptop policy, so it promised a refund.</p>
      </div>
    )
  },
  {
    title: "Decide with evidence",
    body: "A release policy turns the paired results into a clear call: safe to ship, needs a closer look, or don’t ship, with the reasons listed. No mental arithmetic required.",
    href: "/",
    cta: "Go to the overview",
    visual: (
      <div>
        <div className="text-lg font-extrabold text-red-300">Don’t ship: 1 scenario got worse</div>
        <div className="mt-3 flex h-3 gap-[3px] overflow-hidden rounded-full bg-white/10">
          <div className="h-full bg-red-500" style={{ flexGrow: 1 }} />
          <div className="h-full bg-slate-500" style={{ flexGrow: 26 }} />
          <div className="h-full bg-emerald-500" style={{ flexGrow: 3 }} />
        </div>
      </div>
    )
  }
];

export function TutorialPlayer() {
  const [index, setIndex] = useState(0);
  const step = steps[index];

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return;
      if (event.key === "ArrowRight") setIndex((value) => Math.min(value + 1, steps.length - 1));
      if (event.key === "ArrowLeft") setIndex((value) => Math.max(value - 1, 0));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <section className="card overflow-hidden" aria-roledescription="carousel" aria-label="Guided tour">
      <ol className="flex gap-1 border-b border-line px-4 pt-4 sm:px-6">
        {steps.map((item, itemIndex) => (
          <li key={item.title} className="flex-1">
            <button
              type="button"
              onClick={() => setIndex(itemIndex)}
              aria-current={itemIndex === index ? "step" : undefined}
              className="group w-full pb-3 text-left"
            >
              <span className={`block h-1 rounded-full transition-colors ${itemIndex <= index ? "bg-accent-600" : "bg-slate-200 group-hover:bg-slate-300"}`} />
              <span className={`mt-2 hidden text-xs font-semibold md:block ${itemIndex === index ? "text-ink-950" : "text-slate-500"}`}>
                {itemIndex + 1}. {item.title}
              </span>
            </button>
          </li>
        ))}
      </ol>

      <div className="grid gap-6 p-6 sm:p-8 lg:grid-cols-[1fr_1fr] lg:items-center" aria-live="polite">
        <div>
          <div className="font-mono text-xs font-semibold text-accent-700">Step {index + 1} of {steps.length}</div>
          <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-ink-950">{step.title}</h2>
          <p className="mt-3 text-[15px] leading-7 text-slate-600">{step.body}</p>
          <Link href={step.href} className="link mt-4 inline-block text-sm">{step.cta}</Link>
        </div>
        <div className="console-surface min-h-44 rounded-2xl p-5">{step.visual}</div>
      </div>

      <div className="flex items-center justify-between border-t border-line px-6 py-4 sm:px-8">
        <button type="button" className="btn-ghost" onClick={() => setIndex(Math.max(index - 1, 0))} disabled={index === 0}>
          Back
        </button>
        <span className="hidden text-xs text-slate-400 sm:block">Arrow keys work too</span>
        <button
          type="button"
          className="btn-dark"
          onClick={() => setIndex(Math.min(index + 1, steps.length - 1))}
          disabled={index === steps.length - 1}
        >
          Next
        </button>
      </div>
    </section>
  );
}
