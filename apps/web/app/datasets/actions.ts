"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { ApiRequestError, createDataset, orchestrateEvaluation, runDatasetCase } from "@/lib/api";
import { parseSuite } from "@/lib/suite-import";

function errorMessage(error: unknown): string {
  if (error instanceof ApiRequestError) {
    return encodeURIComponent(error.message);
  }
  return encodeURIComponent(error instanceof Error ? error.message : String(error));
}

export async function createDemoDatasetAction(formData: FormData) {
  const projectId = String(formData.get("project_id") ?? "");
  if (!projectId) {
    redirect("/datasets?dataset_error=Choose a project before creating a test suite");
  }

  try {
    await createDataset({
      project_id: projectId,
      name: "Starter suite",
      slug: `agentguard-starter-${Date.now()}`,
      description: "Example behaviors for verifying an instrumented AgentGuard application.",
      cases: [
        {
          name: "explains-agentguard",
          input: { question: "What is AgentGuard?" },
          expected_substring: "captures traces"
        },
        {
          name: "supports-ai-application-types",
          input: { question: "What types of AI applications does AgentGuard support?" },
          expected_substring: "LLM, RAG, and agentic applications"
        },
        {
          name: "records-run-evidence",
          input: { question: "How does AgentGuard record application behavior?" },
          expected_substring: "captures traces"
        }
      ]
    });
  } catch (error) {
    redirect(`/datasets?dataset_error=${errorMessage(error)}`);
  }

  revalidatePath("/datasets");
  redirect("/datasets");
}

export async function importSuiteAction(formData: FormData) {
  const projectId = String(formData.get("project_id") ?? "");
  const name = String(formData.get("name") ?? "").trim();
  const text = String(formData.get("cases_json") ?? "").trim();
  if (!projectId || !text) {
    redirect("/datasets?import=1&dataset_error=Choose a project and paste your cases to import a suite");
  }

  try {
    const suite = parseSuite(text);
    const suiteName = name || suite.name || "Imported test suite";
    await createDataset({
      project_id: projectId,
      name: suiteName,
      slug: `${suiteName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "suite"}-${Date.now().toString(36)}`,
      description: suite.description,
      cases: suite.cases
    });
  } catch (error) {
    redirect(`/datasets?import=1&dataset_error=${errorMessage(error)}`);
  }

  revalidatePath("/datasets");
  redirect("/datasets?imported=1");
}

export async function runDatasetCaseAction(formData: FormData) {
  const caseId = String(formData.get("case_id") ?? "");
  const versionId = String(formData.get("application_version_id") ?? "");
  if (!caseId || !versionId) {
    redirect("/datasets?dataset_error=Choose a case and version before running a check");
  }

  let traceId = "";
  try {
    const result = await runDatasetCase(caseId, versionId);
    traceId = result.trace.id;
  } catch (error) {
    redirect(`/datasets?dataset_error=${errorMessage(error)}`);
  }

  revalidatePath("/datasets");
  revalidatePath("/evaluations");
  revalidatePath("/releases");
  revalidatePath("/traces");
  redirect(`/traces/${traceId}`);
}

export async function runDatasetSuiteAction(formData: FormData) {
  const versionId = String(formData.get("application_version_id") ?? "");
  const caseIds = formData.getAll("case_id").map(String).filter(Boolean);
  if (!versionId || caseIds.length === 0) {
    redirect("/datasets?dataset_error=Choose a suite and version before running checks");
  }

  try {
    for (const caseId of caseIds) {
      await runDatasetCase(caseId, versionId);
    }
  } catch (error) {
    redirect(`/datasets?dataset_error=${errorMessage(error)}`);
  }

  revalidatePath("/datasets");
  revalidatePath("/evaluations");
  revalidatePath("/releases");
  revalidatePath("/traces");
  redirect("/releases");
}

export async function evaluateCandidateAction(formData: FormData) {
  const datasetId = String(formData.get("dataset_id") ?? "");
  const baselineVersionId = String(formData.get("baseline_version_id") ?? "");
  const candidateVersionId = String(formData.get("candidate_version_id") ?? "");

  if (!datasetId || !baselineVersionId || !candidateVersionId) {
    redirect("/datasets?dataset_error=Choose a suite, baseline, and candidate before evaluating");
  }

  if (baselineVersionId === candidateVersionId) {
    redirect("/datasets?dataset_error=Baseline and candidate must be different versions");
  }

  let pendingUrl = "";
  try {
    const result = await orchestrateEvaluation({
      dataset_id: datasetId,
      baseline_version_id: baselineVersionId,
      candidate_version_id: candidateVersionId,
      include_ai_judges: true,
      request_id: `dashboard:${Date.now()}`
    });
    if (result.status === "QUEUED") {
      const jobIds = result.jobs.map((job) => job.id).join(",");
      pendingUrl = `/evaluations?job_ids=${encodeURIComponent(jobIds)}&baseline_version_id=${baselineVersionId}&candidate_version_id=${candidateVersionId}`;
    }
  } catch (error) {
    redirect(`/datasets?dataset_error=${errorMessage(error)}`);
  }

  revalidatePath("/datasets");
  revalidatePath("/evaluations");
  revalidatePath("/releases");
  revalidatePath("/traces");
  if (pendingUrl) {
    redirect(pendingUrl);
  }
  redirect(
    `/releases?baseline_version_id=${baselineVersionId}&candidate_version_id=${candidateVersionId}`
  );
}
