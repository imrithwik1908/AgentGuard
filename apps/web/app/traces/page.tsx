import type { Metadata } from "next";
import Link from "next/link";

import { ApiUnavailable } from "@/components/api-unavailable";
import { AutoSubmitForm } from "@/components/auto-submit-form";
import { TraceTable } from "@/components/trace-table";
import { EmptyState, PageHeader } from "@/components/ui";
import { listEvaluations, listProjects, listTraces, listVersions } from "@/lib/api";
import { plural } from "@/lib/format";
import { traceQuestion } from "@/lib/release";
import type { RunStatus, Trace } from "@/lib/types";

export const metadata: Metadata = { title: "Runs" };

function dateFilter(trace: Trace, from?: string, to?: string): boolean {
  const started = new Date(trace.started_at).getTime();
  if (from && started < new Date(from).getTime()) return false;
  if (to && started > new Date(to.includes("T") ? to : `${to}T23:59:59`).getTime()) return false;
  return true;
}

function searchableText(trace: Trace): string {
  return `${trace.name} ${traceQuestion(trace) ?? ""}`.toLowerCase();
}

export default async function TracesPage({
  searchParams
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  const projectId = typeof query.project_id === "string" ? query.project_id : "";
  const versionId = typeof query.version_id === "string" ? query.version_id : "";
  const status = typeof query.status === "string" ? (query.status as RunStatus | "") : "";
  const from = typeof query.from === "string" ? query.from : "";
  const to = typeof query.to === "string" ? query.to : "";
  const search = typeof query.q === "string" ? query.q.trim() : "";

  let projects;
  let versions;
  let traces;
  let evaluations;
  try {
    projects = await listProjects();
    versions = (await Promise.all(projects.map((project) => listVersions(project.id)))).flat();
    [traces, evaluations] = await Promise.all([
      listTraces({ projectId: projectId || undefined, versionId: versionId || undefined, status: status || undefined, limit: 100 }),
      listEvaluations({ projectId: projectId || undefined, limit: 200 })
    ]);
  } catch (error) {
    return <ApiUnavailable title="Runs can’t reach the AgentGuard API" detail={error instanceof Error ? error.message : String(error)} />;
  }
  const selectedProjectVersions = projectId ? versions.filter((version) => version.project_id === projectId) : versions;
  const visibleTraces = traces.items.filter(
    (trace) => dateFilter(trace, from, to) && (!search || searchableText(trace).includes(search.toLowerCase()))
  );
  const hasFilters = Boolean(projectId || versionId || status || from || to || search);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Runs"
        description="Every execution of your app that AgentGuard recorded. Open one to see its answer, the checks it was graded on, and each step it took."
      />

      {traces.items.length === 0 && !hasFilters ? (
        <EmptyState
          title="No runs recorded yet"
          description="Runs appear when your app sends them through the SDK, or when you run a test suite."
          actions={
            <>
              <Link href="/docs" className="btn-dark">SDK quickstart</Link>
              <Link href="/datasets" className="btn-secondary">Run a test suite</Link>
            </>
          }
        />
      ) : (
        <>
          <AutoSubmitForm className="card flex flex-wrap items-end gap-3 p-4">
            <label className="min-w-48 flex-[2]">
              <span className="field-label mb-1.5">Search</span>
              <input name="q" type="search" defaultValue={search} placeholder="Question or run name" className="input" />
            </label>
            <label className="min-w-36 flex-1">
              <span className="field-label mb-1.5">Project</span>
              <select name="project_id" defaultValue={projectId} className="select">
                <option value="">All projects</option>
                {projects.map((project) => (
                  <option key={project.id} value={project.id}>{project.name}</option>
                ))}
              </select>
            </label>
            <label className="min-w-28 flex-1">
              <span className="field-label mb-1.5">Version</span>
              <select name="version_id" defaultValue={versionId} className="select">
                <option value="">All versions</option>
                {selectedProjectVersions.map((version) => (
                  <option key={version.id} value={version.id}>{version.version}</option>
                ))}
              </select>
            </label>
            <label className="min-w-32 flex-1">
              <span className="field-label mb-1.5">Outcome</span>
              <select name="status" defaultValue={status} className="select">
                <option value="">Any</option>
                <option value="OK">Completed</option>
                <option value="ERROR">Errored</option>
                <option value="UNSET">Unknown</option>
              </select>
            </label>
            <details className="w-full" open={Boolean(from || to) || undefined}>
              <summary className="text-sm font-semibold text-slate-600">Date range</summary>
              <div className="mt-3 flex flex-wrap gap-3">
                <label>
                  <span className="field-label mb-1.5">From</span>
                  <input name="from" type="date" defaultValue={from} className="input" />
                </label>
                <label>
                  <span className="field-label mb-1.5">To</span>
                  <input name="to" type="date" defaultValue={to} className="input" />
                </label>
              </div>
            </details>
            <button className="sr-only">Apply filters</button>
          </AutoSubmitForm>

          <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-sm text-slate-600">
            <span>
              {plural(visibleTraces.length, "run")}
              {hasFilters ? " match these filters" : ""}
            </span>
            {hasFilters ? <Link href="/traces" className="link">Clear filters</Link> : null}
          </div>

          {visibleTraces.length === 0 ? (
            <EmptyState title="No runs match these filters" description="Try a wider date range or a different version." actions={<Link href="/traces" className="btn-secondary">Clear filters</Link>} />
          ) : (
            <TraceTable traces={visibleTraces} projects={projects} versions={versions} evaluations={evaluations.items} />
          )}
        </>
      )}
    </div>
  );
}
