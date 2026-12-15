import type { Metadata } from "next";
import Link from "next/link";

import { ApiUnavailable } from "@/components/api-unavailable";
import { LocalTime } from "@/components/local-time";
import { TraceTable } from "@/components/trace-table";
import { EmptyState, Notice, PageHeader, Stat } from "@/components/ui";
import { getProject, listTraces, listVersions } from "@/lib/api";

import { createVersionAction } from "../actions";

export const metadata: Metadata = { title: "Project" };

export default async function ProjectDetailPage({
  params,
  searchParams
}: {
  params: Promise<{ projectId: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { projectId } = await params;
  const query = await searchParams;
  const versionError = typeof query.version_error === "string" ? query.version_error : "";
  const versionAdded = typeof query.version_added === "string" ? query.version_added : "";
  const created = query.created === "1";
  let project;
  let versions;
  let traces;
  try {
    project = await getProject(projectId);
    [versions, traces] = await Promise.all([listVersions(project.id), listTraces({ projectId: project.id, limit: 25 })]);
  } catch (error) {
    return <ApiUnavailable title="This project couldn’t be loaded" detail={error instanceof Error ? error.message : String(error)} />;
  }
  const errorCount = traces.items.filter((trace) => trace.status === "ERROR").length;
  const createVersionForProject = createVersionAction.bind(null, project.id);
  const sorted = [...versions].sort((a, b) => Date.parse(a.created_at) - Date.parse(b.created_at));
  const nextVersion = `v${versions.length + 1}`;

  return (
    <div className="space-y-8">
      <PageHeader
        back={{ href: "/projects", label: "Projects & versions" }}
        title={project.name}
        description={project.description || undefined}
        actions={
          versions.length >= 2 ? (
            <Link className="btn-dark" href={`/releases?baseline_version_id=${sorted[sorted.length - 2].id}&candidate_version_id=${sorted[sorted.length - 1].id}`}>
              Compare latest two versions
            </Link>
          ) : null
        }
      />

      {created ? <Notice tone="success">Project created. Register the version you run today, then the version you want to try.</Notice> : null}
      {versionAdded ? <Notice tone="success">Version {versionAdded} registered.</Notice> : null}

      <section className="card grid grid-cols-2 gap-6 p-6 sm:grid-cols-4">
        <Stat label="Versions" value={versions.length} />
        <Stat label="Recent runs" value={traces.total} />
        <Stat label="Runs with errors" value={errorCount} />
        <Stat label="Short name" value={<span className="font-mono text-base">{project.slug}</span>} />
      </section>

      <div className="grid gap-6 lg:grid-cols-[1fr_1fr]">
        <section className="card p-6">
          <h2 className="section-title">Versions</h2>
          <p className="section-lede">Your SDK sends runs tagged with one of these labels.</p>
          {sorted.length ? (
            <ol className="mt-4 divide-y divide-line">
              {sorted.map((version, index) => (
                <li key={version.id} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm font-semibold text-ink-950">{version.version}</span>
                      {index === sorted.length - 1 && sorted.length > 1 ? <span className="pill bg-accent-50 text-accent-800">newest</span> : null}
                    </div>
                    <div className="truncate text-xs text-slate-500">{version.name}</div>
                  </div>
                  <div className="shrink-0 text-xs text-slate-500">
                    <LocalTime value={version.created_at} mode="relative" />
                  </div>
                </li>
              ))}
            </ol>
          ) : (
            <p className="mt-4 text-sm text-slate-600">No versions yet. Register the version you run today first.</p>
          )}
        </section>

        <section className="card p-6">
          <h2 className="section-title">Register a version</h2>
          <p className="section-lede">Record what is different about it so the release page can show what changed.</p>
          {versionError ? <div className="mt-4"><Notice>{decodeURIComponent(versionError)}</Notice></div> : null}
          <form action={createVersionForProject} className="mt-5 grid gap-4 sm:grid-cols-2">
            <label>
              <span className="field-label mb-1.5">Version label</span>
              <input required name="version" defaultValue={nextVersion} className="input font-mono text-[13px]" />
              <span className="field-hint">Use the same label in your SDK code.</span>
            </label>
            <label>
              <span className="field-label mb-1.5">Description</span>
              <input required name="name" className="input" placeholder={versions.length ? "Larger retrieval window" : "Current production"} />
            </label>
            <details className="sm:col-span-2">
              <summary className="text-sm font-semibold text-slate-600">Optional: record settings for this version</summary>
              <div className="mt-3 grid gap-4 sm:grid-cols-3">
                <label>
                  <span className="field-label mb-1.5">Retrieval top-k</span>
                  <input name="retrieval_top_k" type="number" min="1" className="input" placeholder="4" />
                </label>
                <label>
                  <span className="field-label mb-1.5">Prompt profile</span>
                  <input name="prompt_profile" className="input" placeholder="concise-v2" />
                </label>
                <label>
                  <span className="field-label mb-1.5">Git commit</span>
                  <input name="git_commit" className="input font-mono text-[13px]" placeholder="a1b2c3d" />
                </label>
              </div>
            </details>
            <div className="sm:col-span-2">
              <button className="btn-dark">Register version</button>
            </div>
          </form>
        </section>
      </div>

      <section>
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="section-title">Recent runs</h2>
            <p className="section-lede">Each run is one execution of your app, recorded by the SDK or started from a test suite.</p>
          </div>
          {traces.items.length ? <Link href={`/traces?project_id=${project.id}`} className="link text-sm">See all runs</Link> : null}
        </div>
        {traces.items.length === 0 ? (
          <EmptyState
            title="No runs yet"
            description="Send runs from your app with the SDK, or run a test suite on one of this project’s versions."
            actions={
              <>
                <Link href="/docs" className="btn-secondary">SDK quickstart</Link>
                <Link href="/datasets" className="btn-secondary">Open test suites</Link>
              </>
            }
          />
        ) : (
          <TraceTable traces={traces.items} projects={[project]} versions={versions} />
        )}
      </section>
    </div>
  );
}
