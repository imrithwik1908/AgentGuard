import type { Metadata } from "next";
import Link from "next/link";

import { seedDemoAction } from "@/app/actions";
import { ApiUnavailable } from "@/components/api-unavailable";
import { EmptyState, Notice, PageHeader } from "@/components/ui";
import { getEvaluationCapabilities, listDatasets, listProjects, listVersions } from "@/lib/api";
import { humanizeSlug, plural } from "@/lib/format";
import type { ApplicationVersion, Dataset, Project } from "@/lib/types";

import {
  createDemoDatasetAction,
  evaluateCandidateAction,
  importSuiteAction,
  runDatasetCaseAction,
  runDatasetSuiteAction
} from "./actions";

export const metadata: Metadata = { title: "Test suites" };

function versionsForProject(versions: ApplicationVersion[], projectId: string) {
  return versions
    .filter((version) => version.project_id === projectId)
    .sort((left, right) => Date.parse(left.created_at) - Date.parse(right.created_at));
}

function caseQuestion(datasetCase: Dataset["cases"][number]): string {
  const question = datasetCase.input.question;
  return typeof question === "string" ? question : JSON.stringify(datasetCase.input);
}

function expectedBehavior(datasetCase: Dataset["cases"][number]): string {
  if (datasetCase.expected_substring) return `The answer includes “${datasetCase.expected_substring}”`;
  if (datasetCase.expected_output) return JSON.stringify(datasetCase.expected_output);
  return "No answer text is required. The checks below decide pass or fail.";
}

function caseChecks(datasetCase: Dataset["cases"][number]): string[] {
  const checks = [];
  const meta = datasetCase.metadata ?? {};
  if (datasetCase.expected_substring || datasetCase.expected_output) checks.push("Answer content");
  if (meta.required_sources || meta.expected_document_ids) checks.push("Required source");
  if (meta.expected_tool || meta.expected_tools) checks.push("Expected tool");
  if (meta.forbidden_tools) checks.push("Forbidden tool");
  if (meta.latency_budget_ms) checks.push("Latency budget");
  if (meta.semantic_requirement) checks.push("Answer meaning");
  return checks.length > 0 ? checks : ["Run completes"];
}

const EXAMPLE_JSON = `[
  {
    "name": "opened-laptop-after-45-days",
    "question": "Can I return an opened laptop after 45 days?",
    "expected_substring": "not returnable",
    "required_document": "refund-laptop-opened"
  }
]`;

export default async function DatasetsPage({
  searchParams
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  const datasetError = typeof query.dataset_error === "string" ? query.dataset_error : "";
  const imported = query.imported === "1";
  const openImport = query.import === "1";

  let projects: Project[];
  let versions: ApplicationVersion[];
  let datasets;
  let capabilities;
  try {
    [projects, capabilities] = await Promise.all([listProjects(), getEvaluationCapabilities()]);
    versions = (await Promise.all(projects.map((project) => listVersions(project.id)))).flat();
    datasets = await listDatasets({ limit: 100 });
  } catch (error) {
    return <ApiUnavailable title="Test suites can’t reach the AgentGuard API" detail={error instanceof Error ? error.message : String(error)} />;
  }
  const projectName = (id: string) => projects.find((project) => project.id === id)?.name ?? "Project";

  const importPanel = projects.length ? (
    <details className="card px-6 py-4" open={openImport || undefined}>
      <summary className="font-bold text-ink-950">Import a test suite</summary>
      <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
        Paste a JSON list of cases. Each case needs a <code className="font-mono text-[13px]">question</code> and at least one thing to check,
        such as <code className="font-mono text-[13px]">expected_substring</code>, <code className="font-mono text-[13px]">required_document</code>, or{" "}
        <code className="font-mono text-[13px]">expected_tool</code>. The example apps’ <code className="font-mono text-[13px]">test_cases.json</code> files work as-is.
      </p>
      <form action={importSuiteAction} className="mt-5 grid gap-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <label>
            <span className="field-label mb-1.5">Project</span>
            <select name="project_id" className="select" required>
              {projects.map((project) => (
                <option key={project.id} value={project.id}>{project.name}</option>
              ))}
            </select>
          </label>
          <label>
            <span className="field-label mb-1.5">Suite name</span>
            <input name="name" className="input" placeholder="Refund policy questions" />
          </label>
        </div>
        <label>
          <span className="field-label mb-1.5">Cases (JSON)</span>
          <textarea name="cases_json" required rows={8} className="input font-mono text-[13px] leading-5" placeholder={EXAMPLE_JSON} spellCheck={false} />
        </label>
        <div>
          <button className="btn-dark">Import suite</button>
        </div>
      </form>
    </details>
  ) : null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Test suites"
        description="A test suite is the list of questions your app must keep handling well. Run it on two versions to see what changed."
      />

      {datasetError ? <Notice>{decodeURIComponent(datasetError)}</Notice> : null}
      {imported ? <Notice tone="success">Suite imported. Pick a baseline and a candidate below to compare them.</Notice> : null}

      {datasets.items.length === 0 ? (
        projects.length === 0 ? (
          <EmptyState
            title="No test suites yet"
            description="Suites belong to a project, so add your app as a project first. Or load the example workspace to see a suite with results."
            actions={
              <>
                <form action={seedDemoAction}>
                  <button className="btn-dark">Load example workspace</button>
                </form>
                <Link href="/projects" className="btn-secondary">Add a project</Link>
              </>
            }
          />
        ) : (
          <EmptyState
            title="No test suites yet"
            description="Import your own cases below, or start from a three-question starter suite you can run right away."
            actions={
              <form action={createDemoDatasetAction} className="flex flex-wrap items-center justify-center gap-2">
                {projects.length > 1 ? (
                  <select name="project_id" aria-label="Project" className="select w-auto">
                    {projects.map((project) => (
                      <option key={project.id} value={project.id}>{project.name}</option>
                    ))}
                  </select>
                ) : (
                  <input type="hidden" name="project_id" value={projects[0].id} />
                )}
                <button className="btn-secondary">Add the starter suite</button>
              </form>
            }
          />
        )
      ) : null}

      {datasets.items.map((dataset) => {
        const runnableVersions = versionsForProject(versions, dataset.project_id);
        const canCompare = runnableVersions.length >= 2;
        return (
          <section key={dataset.id} className="card overflow-hidden">
            <div className="p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="text-[13px] font-semibold text-slate-500">{projectName(dataset.project_id)}</div>
                  <h2 className="mt-0.5 text-lg font-extrabold tracking-tight text-ink-950">{dataset.name}</h2>
                  {dataset.description ? <p className="mt-1 max-w-2xl text-sm leading-6 text-slate-600">{dataset.description}</p> : null}
                </div>
                <span className="pill bg-slate-100 text-slate-700">{plural(dataset.cases.length, "scenario")}</span>
              </div>

              {canCompare ? (
                <form action={evaluateCandidateAction} className="mt-5 rounded-xl bg-accent-50/70 p-4 ring-1 ring-accent-100">
                  <input type="hidden" name="dataset_id" value={dataset.id} />
                  <div className="flex flex-col gap-3 md:flex-row md:items-end">
                    <label className="flex-1">
                      <span className="field-label mb-1.5">Baseline (trusted)</span>
                      <select name="baseline_version_id" className="select" defaultValue={runnableVersions[runnableVersions.length - 2]?.id}>
                        {runnableVersions.map((version) => (
                          <option key={version.id} value={version.id}>{version.version}</option>
                        ))}
                      </select>
                    </label>
                    <span className="hidden pb-3 text-slate-400 md:block" aria-hidden="true">→</span>
                    <label className="flex-1">
                      <span className="field-label mb-1.5">Candidate (new)</span>
                      <select name="candidate_version_id" className="select" defaultValue={runnableVersions[runnableVersions.length - 1]?.id}>
                        {runnableVersions.map((version) => (
                          <option key={version.id} value={version.id}>{version.version}</option>
                        ))}
                      </select>
                    </label>
                    <button className="btn-primary md:mb-0.5">Compare versions</button>
                  </div>
                  <p className="mt-3 text-xs leading-5 text-slate-600">
                    {capabilities.ai_judges_enabled
                      ? `Checks answer meaning with ${capabilities.judge_model}, plus sources, tools, content, and errors.`
                      : "Checks sources, tools, answer content, and errors. Answer meaning isn’t judged because no AI judge is connected."}
                  </p>
                </form>
              ) : (
                <div className="mt-5 rounded-xl bg-slate-50 px-4 py-3 text-sm text-slate-600 ring-1 ring-line">
                  To compare, this project needs two versions.{" "}
                  <Link href={`/projects/${dataset.project_id}`} className="link">Register another version</Link>
                </div>
              )}
            </div>

            <ul className="divide-y divide-line border-t border-line">
              {dataset.cases.map((datasetCase) => (
                <li key={datasetCase.id}>
                  <details className="group px-6 py-4">
                    <summary className="list-none">
                      <div className="flex items-center justify-between gap-4">
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-ink-950">{caseQuestion(datasetCase)}</div>
                          <div className="mt-0.5 text-xs text-slate-500">{humanizeSlug(datasetCase.name)}</div>
                        </div>
                        <div className="flex shrink-0 items-center gap-3">
                          <span className="hidden text-xs text-slate-500 sm:block">{plural(caseChecks(datasetCase).length, "check")}</span>
                          <span className="text-slate-400 transition group-open:rotate-90" aria-hidden="true">›</span>
                        </div>
                      </div>
                    </summary>
                    <div className="mt-4 grid gap-4 rounded-xl bg-slate-50 p-4 text-sm ring-1 ring-line md:grid-cols-2">
                      <div>
                        <div className="text-xs font-semibold text-slate-500">Your app receives</div>
                        <div className="mt-1 text-slate-800">{caseQuestion(datasetCase)}</div>
                      </div>
                      <div>
                        <div className="text-xs font-semibold text-slate-500">A good result</div>
                        <div className="mt-1 text-slate-800">{expectedBehavior(datasetCase)}</div>
                      </div>
                      <div className="md:col-span-2">
                        <div className="text-xs font-semibold text-slate-500">Checks</div>
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {caseChecks(datasetCase).map((check) => (
                            <span key={check} className="pill bg-white text-slate-700 ring-1 ring-line">{check}</span>
                          ))}
                        </div>
                      </div>
                    </div>
                    {runnableVersions.length ? (
                      <form action={runDatasetCaseAction} className="mt-3 flex flex-wrap items-center justify-end gap-2">
                        <input type="hidden" name="case_id" value={datasetCase.id} />
                        <label className="sr-only" htmlFor={`version-${datasetCase.id}`}>Version</label>
                        <select id={`version-${datasetCase.id}`} name="application_version_id" className="select w-auto py-1.5">
                          {runnableVersions.map((version) => (
                            <option key={version.id} value={version.id}>{version.version}</option>
                          ))}
                        </select>
                        <button className="btn-secondary btn-sm">Run on this version only</button>
                      </form>
                    ) : null}
                  </details>
                </li>
              ))}
            </ul>

            {runnableVersions.length ? (
              <details className="border-t border-line px-6 py-3 text-sm text-slate-600">
                <summary className="font-semibold text-slate-600">Developer: record runs for one version without comparing</summary>
                <form action={runDatasetSuiteAction} className="mt-3 flex flex-wrap items-center gap-2 pb-1">
                  {dataset.cases.map((datasetCase) => (
                    <input key={datasetCase.id} type="hidden" name="case_id" value={datasetCase.id} />
                  ))}
                  <label className="sr-only" htmlFor={`suite-version-${dataset.id}`}>Version</label>
                  <select id={`suite-version-${dataset.id}`} name="application_version_id" className="select w-auto py-1.5">
                    {runnableVersions.map((version) => (
                      <option key={version.id} value={version.id}>{version.version}</option>
                    ))}
                  </select>
                  <button className="btn-secondary btn-sm">Run every scenario</button>
                </form>
              </details>
            ) : null}
          </section>
        );
      })}

      {importPanel}
    </div>
  );
}
