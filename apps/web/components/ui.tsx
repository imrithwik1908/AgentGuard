import Link from "next/link";
import type { ReactNode } from "react";

import { plural } from "@/lib/format";

export function PageHeader({
  title,
  description,
  actions,
  back
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  back?: { href: string; label: string };
}) {
  return (
    <header className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {back ? (
          <Link href={back.href} className="mb-3 inline-flex items-center gap-1.5 text-sm font-semibold text-slate-500 hover:text-ink-950">
            <span aria-hidden="true">‹</span> {back.label}
          </Link>
        ) : null}
        <h1 className="text-[1.75rem] font-extrabold leading-tight tracking-tight text-ink-950 sm:text-[2rem]">{title}</h1>
        {description ? <p className="mt-2 max-w-2xl text-[15px] leading-6 text-slate-600">{description}</p> : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap gap-2">{actions}</div> : null}
    </header>
  );
}

export function SectionHeader({
  title,
  description,
  action
}: {
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 className="section-title">{title}</h2>
        {description ? <p className="section-lede">{description}</p> : null}
      </div>
      {action}
    </div>
  );
}

export function Notice({
  tone = "error",
  title,
  children
}: {
  tone?: "error" | "info" | "success";
  title?: string;
  children: ReactNode;
}) {
  const styles = {
    error: "border-red-200 bg-red-50 text-red-900",
    info: "border-accent-200 bg-accent-50 text-accent-900",
    success: "border-emerald-200 bg-emerald-50 text-emerald-900"
  }[tone];
  return (
    <div role={tone === "error" ? "alert" : "status"} className={`rounded-xl border px-4 py-3 text-sm leading-6 ${styles}`}>
      {title ? <div className="font-semibold">{title}</div> : null}
      <div>{children}</div>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  actions,
  children
}: {
  title: string;
  description: ReactNode;
  actions?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-300 bg-white/70 px-6 py-12 text-center">
      <div aria-hidden="true" className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-accent-50 to-accent-100 text-accent-600 ring-1 ring-accent-200">
        <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 3.5l7 2.6v5.4c0 4.3-2.9 7.4-7 8.6-4.1-1.2-7-4.3-7-8.6V6.1z" />
          <path d="M9 12l2 2 4-4.5" />
        </svg>
      </div>
      <h2 className="text-base font-bold text-ink-950">{title}</h2>
      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-600">{description}</p>
      {actions ? <div className="mt-5 flex flex-wrap justify-center gap-2">{actions}</div> : null}
      {children}
    </div>
  );
}

export function Stat({ label, value, detail }: { label: string; value: ReactNode; detail?: ReactNode }) {
  return (
    <div className="min-w-0">
      <div className="text-[13px] font-semibold text-slate-500">{label}</div>
      <div className="mt-1 text-2xl font-extrabold tracking-tight text-ink-950">{value}</div>
      {detail ? <div className="mt-0.5 text-xs leading-5 text-slate-500">{detail}</div> : null}
    </div>
  );
}

export type GateTone = "ship" | "block" | "review" | "none";

const toneStyles: Record<GateTone, { title: string; chip: string; dot: string; edge: string }> = {
  ship: { title: "text-emerald-800", chip: "bg-emerald-50 text-emerald-800 ring-emerald-200", dot: "bg-emerald-500", edge: "from-emerald-400/70" },
  block: { title: "text-red-700", chip: "bg-red-50 text-red-800 ring-red-200", dot: "bg-red-500", edge: "from-red-400/70" },
  review: { title: "text-amber-800", chip: "bg-amber-50 text-amber-900 ring-amber-200", dot: "bg-amber-500", edge: "from-amber-400/70" },
  none: { title: "text-ink-950", chip: "bg-slate-100 text-slate-700 ring-slate-200", dot: "bg-slate-400", edge: "from-slate-300/70" }
};

const toneWord: Record<GateTone, string> = {
  ship: "Ready to ship",
  block: "Blocked",
  review: "Needs review",
  none: "Not decided yet"
};

/**
 * The release gate: one verdict, and a single bar that shows how every paired
 * scenario moved between the baseline and the candidate.
 */
export function ReleaseGate({
  tone,
  title,
  summary,
  reasons = [],
  counts,
  route,
  actions,
  aside,
  headingLevel = "h1"
}: {
  tone: GateTone;
  title: string;
  summary?: ReactNode;
  reasons?: string[];
  counts: { worse: number; same: number; better: number; missing: number };
  route?: { project: string; baseline: string; candidate: string };
  actions?: ReactNode;
  aside?: ReactNode;
  headingLevel?: "h1" | "h2";
}) {
  const style = toneStyles[tone];
  const total = counts.worse + counts.same + counts.better + counts.missing;
  const segments = [
    { key: "worse", value: counts.worse, className: "bg-red-500", label: `${counts.worse} got worse` },
    { key: "missing", value: counts.missing, className: "bg-[repeating-linear-gradient(135deg,#f59e0b_0_6px,#fbbf24_6px_12px)]", label: `${counts.missing} missing evidence` },
    { key: "same", value: counts.same, className: "bg-slate-300", label: `${counts.same} unchanged` },
    { key: "better", value: counts.better, className: "bg-emerald-500", label: `${counts.better} got better` }
  ];
  const Heading = headingLevel;

  return (
    <section className="relative overflow-hidden rounded-2xl border border-line bg-white shadow-lift">
      <div className={`pointer-events-none absolute inset-x-0 top-0 h-28 bg-gradient-to-b ${style.edge} to-transparent opacity-[0.16]`} />
      <div className="relative p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className={`pill ring-1 ${style.chip}`}>
            <span className={`h-2 w-2 rounded-full ${style.dot}`} />
            {toneWord[tone]}
          </span>
          {route ? (
            <span className="text-sm text-slate-500">
              {route.project} <span className="mx-1 text-slate-300">/</span>
              <span className="font-semibold text-slate-700">{route.baseline}</span>
              <span className="mx-2 text-slate-400" aria-label="compared with">→</span>
              <span className="font-semibold text-ink-950">{route.candidate}</span>
            </span>
          ) : null}
        </div>

        <div className="mt-5 grid gap-6 lg:grid-cols-[1fr_auto] lg:items-end">
          <div className="min-w-0">
            <Heading className={`text-3xl font-extrabold leading-[1.1] tracking-tight sm:text-[2.5rem] ${style.title}`}>{title}</Heading>
            {summary ? <p className="mt-3 max-w-2xl text-[15px] leading-6 text-slate-600">{summary}</p> : null}
            {reasons.length ? (
              <ul className="mt-3 space-y-1 text-sm text-slate-700">
                {reasons.map((reason) => (
                  <li key={reason} className="flex gap-2">
                    <span aria-hidden="true" className={`mt-2 h-1.5 w-1.5 shrink-0 rounded-full ${style.dot}`} />
                    {reason}
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
          {aside}
        </div>

        <div className="mt-7">
          <div className="flex items-baseline justify-between text-[13px] font-semibold text-slate-500">
            <span>How each scenario moved</span>
            <span>{total ? plural(total, "paired scenario") : "No paired results yet"}</span>
          </div>
          <div
            className="mt-2 flex h-3.5 gap-[3px] overflow-hidden rounded-full bg-slate-100"
            role="img"
            aria-label={total ? segments.filter((s) => s.value).map((s) => s.label).join(", ") : "No paired results yet"}
          >
            {total
              ? segments
                  .filter((segment) => segment.value > 0)
                  .map((segment, index) => (
                    <div
                      key={segment.key}
                      className={`gate-segment h-full ${segment.className}`}
                      style={{ flexGrow: segment.value, animationDelay: `${index * 120}ms` }}
                    />
                  ))
              : null}
          </div>
          <dl className="mt-4 grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4">
            <GateCount label="Got worse" value={counts.worse} dot="bg-red-500" emphasize={counts.worse > 0} />
            <GateCount label="Got better" value={counts.better} dot="bg-emerald-500" />
            <GateCount label="Unchanged" value={counts.same} dot="bg-slate-300" />
            <GateCount label="Missing evidence" value={counts.missing} dot="bg-amber-400" emphasize={counts.missing > 0} />
          </dl>
        </div>

        {actions ? <div className="mt-7 flex flex-wrap gap-2">{actions}</div> : null}
      </div>
    </section>
  );
}

function GateCount({ label, value, dot, emphasize = false }: { label: string; value: number; dot: string; emphasize?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${dot}`} aria-hidden="true" />
      <div>
        <dt className="text-xs font-semibold text-slate-500">{label}</dt>
        <dd className={`text-xl font-extrabold tracking-tight ${emphasize ? "text-ink-950" : "text-slate-700"}`}>{value}</dd>
      </div>
    </div>
  );
}

export function VersionChip({ children, tone = "neutral" }: { children: ReactNode; tone?: "neutral" | "accent" }) {
  return (
    <span
      className={`inline-flex items-center rounded-md px-1.5 py-0.5 font-mono text-[12px] font-medium ${
        tone === "accent" ? "bg-accent-50 text-accent-800 ring-1 ring-accent-200" : "bg-slate-100 text-slate-700 ring-1 ring-slate-200"
      }`}
    >
      {children}
    </span>
  );
}
