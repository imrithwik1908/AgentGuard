import type { Metadata } from "next";
import Link from "next/link";

import { ApiUnavailable } from "@/components/api-unavailable";
import { EvaluationJobProgress } from "@/components/evaluation-job-progress";
import { EvaluationStatusBadge } from "@/components/evaluation-status-badge";
import { LocalTime } from "@/components/local-time";
import { EmptyState, PageHeader, VersionChip } from "@/components/ui";
import { getEvaluationJob, listEvaluations, listProjects, listTraces, listVersions } from "@/lib/api";
import { formatScore, humanizeSlug, plural } from "@/lib/format";
import { evaluatorInfo, implementedEvaluatorCatalog, isJudgeEvaluator } from "@/lib/product-intelligence";
import { traceQuestion } from "@/lib/release";
import type { EvaluationResult } from "@/lib/types";

export const metadata: Metadata = { title: "Check history" };

const CATEGORIES = ["Answer Quality", "Retrieval", "Agent Behavior", "Operational"] as const;
const PAGE_SIZE = 20;

export default async function EvaluationsPage({
  searchParams
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  const jobIds = typeof query.job_ids === "string" ? query.job_ids.split(",").filter(Boolean) : [];
  const baselineVersionId = typeof query.baseline_version_id === "string" ? query.baseline_version_id : "";
  const candidateVersionId = typeof query.candidate_version_id === "string" ? query.candidate_version_id : "";
  const show = query.show === "failed" ? "failed" : "all";
  const page = Math.max(1, Number(typeof query.page === "string" ? query.page : 1) || 1);

  if (jobIds.length) {
    let jobs;
    try {
      jobs = await Promise.all(jobIds.map((jobId) => getEvaluationJob(jobId)));
    } catch (error) {
      return <ApiUnavailable title="Progress couldn’t be loaded" detail={error instanceof Error ? error.message : String(error)} />;
    }
    return (
      <div className="mx-auto max-w-3xl py-6">
        <EvaluationJobProgress
          jobs={jobs}
          releaseUrl={`/releases?baseline_version_id=${baselineVersionId}&candidate_version_id=${candidateVersionId}`}
        />
      </div>
    );
  }

  let evaluations;
  let projects;
  let versions;
  let traces;
  try {
    [evaluations, projects, traces] = await Promise.all([
      listEvaluations({ limit: 200 }),
      listProjects(),
      listTraces({ limit: 200 })
    ]);
    versions = (await Promise.all(projects.map((project) => listVersions(project.id)))).flat();
  } catch (error) {
    return <ApiUnavailable title="Check history can’t reach the AgentGuard API" detail={error instanceof Error ? error.message : String(error)} />;
  }

  const projectById = new Map(projects.map((project) => [project.id, project]));
  const versionById = new Map(versions.map((version) => [version.id, version]));
  const traceById = new Map(traces.items.map((trace) => [trace.id, trace]));

  const groups = new Map<string, EvaluationResult[]>();
  for (const evaluation of evaluations.items) {
    groups.set(evaluation.trace_id, [...(groups.get(evaluation.trace_id) ?? []), evaluation]);
  }
  const runs = [...groups.entries()]
    .map(([traceId, items]) => ({
      traceId,
      items: [...items].sort((a, b) => Number(a.passed) - Number(b.passed)),
      failed: items.filter((item) => !item.passed).length,
      latest: items.reduce((latest, item) => (item.created_at > latest ? item.created_at : latest), items[0].created_at)
    }))
    .sort((a, b) => (b.failed ? 1 : 0) - (a.failed ? 1 : 0) || b.latest.localeCompare(a.latest));
  const filtered = show === "failed" ? runs.filter((run) => run.failed) : runs;
  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const visible = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const failedRuns = runs.filter((run) => run.failed).length;
  const pageHref = (next: number, nextShow = show) => `/evaluations?${new URLSearchParams({ ...(nextShow === "failed" ? { show: "failed" } : {}), ...(next > 1 ? { page: String(next) } : {}) }).toString()}`;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Check history"
        description="Every check AgentGuard has graded, grouped by the run it graded. Runs with failures come first."
        actions={<Link href="/datasets" className="btn-secondary">Run a test suite</Link>}
      />

      {runs.length === 0 ? (
        <EmptyState
          title="No checks yet"
          description="Checks are graded when you run a test suite on a version."
          actions={<Link href="/datasets" className="btn-dark">Open test suites</Link>}
        />
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filter runs">
            <Link href={pageHref(1, "all")} aria-current={show === "all" ? "page" : undefined} className={`pill px-3 py-1.5 text-[13px] ring-1 ${show === "all" ? "bg-ink-950 text-white ring-ink-950" : "bg-white text-slate-700 ring-line hover:ring-slate-300"}`}>
              All runs · {runs.length}
            </Link>
            <Link href={pageHref(1, "failed")} aria-current={show === "failed" ? "page" : undefined} className={`pill px-3 py-1.5 text-[13px] ring-1 ${show === "failed" ? "bg-ink-950 text-white ring-ink-950" : "bg-white text-slate-700 ring-line hover:ring-slate-300"}`}>
              With failures · {failedRuns}
            </Link>
          </div>

          <ul className="space-y-3">
            {visible.map((run) => {
              const first = run.items[0];
              const trace = traceById.get(run.traceId);
              const version = versionById.get(first.application_version_id);
              const project = projectById.get(first.project_id);
              return (
                <li key={run.traceId}>
                  <details className={`card overflow-hidden ${run.failed ? "border-l-4 border-l-red-500" : "border-l-4 border-l-emerald-500"}`}>
                    <summary className="list-none px-5 py-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm font-bold text-ink-950">
                            {traceQuestion(trace) ?? (trace ? humanizeSlug(trace.name) : first.label ?? "Run")}
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                            <span>{project?.name ?? "Project"}</span>
                            <VersionChip>{version?.version ?? "?"}</VersionChip>
                            <LocalTime value={run.latest} mode="relative" />
                          </div>
                        </div>
                        <span className={`pill ${run.failed ? "bg-red-50 text-red-700" : "bg-emerald-50 text-emerald-800"}`}>
                          {run.failed ? `${run.failed} of ${plural(run.items.length, "check")} failed` : `${plural(run.items.length, "check")} passed`}
                        </span>
                      </div>
                    </summary>
                    <ul className="divide-y divide-line border-t border-line bg-slate-50/50">
                      {run.items.map((evaluation) => {
                        const info = evaluatorInfo(evaluation.evaluator_name);
                        return (
                          <li key={evaluation.id} className="flex flex-wrap items-start justify-between gap-3 px-5 py-3">
                            <div className="min-w-0">
                              <div className="text-sm font-semibold text-ink-950">{evaluation.label ?? info.name}</div>
                              <div className="text-xs text-slate-500">
                                {info.category} · score {formatScore(evaluation.score)} vs threshold {formatScore(evaluation.threshold)}
                              </div>
                            </div>
                            <EvaluationStatusBadge status={evaluation.status} />
                          </li>
                        );
                      })}
                    </ul>
                    <div className="border-t border-line px-5 py-3">
                      <Link href={`/traces/${run.traceId}`} className="link text-sm">Open this run</Link>
                    </div>
                  </details>
                </li>
              );
            })}
          </ul>

          {pageCount > 1 ? (
            <nav aria-label="Pages" className="flex items-center justify-between text-sm">
              {page > 1 ? <Link href={pageHref(page - 1)} className="btn-secondary btn-sm">Newer</Link> : <span />}
              <span className="text-slate-500">Page {page} of {pageCount}</span>
              {page < pageCount ? <Link href={pageHref(page + 1)} className="btn-secondary btn-sm">Older</Link> : <span />}
            </nav>
          ) : null}
        </>
      )}

      <details className="card px-6 py-4">
        <summary className="font-bold text-ink-950">What AgentGuard can check</summary>
        <div className="mt-4 divide-y divide-line">
          {CATEGORIES.map((category) => {
            const active = implementedEvaluatorCatalog().filter((item) => item.category === category);
            return (
              <div key={category} className="grid gap-4 py-4 md:grid-cols-[11rem_1fr]">
                <div>
                  <div className="text-sm font-bold text-ink-950">{category}</div>
                  <p className="mt-1 text-xs leading-5 text-slate-500">{categoryDescription(category)}</p>
                </div>
                <ul className="grid gap-x-8 gap-y-3 lg:grid-cols-2">
                  {active.map((item, index) => (
                    <li key={`${item.name}-${index}`}>
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-semibold text-ink-950">{item.name}</span>
                        <span className="pill bg-slate-100 text-[11px] text-slate-600">{isJudgeEvaluator(item.name) ? "AI judge" : "Rule-based"}</span>
                      </div>
                      <div className="mt-0.5 text-xs leading-5 text-slate-600">{item.description}</div>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      </details>
    </div>
  );
}

function categoryDescription(category: (typeof CATEGORIES)[number]) {
  if (category === "Answer Quality") return "Did the app answer correctly for this case?";
  if (category === "Retrieval") return "Did it find the right evidence before answering?";
  if (category === "Agent Behavior") return "Did it call the right tools and avoid forbidden ones?";
  return "Did it run without errors, within budget, with enough evidence to debug?";
}
