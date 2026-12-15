import type { GateTone } from "@/components/ui";

import { plural } from "./format";
import { evaluatorInfo, numeric, type RegressionBuckets, type RegressionCase } from "./product-intelligence";
import type { CaseComparison, EvaluationResult, PairedVersionComparison, ReleaseDecision, Trace } from "./types";

/**
 * Group paired check comparisons into scenarios (one test case = one scenario).
 * Overview and Releases both use this so their numbers always agree.
 */
export function bucketsFromPairedComparison(
  comparison: PairedVersionComparison,
  evaluations: EvaluationResult[],
  traces: Trace[]
): RegressionBuckets {
  const evaluationById = new Map(evaluations.map((evaluation) => [evaluation.id, evaluation]));
  const traceById = new Map(traces.map((trace) => [trace.id, trace]));
  const grouped = new Map<string, CaseComparison[]>();
  for (const [, items] of [
    ["REGRESSED", comparison.regressed],
    ["IMPROVED", comparison.improved],
    ["UNCHANGED", comparison.unchanged],
    ["NOT_COMPARABLE", comparison.not_comparable]
  ] as const) {
    for (const item of items) {
      const key = item.dataset_case_id ?? `unpaired:${item.evaluator_name}`;
      grouped.set(key, [...(grouped.get(key) ?? []), item]);
    }
  }

  const buckets: RegressionBuckets = { regressed: [], improved: [], unchanged: [], notComparable: [] };
  for (const [key, items] of grouped) {
    const scenario = scenarioFromComparisons(key, items, evaluationById, traceById);
    const classifications = new Set(items.map((item) => item.classification));
    if (classifications.has("REGRESSED")) buckets.regressed.push(scenario);
    else if (classifications.has("IMPROVED")) buckets.improved.push(scenario);
    else if (classifications.has("NOT_COMPARABLE")) buckets.notComparable.push(scenario);
    else buckets.unchanged.push(scenario);
  }
  return buckets;
}

function scenarioFromComparisons(
  key: string,
  items: CaseComparison[],
  evaluationById: Map<string, EvaluationResult>,
  traceById: Map<string, Trace>
): RegressionCase {
  const pick = (id: string | null | undefined) => (id ? evaluationById.get(id) ?? null : null);
  const unique = (values: Array<EvaluationResult | null>) =>
    [...new Map(values.filter((value): value is EvaluationResult => Boolean(value)).map((value) => [value.id, value])).values()];
  const baselineEvaluations = unique(items.map((item) => pick(item.baseline_evaluation_id)));
  const candidateEvaluations = unique(items.map((item) => pick(item.candidate_evaluation_id)));
  const candidateTrace = candidateEvaluations[0] ? traceById.get(candidateEvaluations[0].trace_id) ?? null : null;
  const baselineTrace = baselineEvaluations[0] ? traceById.get(baselineEvaluations[0].trace_id) ?? null : null;
  const categories = Array.from(
    new Set([...baselineEvaluations, ...candidateEvaluations].map((evaluation) => evaluatorInfo(evaluation.evaluator_name).category))
  );
  const baselineScore = averageScore(baselineEvaluations);
  const candidateScore = averageScore(candidateEvaluations);
  return {
    key,
    title:
      traceQuestion(candidateTrace ?? baselineTrace) ??
      candidateEvaluations[0]?.label ??
      baselineEvaluations[0]?.label ??
      "Unnamed scenario",
    summary: scenarioSummary(items),
    baselineEvaluations,
    candidateEvaluations,
    primaryEvaluation:
      candidateEvaluations.find((evaluation) => !evaluation.passed) ?? candidateEvaluations[0] ?? baselineEvaluations[0] ?? null,
    failedEvaluations: candidateEvaluations.filter((evaluation) => !evaluation.passed),
    categories,
    baselinePassed: baselineEvaluations.length > 0 && baselineEvaluations.every((evaluation) => evaluation.passed),
    candidatePassed: candidateEvaluations.length > 0 && candidateEvaluations.every((evaluation) => evaluation.passed),
    baselineScore,
    candidateScore,
    scoreDelta: (candidateScore ?? 0) - (baselineScore ?? 0),
    baselineTrace,
    candidateTrace,
    failureAnalysis: items.find((item) => item.classification === "REGRESSED")?.failure_analysis ?? null
  };
}

function averageScore(items: EvaluationResult[]): number | null {
  const values = items.map((item) => numeric(item.score)).filter((value): value is number => value !== null);
  return values.length ? values.reduce((total, value) => total + value, 0) / values.length : null;
}

function scenarioSummary(items: CaseComparison[]): string {
  const regressed = items.filter((item) => item.classification === "REGRESSED").length;
  const improved = items.filter((item) => item.classification === "IMPROVED").length;
  if (regressed && improved) return `${plural(regressed, "check")} got worse and ${plural(improved, "check")} got better.`;
  if (regressed) return `${plural(regressed, "check")} passed before and fails now.`;
  if (improved) return `${plural(improved, "check")} failed before and passes now.`;
  if (items.some((item) => item.classification === "NOT_COMPARABLE")) return "One version has no result for this scenario yet.";
  return "Both versions produced the same results.";
}

/** The question a run answered, when the input has one; otherwise null. */
export function traceQuestion(trace: Trace | null | undefined): string | null {
  const input = trace?.input;
  if (input && typeof input === "object" && !Array.isArray(input)) {
    for (const key of ["question", "query", "prompt", "message", "input"]) {
      const value = (input as Record<string, unknown>)[key];
      if (typeof value === "string" && value.trim()) return value.trim();
    }
  }
  return null;
}

export interface ReleaseVerdict {
  tone: GateTone;
  title: string;
  summary: string;
}

/** Plain-language verdict from the API's release policy decision. */
export function verdictFromDecision(
  decision: ReleaseDecision | null,
  buckets: RegressionBuckets
): ReleaseVerdict {
  if (!decision) {
    return {
      tone: "none",
      title: "No decision yet",
      summary: "Run the same test suite on a baseline and a candidate version to get a release decision."
    };
  }
  if (decision.decision === "PASS") {
    return {
      tone: "ship",
      title: "Safe to ship",
      summary: "Nothing that passed in the baseline fails in the candidate under the current release policy."
    };
  }
  if (decision.decision === "BLOCK") {
    if (decision.runtime_failure_count > 0) {
      return {
        tone: "block",
        title: "Don’t ship: the candidate crashed",
        summary: `${plural(decision.runtime_failure_count, "run")} failed while the candidate was running.`
      };
    }
    const worse = buckets.regressed.length;
    return {
      tone: "block",
      title: worse ? `Don’t ship: ${plural(worse, "scenario")} got worse` : "Don’t ship yet",
      summary: worse
        ? "These scenarios passed with the baseline and fail with the candidate. Review them below."
        : decision.summary
    };
  }
  return {
    tone: "review",
    title: "Needs a closer look",
    summary: decision.summary
  };
}
