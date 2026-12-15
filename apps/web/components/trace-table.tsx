import Link from "next/link";

import { formatDuration, humanizeSlug, plural } from "@/lib/format";
import { traceQuestion } from "@/lib/release";
import type { ApplicationVersion, EvaluationResult, Project, Trace } from "@/lib/types";

import { LocalTime } from "./local-time";
import { StatusBadge } from "./status-badge";

export function TraceTable({
  traces,
  projects = [],
  versions = [],
  evaluations = []
}: {
  traces: Trace[];
  projects?: Project[];
  versions?: ApplicationVersion[];
  evaluations?: EvaluationResult[];
}) {
  const projectById = new Map(projects.map((project) => [project.id, project]));
  const versionById = new Map(versions.map((version) => [version.id, version]));
  const failed = new Map<string, number>();
  const evaluated = new Set<string>();
  for (const evaluation of evaluations) {
    evaluated.add(evaluation.trace_id);
    if (!evaluation.passed) failed.set(evaluation.trace_id, (failed.get(evaluation.trace_id) ?? 0) + 1);
  }

  return (
    <div className="card overflow-hidden">
      <div className="hidden grid-cols-[minmax(0,1fr)_6rem_7.5rem_8.5rem_5rem] gap-4 border-b border-line bg-slate-50/80 px-5 py-2.5 text-xs font-semibold text-slate-500 md:grid">
        <span>Run</span>
        <span>Version</span>
        <span>Execution</span>
        <span>Checks</span>
        <span className="text-right">Duration</span>
      </div>
      <ul className="divide-y divide-line">
        {traces.map((trace) => {
          const project = projectById.get(trace.project_id);
          const version = versionById.get(trace.application_version_id);
          const failedCount = failed.get(trace.id) ?? 0;
          const question = traceQuestion(trace);
          return (
            <li key={trace.id} className="relative grid gap-2 px-5 py-3.5 transition-colors hover:bg-accent-50/40 md:grid-cols-[minmax(0,1fr)_6rem_7.5rem_8.5rem_5rem] md:items-center md:gap-4">
              <div className="min-w-0">
                <Link className="block truncate text-sm font-semibold text-ink-950 after:absolute after:inset-0" href={`/traces/${trace.id}`}>
                  {question ?? humanizeSlug(trace.name)}
                </Link>
                <div className="mt-0.5 truncate text-xs text-slate-500">
                  {project?.name ?? "Project"} · <LocalTime value={trace.started_at} mode="relative" />
                </div>
              </div>
              <div className="flex items-center gap-2 md:block">
                <span className="text-xs text-slate-400 md:hidden">Version</span>
                <span className="font-mono text-[13px] font-medium text-slate-700">{version?.version ?? "?"}</span>
              </div>
              <div>
                <StatusBadge status={trace.status} />
              </div>
              <div>
                {failedCount > 0 ? (
                  <span className="pill bg-red-50 text-red-700">{plural(failedCount, "failed check")}</span>
                ) : evaluated.has(trace.id) ? (
                  <span className="pill bg-emerald-50 text-emerald-800">All passed</span>
                ) : (
                  <span className="pill bg-slate-100 text-slate-500">Not checked</span>
                )}
              </div>
              <div className="text-xs text-slate-500 md:text-right md:text-sm">{formatDuration(trace.duration_ms)}</div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
