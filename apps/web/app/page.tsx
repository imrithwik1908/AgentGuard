import type { Metadata } from "next";
import Link from "next/link";

import { ApplicationArchitecture } from "@/components/application-architecture";
import { ApiUnavailable } from "@/components/api-unavailable";
import { EvaluationStatusBadge } from "@/components/evaluation-status-badge";
import { Notice, ReleaseGate, SectionHeader } from "@/components/ui";
import {
  comparePairedVersions,
  getReleaseDecision,
  listApiKeys,
  listDatasets,
  listEvaluations,
  listProjects,
  listTraces,
  listVersions
} from "@/lib/api";
import {
  architectureLayerForDifference,
  firstSupportedDifference,
  observedApplicationArchitecture
} from "@/lib/evaluation-explanations";
import { plural } from "@/lib/format";
import { findDefaultComparisonPair, summarizeConfigChanges, type RegressionBuckets } from "@/lib/product-intelligence";
import { bucketsFromPairedComparison, verdictFromDecision } from "@/lib/release";
import type { PairedVersionComparison, ReleaseDecision, Trace } from "@/lib/types";

import { seedDemoAction } from "./actions";

export const metadata: Metadata = { title: "Overview" };

export default async function HomePage({
  searchParams
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  const demoError = typeof query.demo_error === "string" ? query.demo_error : "";
  const welcome = query.welcome === "demo" ? "demo" : query.welcome === "new" ? "new" : null;

  let projects;
  let versions;
  let apiKeyCount = 0;
  let suiteCount = 0;
  let comparison: PairedVersionComparison | null = null;
  let decision: ReleaseDecision | null = null;
  let buckets: RegressionBuckets = { regressed: [], improved: [], unchanged: [], notComparable: [] };
  let candidateTraces: Trace[] = [];
  let firstDifferenceLayer = null;
  try {
    projects = await listProjects();
    const [versionLists, apiKeys, datasets] = await Promise.all([
      Promise.all(projects.map((project) => listVersions(project.id))),
      listApiKeys(),
      listDatasets({ limit: 1 })
    ]);
    versions = versionLists.flat();
    apiKeyCount = apiKeys.length;
    suiteCount = datasets.total ?? datasets.items.length;
    const pair = findDefaultComparisonPair(projects, versions);
    if (pair) {
      const [paired, policy, traces, evaluations] = await Promise.all([
        comparePairedVersions(pair.baseline.id, pair.candidate.id),
        getReleaseDecision(pair.baseline.id, pair.candidate.id),
        listTraces({ projectId: pair.project.id, limit: 200 }),
        listEvaluations({ projectId: pair.project.id, limit: 200 })
      ]);
      comparison = paired;
      decision = policy;
      buckets = bucketsFromPairedComparison(paired, evaluations.items, traces.items);
      candidateTraces = traces.items.filter((trace) => trace.application_version_id === pair.candidate.id);
      const latest = candidateTraces[0];
      firstDifferenceLayer = latest
        ? architectureLayerForDifference(
            firstSupportedDifference(evaluations.items.filter((item) => item.trace_id === latest.id && !item.passed))
          )
        : null;
    }
  } catch (error) {
    return <ApiUnavailable detail={error instanceof Error ? error.message : String(error)} />;
  }

  const pair = findDefaultComparisonPair(projects, versions);
  const hasEvidence = Boolean(comparison && comparison.candidate.evaluation_count > 0);

  if (!pair || !hasEvidence) {
    return (
      <GettingStarted
        welcome={welcome === "new"}
        demoError={demoError}
        steps={{
          project: projects.length > 0,
          versions: Boolean(pair),
          apiKey: apiKeyCount > 0,
          suite: suiteCount > 0,
          evaluated: hasEvidence
        }}
      />
    );
  }

  const verdict = verdictFromDecision(decision, buckets);
  const releaseHref = `/releases?baseline_version_id=${pair.baseline.id}&candidate_version_id=${pair.candidate.id}`;
  const changes = summarizeConfigChanges(pair.baseline, pair.candidate).filter((change) => change.evidence === "observed");

  return (
    <div className="space-y-10">
      {demoError ? <Notice title="The example workspace could not be loaded">{decodeURIComponent(demoError)}</Notice> : null}
      {welcome === "demo" ? (
        <Notice tone="info" title="Welcome to your demo workspace">
          Everything here is example data in a workspace only you can see. Start with the verdict below, then open the scenario that got worse. To keep your own work, <Link href="/auth?mode=register" className="link">create an account</Link> after logging out.
        </Notice>
      ) : null}

      <ReleaseGate
        tone={verdict.tone}
        title={verdict.title}
        summary={verdict.summary}
        route={{ project: pair.project.name, baseline: pair.baseline.version, candidate: pair.candidate.version }}
        counts={{
          worse: buckets.regressed.length,
          better: buckets.improved.length,
          same: buckets.unchanged.length,
          missing: buckets.notComparable.length
        }}
        actions={
          <>
            <Link href={releaseHref} className="btn-dark">
              {buckets.regressed.length ? "Review what got worse" : "Open the full comparison"}
            </Link>
            <Link href="/datasets" className="btn-secondary">
              Re-run a test suite
            </Link>
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr]">
        <section className="card p-6">
          <SectionHeader
            title="Start here"
            description={
              buckets.regressed.length
                ? "Scenarios that passed with the baseline and fail with the candidate."
                : "Nothing got worse. These are the scenarios that changed."
            }
          />
          <ScenarioList
            items={[...buckets.regressed, ...buckets.improved].slice(0, 4)}
            baseline={pair.baseline.version}
            candidate={pair.candidate.version}
            releaseHref={releaseHref}
          />
        </section>

        <section className="card p-6">
          <SectionHeader title="What changed in the app" description="Settings that differ between the two versions." />
          {changes.length ? (
            <ul className="divide-y divide-line">
              {changes.slice(0, 5).map((change) => (
                <li key={`${change.label}:${change.field ?? ""}`} className="py-3 first:pt-0">
                  <div className="text-sm font-semibold text-ink-950">
                    {change.label}
                    {change.field ? <span className="font-normal text-slate-500"> · {change.field.replaceAll("_", " ")}</span> : null}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-2 font-mono text-[13px]">
                    <span className="rounded bg-red-50 px-1.5 py-0.5 text-red-800 line-through decoration-red-300">{truncate(change.before)}</span>
                    <span className="text-slate-400" aria-hidden="true">→</span>
                    <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-emerald-800">{truncate(change.after)}</span>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm leading-6 text-slate-600">
              No configuration differences were recorded. Add model, prompt, or retrieval settings when you register a version to see them here.
            </p>
          )}
          <p className="mt-4 text-xs leading-5 text-slate-500">
            A setting that changed alongside a regression is a lead to check, not proof of the cause.
          </p>
        </section>
      </div>

      {candidateTraces.length ? (
        <section>
          <SectionHeader
            title={`How ${pair.candidate.version} runs`}
            description={`Assembled from ${plural(Math.min(candidateTraces.length, 25), "recorded run")}. A highlighted stage is where the first failing check points.`}
          />
          <div className="card p-5 sm:p-6">
            <ApplicationArchitecture
              architecture={observedApplicationArchitecture(candidateTraces.slice(0, 25))}
              highlightedLayer={firstDifferenceLayer}
              title=""
            />
          </div>
        </section>
      ) : null}
    </div>
  );
}

function truncate(value: string, length = 48) {
  return value.length > length ? `${value.slice(0, length - 1)}…` : value;
}

function ScenarioList({
  items,
  baseline,
  candidate,
  releaseHref
}: {
  items: RegressionBuckets["regressed"];
  baseline: string;
  candidate: string;
  releaseHref: string;
}) {
  if (!items.length) {
    return <p className="text-sm leading-6 text-slate-600">Every paired scenario produced the same result in both versions.</p>;
  }
  return (
    <ul className="space-y-2">
      {items.map((item) => (
        <li key={item.key}>
          <Link
            href={item.candidateTrace ? `/traces/${item.candidateTrace.id}?role=candidate&${releaseHref.split("?")[1]}` : releaseHref}
            className="group flex items-center justify-between gap-4 rounded-xl border border-line px-4 py-3 transition hover:border-accent-300 hover:bg-accent-50/40"
          >
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold text-ink-950">{item.title}</div>
              <div className="mt-0.5 text-xs text-slate-500">{item.summary}</div>
            </div>
            <div className="flex shrink-0 items-center gap-1.5 text-xs text-slate-500">
              <span className="sr-only">{baseline}:</span>
              <EvaluationStatusBadge status={item.baselinePassed ? "PASS" : "FAIL"} />
              <span aria-hidden="true">→</span>
              <span className="sr-only">{candidate}:</span>
              <EvaluationStatusBadge status={item.candidatePassed ? "PASS" : "FAIL"} />
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function GettingStarted({
  welcome,
  demoError,
  steps
}: {
  welcome: boolean;
  demoError: string;
  steps: { project: boolean; versions: boolean; apiKey: boolean; suite: boolean; evaluated: boolean };
}) {
  const checklist = [
    {
      done: steps.project && steps.versions,
      title: "Register your app and two versions",
      body: "A project is your AI app. Versions are the builds you compare, for example the current prompt and a new one.",
      href: "/projects",
      cta: "Add a project"
    },
    {
      done: steps.apiKey,
      title: "Create an API key",
      body: "The Python SDK uses it to send each run of your app to this workspace.",
      href: "/settings",
      cta: "Create a key"
    },
    {
      done: steps.suite,
      title: "Add a test suite",
      body: "The questions your app must keep answering well, with what a good answer includes.",
      href: "/datasets",
      cta: "Open test suites"
    },
    {
      done: steps.evaluated,
      title: "Compare the two versions",
      body: "AgentGuard runs every scenario on both versions and tells you whether the new one is safe to ship.",
      href: "/datasets",
      cta: "Run a comparison"
    }
  ];
  const nextIndex = checklist.findIndex((item) => !item.done);

  return (
    <div className="space-y-8">
      {demoError ? <Notice title="The example workspace could not be loaded">{decodeURIComponent(demoError)}</Notice> : null}
      {welcome ? <Notice tone="success" title="Your workspace is ready">Pick how you want to start: explore example data, or connect your own app step by step.</Notice> : null}
      <header>
        <h1 className="text-[2rem] font-extrabold leading-tight tracking-tight text-ink-950 sm:text-[2.5rem]">
          Know if your AI app got worse before you ship it
        </h1>
        <p className="mt-3 max-w-2xl text-[15px] leading-7 text-slate-600">
          AgentGuard runs the same scenarios on your current version and your new one, then shows exactly which answers got
          worse, where in the app it happened, and whether the change is safe to release.
        </p>
      </header>

      <div className="grid items-start gap-5 lg:grid-cols-[0.9fr_1.1fr]">
        <section className="relative overflow-hidden rounded-2xl bg-ink-950 p-7 text-white shadow-lift">
          <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full bg-accent-600/40 blur-3xl" />
          <div className="relative">
            <span className="pill bg-white/10 text-accent-100 ring-1 ring-white/15">Fastest way to see it work</span>
            <h2 className="mt-4 text-2xl font-extrabold tracking-tight">Explore with example data</h2>
            <p className="mt-2 text-sm leading-6 text-slate-300">
              Loads a small demo app with two versions, a three-question test suite, and one real regression, so every page
              has something to show. It only touches your workspace and you can keep using it alongside your own projects.
            </p>
            <form action={seedDemoAction} className="mt-6">
              <button className="btn bg-white text-ink-950 hover:bg-accent-50">Load example workspace</button>
            </form>
            <p className="mt-3 text-xs text-slate-400">Takes a few seconds.</p>
          </div>
        </section>

        <section className="card p-7">
          <h2 className="text-lg font-extrabold tracking-tight text-ink-950">Or connect your own app</h2>
          <ol className="mt-5 space-y-1">
            {checklist.map((item, index) => {
              const current = index === nextIndex;
              return (
                <li key={item.title} className={`flex gap-4 rounded-xl p-3 ${current ? "bg-accent-50/70 ring-1 ring-accent-100" : ""}`}>
                  <span
                    className={`mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-bold ${
                      item.done ? "bg-emerald-500 text-white" : current ? "bg-accent-600 text-white" : "bg-slate-100 text-slate-500"
                    }`}
                    aria-hidden="true"
                  >
                    {item.done ? "✓" : index + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className={`text-sm font-bold ${item.done ? "text-slate-500 line-through decoration-slate-300" : "text-ink-950"}`}>
                      {item.title}
                      {item.done ? <span className="sr-only"> (done)</span> : null}
                    </div>
                    {!item.done ? <p className="mt-1 text-sm leading-6 text-slate-600">{item.body}</p> : null}
                    {current ? (
                      <Link href={item.href} className="btn-primary btn-sm mt-3">
                        {item.cta}
                      </Link>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ol>
          <p className="mt-4 text-sm text-slate-500">
            New to the SDK? The <Link href="/docs" className="link">quickstart</Link> wraps one function in about ten lines.
          </p>
        </section>
      </div>
    </div>
  );
}
