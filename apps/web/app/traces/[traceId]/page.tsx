import Link from "next/link";

import { ApiUnavailable } from "@/components/api-unavailable";
import { ApplicationFlow } from "@/components/application-flow";
import { EvaluationStatusBadge } from "@/components/evaluation-status-badge";
import { TraceExplorer } from "@/components/trace-explorer";
import { LocalTime } from "@/components/local-time";
import { PageHeader, VersionChip } from "@/components/ui";
import { formatDuration, formatScore, humanizeSlug, plural } from "@/lib/format";
import { traceQuestion } from "@/lib/release";
import { ApiRequestError, getProject, getTrace, listEvaluations, listVersions } from "@/lib/api";
import {
  explainEvaluation,
  evaluationDecision,
  evaluationExpectation,
  evaluationObservation,
  evaluationReliability,
  firstSupportedDifference,
  observedApplicationFlow,
  retrievalIds,
  toolNames,
  traceAnswer
} from "@/lib/evaluation-explanations";
import { evaluatorInfo } from "@/lib/product-intelligence";

import { createStatusEvaluationAction } from "../actions";

function checkMeaning(evaluationName: string, passed: boolean): string {
  const info = evaluatorInfo(evaluationName);
  if (info.category === "Answer Quality") {
    return passed
      ? "The answer matched the expected behavior for this case."
      : "The answer did not meet the expected behavior for this case.";
  }
  if (info.category === "Retrieval") {
    return passed
      ? "The retrieval evidence looks acceptable for this run."
      : "The retrieval evidence suggests the app may have fetched weak or wrong context.";
  }
  if (info.category === "Agent Behavior") {
    return passed
      ? "The agent behavior matched the expected action pattern."
      : "The agent may have selected the wrong action, tool, or workflow path.";
  }
  return passed
    ? "The run produced usable operational evidence."
    : "The run has an operational issue that can affect reliability or debugging.";
}

export default async function TraceDetailPage({
  params,
  searchParams
}: {
  params: Promise<{ traceId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { traceId } = await params;
  const query = await searchParams;
  const evaluationError = typeof query.evaluation_error === "string" ? query.evaluation_error : "";
  const comparisonRole = query.role === "baseline" || query.role === "candidate" ? query.role : null;
  const baselineVersionId = typeof query.baseline_version_id === "string" ? query.baseline_version_id : "";
  const candidateVersionId = typeof query.candidate_version_id === "string" ? query.candidate_version_id : "";
  let trace;
  let project;
  let versions;
  let evaluations;
  try {
    trace = await getTrace(traceId);
    project = await getProject(trace.project_id);
    [versions, evaluations] = await Promise.all([
      listVersions(project.id),
      listEvaluations({ traceId: trace.id })
    ]);
  } catch (error) {
    if (error instanceof ApiRequestError && error.status === 404) {
      return (
        <section className="card mx-auto max-w-xl p-7">
          <h1 className="text-xl font-extrabold tracking-tight text-ink-950">This run isn’t in your workspace</h1>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            It may have been removed, or the link belongs to another workspace. AgentGuard never shows data from other workspaces.
          </p>
          <Link href="/traces" className="btn-dark mt-5">
            Back to runs
          </Link>
        </section>
      );
    }
    return (
      <ApiUnavailable
        title="Run investigation cannot reach the AgentGuard API"
        detail={error instanceof Error ? error.message : String(error)}
      />
    );
  }
  const version = versions.find((candidate) => candidate.id === trace.application_version_id) ?? null;
  const createHealthEvaluationForTrace = createStatusEvaluationAction.bind(null, trace.id);
  const failedChecks = evaluations.items.filter((evaluation) => !evaluation.passed);
  const likelyFailureArea = failedChecks[0]
    ? evaluatorInfo(failedChecks[0].evaluator_name).category
    : trace.status === "ERROR"
      ? "Operational"
      : null;
  const answer = traceAnswer(trace);
  const sources = retrievalIds(trace);
  const tools = toolNames(trace);
  const releaseHref = baselineVersionId && candidateVersionId
    ? `/releases?baseline_version_id=${baselineVersionId}&candidate_version_id=${candidateVersionId}`
    : "/releases";

  const sortedChecks = [...evaluations.items].sort((a, b) => Number(a.passed) - Number(b.passed));
  const title = traceQuestion(trace) ?? humanizeSlug(trace.name);
  const checksSummary = evaluations.items.length
    ? failedChecks.length
      ? `${failedChecks.length} of ${plural(evaluations.items.length, "check")} failed`
      : `All ${plural(evaluations.items.length, "check")} passed`
    : "Not checked yet";

  return (
    <div className="space-y-8">
      <PageHeader
        back={comparisonRole ? { href: releaseHref, label: "Back to the release comparison" } : { href: "/traces", label: "Runs" }}
        title={title}
        description={
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
            {comparisonRole ? (
              <span className={`pill ${comparisonRole === "candidate" ? "bg-accent-50 text-accent-800 ring-1 ring-accent-200" : "bg-slate-100 text-slate-700 ring-1 ring-slate-200"}`}>
                {comparisonRole === "candidate" ? "Candidate run" : "Baseline run"}
              </span>
            ) : null}
            <span>{project.name}</span>
            <VersionChip tone="accent">{version?.version ?? "unknown version"}</VersionChip>
            <span className="text-slate-400">·</span>
            <LocalTime value={trace.started_at} />
            <span className="text-slate-400">·</span>
            <span>{formatDuration(trace.duration_ms)}</span>
          </span>
        }
      />

      <section className="card grid divide-y divide-line sm:grid-cols-3 sm:divide-x sm:divide-y-0">
        <SummaryCell
          label="Execution"
          value={trace.status === "OK" ? "Completed" : trace.status === "ERROR" ? "Errored" : "Unknown"}
          tone={trace.status === "ERROR" ? "bad" : trace.status === "OK" ? "good" : "neutral"}
          detail="Did the app run without crashing?"
        />
        <SummaryCell
          label="Checks"
          value={checksSummary}
          tone={failedChecks.length ? "bad" : evaluations.items.length ? "good" : "neutral"}
          detail="Did the answer and actions meet the scenario?"
        />
        <SummaryCell
          label="Where to look"
          value={likelyFailureArea ?? "Nothing failed"}
          tone={likelyFailureArea ? "warn" : "neutral"}
          detail={likelyFailureArea ? "Area of the first failing check" : "No failing checks on this run"}
        />
      </section>

      <div className="grid gap-6 lg:grid-cols-[1.3fr_0.7fr]">
        <section className="card p-6">
          <h2 className="section-title">Answer</h2>
          <p className="mt-3 whitespace-pre-wrap text-[15px] leading-7 text-slate-800">
            {answer ?? <span className="text-slate-500">No answer was recorded for this run.</span>}
          </p>
        </section>
        <section className="card p-6">
          <h2 className="section-title">Evidence used</h2>
          <dl className="mt-3 space-y-4 text-sm">
            <div>
              <dt className="font-semibold text-slate-500">Sources retrieved</dt>
              <dd className="mt-1.5 flex flex-wrap gap-1.5">
                {sources.length ? sources.map((source) => <span key={source} className="pill bg-slate-100 font-mono text-[12px] font-medium text-slate-700">{source}</span>) : <span className="text-slate-500">None recorded</span>}
              </dd>
            </div>
            <div>
              <dt className="font-semibold text-slate-500">Tools called</dt>
              <dd className="mt-1.5 flex flex-wrap gap-1.5">
                {tools.length ? tools.map((tool) => <span key={tool} className="pill bg-slate-100 font-mono text-[12px] font-medium text-slate-700">{tool}</span>) : <span className="text-slate-500">None recorded</span>}
              </dd>
            </div>
          </dl>
        </section>
      </div>

      <section className="card p-6">
        <ApplicationFlow
          stages={observedApplicationFlow(trace)}
          highlightedStage={firstSupportedDifference(failedChecks)}
          title="How this run moved through your app"
        />
      </section>

      <section>
        <div className="mb-4">
          <h2 className="section-title">Checks</h2>
          <p className="section-lede">How this run was graded against its scenario. Failures are listed first.</p>
        </div>
        {evaluationError ? (
          <div role="alert" className="mb-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">{decodeURIComponent(evaluationError)}</div>
        ) : null}
        {sortedChecks.length > 0 ? (
          <ul className="card divide-y divide-line overflow-hidden">
            {sortedChecks.map((evaluation) => {
              const reasoning = explainEvaluation(evaluation);
              const info = evaluatorInfo(evaluation.evaluator_name);
              const technical = (
                <details className="mt-3 text-xs text-slate-500">
                  <summary className="font-semibold">Scoring rule and provenance</summary>
                  <div className="mt-2 space-y-1.5 leading-5">
                    <div>{reasoning.calculation}</div>
                    <div>{evaluationReliability(evaluation)}</div>
                    <div className="font-mono text-[11px]">
                      score {formatScore(evaluation.score)} · threshold {formatScore(evaluation.threshold)} · {evaluation.evaluator_name}@{evaluation.evaluator_version} · {evaluation.method}
                      {evaluation.judge_model ? ` · judge ${evaluation.judge_model}` : ""}
                    </div>
                  </div>
                </details>
              );
              return (
                <li key={evaluation.id} className={`px-6 py-5 ${evaluation.passed ? "" : "bg-red-50/40"}`}>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-500">{info.category}</div>
                      <div className="mt-0.5 font-bold text-ink-950">{info.name}</div>
                      <p className="mt-1 text-sm leading-6 text-slate-700">{reasoning.summary || checkMeaning(evaluation.evaluator_name, evaluation.passed)}</p>
                    </div>
                    <EvaluationStatusBadge status={evaluation.status} />
                  </div>
                  {!evaluation.passed ? (
                    <dl className="mt-3 grid gap-x-4 gap-y-1 rounded-lg bg-white px-4 py-3 text-sm leading-6 text-slate-700 ring-1 ring-red-100 sm:grid-cols-[7rem_1fr]">
                      <dt className="font-semibold text-slate-500">Expected</dt><dd>{evaluationExpectation(evaluation)}</dd>
                      <dt className="font-semibold text-slate-500">Observed</dt><dd>{evaluationObservation(evaluation)}</dd>
                      <dt className="font-semibold text-slate-500">Why it failed</dt><dd>{evaluationDecision(evaluation)}</dd>
                    </dl>
                  ) : (
                    <details className="mt-2 text-sm text-slate-600">
                      <summary className="text-xs font-semibold text-slate-500">Why it passed</summary>
                      <dl className="mt-2 grid gap-x-4 gap-y-1 leading-6 sm:grid-cols-[7rem_1fr]">
                        <dt className="font-semibold text-slate-500">Expected</dt><dd>{evaluationExpectation(evaluation)}</dd>
                        <dt className="font-semibold text-slate-500">Observed</dt><dd>{evaluationObservation(evaluation)}</dd>
                      </dl>
                    </details>
                  )}
                  {technical}
                </li>
              );
            })}
          </ul>
        ) : (
          <div className="card px-6 py-5 text-sm text-slate-600">
            This run hasn’t been checked yet. Runs started from a test suite are checked automatically.
          </div>
        )}
      </section>

      <details className="card px-6 py-4">
        <summary className="font-bold text-ink-950">Every recorded step</summary>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
          The full timeline of this run: each retrieval, model call, and tool call with its inputs, outputs, and timing. Step colors show whether the step itself errored.
        </p>
        <div className="mt-5">
          <TraceExplorer trace={trace} project={project} version={version} />
        </div>
      </details>

      <details className="card px-6 py-4 text-sm">
        <summary className="font-bold text-ink-950">Run execution checks on this run</summary>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
          <p className="max-w-xl text-sm leading-6 text-slate-600">
            Adds checks for completion, step errors, latency, and whether enough evidence was recorded to debug. They don’t judge whether the answer was right.
          </p>
          <form action={createHealthEvaluationForTrace}>
            <button className="btn-secondary">Run execution checks</button>
          </form>
        </div>
      </details>
    </div>
  );
}

function SummaryCell({
  label,
  value,
  detail,
  tone
}: {
  label: string;
  value: string;
  detail: string;
  tone: "good" | "bad" | "warn" | "neutral";
}) {
  const dot = { good: "bg-emerald-500", bad: "bg-red-500", warn: "bg-amber-500", neutral: "bg-slate-300" }[tone];
  return (
    <div className="p-5">
      <div className="text-[13px] font-semibold text-slate-500">{label}</div>
      <div className="mt-1 flex items-center gap-2 text-base font-extrabold tracking-tight text-ink-950">
        <span aria-hidden="true" className={`h-2.5 w-2.5 rounded-full ${dot}`} />
        {value}
      </div>
      <div className="mt-1 text-xs text-slate-500">{detail}</div>
    </div>
  );
}
