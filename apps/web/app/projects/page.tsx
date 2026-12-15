import type { Metadata } from "next";
import Link from "next/link";

import { ApiUnavailable } from "@/components/api-unavailable";
import { LocalTime } from "@/components/local-time";
import { Notice, PageHeader } from "@/components/ui";
import { listProjects, listVersions } from "@/lib/api";
import { plural } from "@/lib/format";

import { createProjectAction } from "./actions";
import { SlugField } from "./slug-field";

export const metadata: Metadata = { title: "Projects & versions" };

export default async function ProjectsPage({
  searchParams
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  const projectError = typeof query.project_error === "string" ? query.project_error : "";
  let projects;
  let versionCounts: number[] = [];
  try {
    projects = await listProjects();
    versionCounts = (await Promise.all(projects.map((project) => listVersions(project.id)))).map((list) => list.length);
  } catch (error) {
    return <ApiUnavailable detail={error instanceof Error ? error.message : String(error)} />;
  }

  return (
    <div className="space-y-8">
      <PageHeader
        title="Projects & versions"
        description="A project is one AI app: a support bot, a research agent, a RAG pipeline. Each version is a build you want to compare, for example a new prompt, model, or retriever setting."
      />

      {projects.length ? (
        <ul className="grid gap-3 sm:grid-cols-2">
          {projects.map((project, index) => (
            <li key={project.id}>
              <Link
                href={`/projects/${project.id}`}
                className="card group flex h-full flex-col p-5 transition hover:border-accent-300 hover:shadow-lift"
              >
                <div className="flex items-start justify-between gap-3">
                  <h2 className="text-base font-extrabold tracking-tight text-ink-950">{project.name}</h2>
                  <span className="pill bg-slate-100 text-slate-700">{plural(versionCounts[index] ?? 0, "version")}</span>
                </div>
                <p className="mt-1 line-clamp-2 flex-1 text-sm leading-6 text-slate-600">{project.description || "No description"}</p>
                <div className="mt-4 flex items-center justify-between text-xs text-slate-500">
                  <span className="font-mono">{project.slug}</span>
                  <span>
                    Created <LocalTime value={project.created_at} mode="relative" />
                  </span>
                </div>
                {(versionCounts[index] ?? 0) < 2 ? (
                  <div className="mt-3 rounded-lg bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900">
                    Add {(versionCounts[index] ?? 0) === 0 ? "two versions" : "one more version"} to compare releases
                  </div>
                ) : null}
              </Link>
            </li>
          ))}
        </ul>
      ) : null}

      <section className="card p-6">
        <h2 className="section-title">{projects.length ? "Add another project" : "Add your first project"}</h2>
        <p className="section-lede">The short name is what your SDK code uses to send runs here.</p>
        {projectError ? <div className="mt-4"><Notice>{decodeURIComponent(projectError)}</Notice></div> : null}
        <form action={createProjectAction} className="mt-5 grid gap-4 md:grid-cols-2">
          <SlugField nameLabel="Project name" namePlaceholder="Support bot" slugLabel="Short name (used in code)" />
          <label className="md:col-span-2">
            <span className="field-label mb-1.5">Description <span className="font-normal text-slate-400">(optional)</span></span>
            <input name="description" className="input" placeholder="Answers refund and order questions from our help center" />
          </label>
          <div className="md:col-span-2">
            <button className="btn-dark">Create project</button>
          </div>
        </form>
      </section>
    </div>
  );
}
