import type { Metadata } from "next";
import Link from "next/link";

import { seedDemoAction } from "@/app/actions";
import { ApiUnavailable } from "@/components/api-unavailable";
import { ApplicationArchitecture } from "@/components/application-architecture";
import { EvaluationStatusBadge } from "@/components/evaluation-status-badge";
import { EmptyState, ReleaseGate, SectionHeader } from "@/components/ui";
import {
  comparePairedVersions,
  getReleaseDecision,
  listEvaluations,
  listProjects,
  listTraces,
  listVersions
} from "@/lib/api";
import { formatPercent, formatPointDelta, formatScore, plural } from "@/lib/format";
import {
  explainEvaluation,
  evaluationDecision,
  evaluationExpectation,
  evaluationObservation,
  evaluationReliability,
  architectureLayerForDifference,
  firstSupportedDifference,
  observedApplicationArchitecture,
  observedRuntimeChanges,
  retrievalIds,
  toolNames,
  traceAnswer
} from "@/lib/evaluation-explanations";
import {
  findComparisonPair,
  findDefaultComparisonPair,
  type ChangeItem,
  type RegressionCase,
  type RegressionBuckets,
  summarizeConfigChanges
} from "@/lib/product-intelligence";
import { evaluatorInfo, numeric } from "@/lib/product-intelligence";
import { bucketsFromPairedComparison, verdictFromDecision } from "@/lib/release";
import type { ApplicationVersion, EvaluationResult, PairedVersionComparison, Project, ReleaseDecision } from "@/lib/types";

export const metadata: Metadata = { title: "Releases" };

export default async function ReleasesPage({
  searchParams
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = await searchParams;
  let baselineVersionId = typeof query.baseline_version_id === "string" ? query.baseline_version_id : "";
  let candidateVersionId = typeof query.candidate_version_id === "string" ? query.candidate_version_id : "";

  let projects: Project[];
  let versions: ApplicationVersion[];
  try {
    projects = await listProjects();
    versions = (await Promise.all(projects.map((project) => listVersions(project.id)))).flat();
  } catch (error) {
    return <ApiUnavailable title="Releases can’t reach the AgentGuard API" detail={error instanceof Error ? error.message : String(error)} />;
  }

  const fallbackPair = findDefaultComparisonPair(projects, versions);
  if (!baselineVersionId && fallbackPair) baselineVersionId = fallbackPair.baseline.id;
  if (!candidateVersionId && fallbackPair) candidateVersionId = fallbackPair.candidate.id;

  if (!fallbackPair) {
    return (
      <div>
        <ReleasesHeader />
        <EmptyState
          title="You need two versions to compare"
          description="A release decision compares a trusted baseline with a new candidate of the same app. Register two versions of a project, or load the example workspace to see a finished comparison."
          actions={
            <>
              <form action={seedDemoAction}>
                <button className="btn-dark">Load example workspace</button>
              </form>
              <Link href="/projects" className="btn-secondary">Add a project</Link>
            </>
          }
        />
      </div>
    );
  }

  const pair = findComparisonPair(projects, versions, baselineVersionId, candidateVersionId);
  const sameVersion = baselineVersionId && baselineVersionId === candidateVersionId;

  let comparison: PairedVersionComparison | null = null;
  let decision: ReleaseDecision | null = null;
  let buckets: RegressionBuckets = { regressed: [], improved: [], unchanged: [], notComparable: [] };
  try {
    if (pair && !sameVersion) {
      const [paired, policy, evaluations, traces] = await Promise.all([
        comparePairedVersions(pair.baseline.id, pair.candidate.id),
        getReleaseDecision(pair.baseline.id, pair.candidate.id),
        listEvaluations({ projectId: pair.project.id, limit: 200 }),
        listTraces({ projectId: pair.project.id, limit: 200 })
      ]);
      comparison = paired;
      decision = policy;
      buckets = bucketsFromPairedComparison(paired, evaluations.items, traces.items);
    }
  } catch (error) {
    return <ApiUnavailable title="The comparison couldn’t be loaded" detail={error instanceof Error ? error.message : String(error)} />;
  }

  const verdict = verdictFromDecision(decision, buckets);
  const representative = [...buckets.regressed, ...buckets.improved, ...buckets.unchanged].find(
    (item) => item.baselineTrace && item.candidateTrace
  );
  const storedChanges = pair ? summarizeConfigChanges(pair.baseline, pair.candidate) : [];
  const runtimeChanges = representative
    ? observedRuntimeChanges(representative.baselineTrace, representative.candidateTrace).map((change) => ({
        ...change,
        evidence: "observed" as const
      }))
    : [];
  const changes = (runtimeChanges.length
    ? mergeChanges(storedChanges.filter((change) => change.evidence === "observed"), runtimeChanges)
    : storedChanges
  ).filter((change) => change.evidence === "observed");
  const labels = { baseline: pair?.baseline.version ?? "Baseline", candidate: pair?.candidate.version ?? "Candidate" };
  const ids = { baseline: pair?.baseline.id, candidate: pair?.candidate.id };
  const noEvidence =
    Boolean(comparison) &&
    buckets.regressed.length + buckets.improved.length + buckets.unchanged.length + buckets.notComparable.length === 0;
  const clusterTotal = comparison?.failure_clusters?.reduce((total, cluster) => total + cluster.case_count, 0) ?? 0;

  return (
    <div className="space-y-8">
      <ReleasesHeader />

      <VersionPicker projects={projects} versions={versions} baselineVersionId={baselineVersionId} candidateVersionId={candidateVersionId} />

      {sameVersion ? (
        <EmptyState title="Pick two different versions" description="The baseline and the candidate are the same version, so there is nothing to compare." />
      ) : !pair ? (
        <EmptyState
          title="These versions can’t be compared"
          description="Choose a baseline and a candidate from the same project."
        />
      ) : (
        <>
          <ReleaseGate
            headingLevel="h2"
            tone={verdict.tone}
            title={verdict.title}
            summary={verdict.summary}
            reasons={decision && decision.decision !== "PASS" ? decision.reasons.slice(0, 3) : []}
            route={{ project: pair.project.name, baseline: labels.baseline, candidate: labels.candidate }}
            counts={{
              worse: buckets.regressed.length,
              better: buckets.improved.length,
              same: buckets.unchanged.length,
              missing: buckets.notComparable.length
            }}
            aside={
              comparison ? (
                <div className="rounded-xl bg-slate-50 px-4 py-3 text-sm ring-1 ring-line lg:min-w-60">
                  <div className="text-[13px] font-semibold text-slate-500">Evidence coverage</div>
                  <div className="mt-0.5 text-2xl font-extrabold tracking-tight text-ink-950">{formatPercent(comparison.comparison_coverage)}</div>
                  <div className="text-xs leading-5 text-slate-500">of checks have a result from both versions</div>
                </div>
              ) : null
            }
          />

          {noEvidence ? (
            <EmptyState
              title="No paired results yet"
              description={`AgentGuard grades the runs your app records. Run the suite’s scenarios through your app on both ${labels.baseline} and ${labels.candidate} with the SDK, then compare again.`}
              actions={
                <>
                  <Link href="/docs#quickstart" className="btn-dark">How to record runs</Link>
                  <Link href="/datasets" className="btn-secondary">Back to test suites</Link>
                </>
              }
            />
          ) : null}

          {comparison && !noEvidence ? (
            <div className="grid gap-6 lg:grid-cols-2">
              <section className="card p-6">
                <SectionHeader
                  title="Pass rate"
                  description={`Share of checks that passed. Change: ${formatPointDelta(comparison.pass_rate_delta)}.`}
                />
                <div className="space-y-4">
                  <PassRateRow label={labels.baseline} role="Baseline" passRate={numeric(comparison.baseline.pass_rate)} passed={comparison.baseline.pass_count} total={comparison.baseline.evaluation_count} />
                  <PassRateRow label={labels.candidate} role="Candidate" passRate={numeric(comparison.candidate.pass_rate)} passed={comparison.candidate.pass_count} total={comparison.candidate.evaluation_count} accent />
                </div>
                {buckets.regressed.length && buckets.improved.length && numeric(comparison.pass_rate_delta) === 0 ? (
                  <p className="mt-4 text-xs leading-5 text-slate-500">
                    The overall rate didn’t move because one scenario got better while another got worse. Averages can hide regressions, which is why the decision looks at each scenario.
                  </p>
                ) : null}
              </section>

              <section className="card p-6">
                <SectionHeader title="What changed in the app" description="Settings that differ between the two versions." />
                <ConfigChangeList changes={changes} />
              </section>
            </div>
          ) : null}

          {noEvidence ? null : (<>
          <section>
            <SectionHeader
              title={`Got worse${buckets.regressed.length ? ` (${buckets.regressed.length})` : ""}`}
              description={`Scenarios that passed with ${labels.baseline} and fail with ${labels.candidate}. Start here.`}
            />
            {buckets.regressed.length ? (
              <div className="space-y-4">
                {buckets.regressed.map((item) => (
                  <ScenarioCard key={item.key} item={item} tone="regressed" labels={labels} ids={ids} />
                ))}
              </div>
            ) : (
              <div className="card flex items-center gap-3 px-5 py-4 text-sm text-slate-700">
                <span className="grid h-6 w-6 place-items-center rounded-full bg-emerald-100 text-xs font-bold text-emerald-700" aria-hidden="true">✓</span>
                Nothing that passed with {labels.baseline} fails with {labels.candidate}.
              </div>
            )}
          </section>

          {comparison?.failure_clusters?.length ? (
            <details className="card px-6 py-4">
              <summary className="font-bold text-ink-950">Failures that look alike ({clusterTotal})</summary>
              <p className="mt-2 text-sm text-slate-600">Regressions grouped by the stage and check that failed. Useful for spotting one root cause behind several scenarios.</p>
              <ul className="mt-4 divide-y divide-line">
                {comparison.failure_clusters.map((cluster) => (
                  <li key={`${cluster.likely_failure_stage}:${cluster.evaluator_names.join(",")}`} className="flex items-start justify-between gap-4 py-3">
                    <div>
                      <div className="font-semibold text-ink-950">{cluster.label}</div>
                      <p className="mt-1 text-sm leading-5 text-slate-600">{cluster.summary}</p>
                      <div className="mt-2 flex flex-wrap gap-1">
                        {cluster.evaluator_names.map((name) => (
                          <span key={name} className="pill bg-slate-100 text-slate-600">{evaluatorInfo(name).name}</span>
                        ))}
                      </div>
                    </div>
                    <span className="pill bg-red-50 text-red-700">{plural(cluster.case_count, "scenario")}</span>
                  </li>
                ))}
              </ul>
            </details>
          ) : null}

          <details className="card px-6 py-4">
            <summary className="font-bold text-ink-950">Got better ({buckets.improved.length})</summary>
            <div className="mt-4 space-y-4">
              {buckets.improved.length ? (
                buckets.improved.map((item) => <ScenarioCard key={item.key} item={item} tone="improved" labels={labels} ids={ids} />)
              ) : (
                <p className="text-sm text-slate-600">No scenario improved.</p>
              )}
            </div>
          </details>

          <details className="card px-6 py-4">
            <summary className="font-bold text-ink-950">Unchanged ({buckets.unchanged.length})</summary>
            <CompactList items={buckets.unchanged} labels={labels} ids={ids} empty="No unchanged scenarios." />
          </details>

          {buckets.notComparable.length ? (
            <details className="card border-amber-200 px-6 py-4">
              <summary className="font-bold text-ink-950">Missing evidence ({buckets.notComparable.length})</summary>
              <p className="mt-2 text-sm text-slate-600">One version has no result for these scenarios, so they can’t be compared yet. They are not counted as regressions.</p>
              <CompactList items={buckets.notComparable} labels={labels} ids={ids} empty="" />
            </details>
          ) : null}
          </>)}
        </>
      )}
    </div>
  );
}

function ReleasesHeader() {
  return (
    <header className="mb-2">
      <h1 className="text-[1.75rem] font-extrabold leading-tight tracking-tight text-ink-950 sm:text-[2rem]">Releases</h1>
      <p className="mt-2 max-w-2xl text-[15px] leading-6 text-slate-600">
        Compare a trusted baseline with a new candidate, scenario by scenario, and get a ship or don’t-ship decision.
      </p>
    </header>
  );
}

function VersionPicker({
  projects,
  versions,
  baselineVersionId,
  candidateVersionId
}: {
  projects: Project[];
  versions: ApplicationVersion[];
  baselineVersionId: string;
  candidateVersionId: string;
}) {
  const options = projects
    .map((project) => ({ project, versions: versions.filter((version) => version.project_id === project.id) }))
    .filter((group) => group.versions.length);
  const select = (name: string, value: string, label: string) => (
    <label className="min-w-0 flex-1">
      <span className="field-label mb-1.5">{label}</span>
      <select name={name} defaultValue={value} className="select">
        {options.map((group) => (
          <optgroup key={group.project.id} label={group.project.name}>
            {group.versions.map((version) => (
              <option key={version.id} value={version.id}>
                {version.version}
                {version.name && version.name !== version.version ? ` · ${version.name}` : ""}
              </option>
            ))}
          </optgroup>
        ))}
      </select>
    </label>
  );
  return (
    <form className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-end">
      {select("baseline_version_id", baselineVersionId, "Baseline (trusted)")}
      <span className="hidden pb-3 text-slate-400 sm:block" aria-hidden="true">→</span>
      {select("candidate_version_id", candidateVersionId, "Candidate (new)")}
      <button className="btn-dark sm:mb-0.5">Compare</button>
    </form>
  );
}

function PassRateRow({
  label,
  role,
  passRate,
  passed,
  total,
  accent = false
}: {
  label: string;
  role: string;
  passRate: number | null;
  passed: number;
  total: number;
  accent?: boolean;
}) {
  const percent = Math.round((passRate ?? 0) * 100);
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span>
          <span className="font-bold text-ink-950">{label}</span> <span className="text-slate-500">{role.toLowerCase()}</span>
        </span>
        <span className="text-slate-600">
          <span className="font-bold text-ink-950">{percent}%</span> · {passed} of {plural(total, "check")}
        </span>
      </div>
      <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-slate-100">
        <div className={`gate-segment h-full rounded-full ${accent ? "bg-accent-600" : "bg-slate-400"}`} style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}

function ConfigChangeList({ changes }: { changes: ChangeItem[] }) {
  if (!changes.length) {
    return <p className="text-sm leading-6 text-slate-600">No configuration differences were recorded for these versions.</p>;
  }
  return (
    <ul className="divide-y divide-line">
      {changes.map((change) => {
        const group = configGroupLabel(change.label);
        const long = change.before.length > 60 || change.after.length > 60 || change.field === "system_prompt";
        return (
          <li key={`${change.label}:${change.field ?? ""}`} className="py-3 first:pt-0 last:pb-0">
            <div className="text-sm font-semibold text-ink-950">
              {group}
              {change.field ? <span className="font-normal text-slate-500"> · {configFieldLabel(change.field)}</span> : null}
            </div>
            {long ? (
              <details className="mt-1.5">
                <summary className="text-xs font-semibold text-accent-700">Show the difference</summary>
                <pre className="mt-2 max-h-64 overflow-auto rounded-lg bg-ink-950 p-3 font-mono text-xs leading-5 text-slate-100">
                  <span className="text-red-300">- {change.before}</span>
                  {"\n"}
                  <span className="text-emerald-300">+ {change.after}</span>
                </pre>
              </details>
            ) : (
              <div className="mt-1 flex flex-wrap items-center gap-2 font-mono text-[13px]">
                <span className="rounded bg-red-50 px-1.5 py-0.5 text-red-800 line-through decoration-red-300">{change.before}</span>
                <span className="text-slate-400" aria-hidden="true">→</span>
                <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-emerald-800">{change.after}</span>
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

type Labels = { baseline: string; candidate: string };
type Ids = { baseline?: string; candidate?: string };

function ScenarioCard({ item, tone, labels, ids }: { item: RegressionCase; tone: "regressed" | "improved"; labels: Labels; ids: Ids }) {
  const evaluation = primaryCandidateEvaluation(item);
  const answer = traceAnswer(item.candidateTrace);
  return (
    <article className={`card overflow-hidden ${tone === "regressed" ? "border-l-4 border-l-red-500" : "border-l-4 border-l-emerald-500"}`}>
      <div className="p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <h3 className="min-w-0 flex-1 text-base font-bold leading-6 text-ink-950">{item.title}</h3>
          <div className="flex items-center gap-1.5 text-xs text-slate-500">
            <span>{labels.baseline}</span>
            <OutcomeBadge passed={item.baselinePassed} empty={!item.baselineEvaluations.length} />
            <span aria-hidden="true">→</span>
            <span>{labels.candidate}</span>
            <OutcomeBadge passed={item.candidatePassed} empty={!item.candidateEvaluations.length} />
          </div>
        </div>

        <dl className="mt-5 grid gap-x-6 gap-y-4 text-sm leading-6 sm:grid-cols-[9rem_1fr]">
          <dt className="font-semibold text-slate-500">Expected</dt>
          <dd className="text-slate-800">
            {evaluation ? evaluationExpectation(evaluation) : "The candidate must satisfy the behavior configured for this scenario."}
          </dd>
          <dt className="font-semibold text-slate-500">{labels.candidate} answered</dt>
          <dd>
            {answer ? (
              <blockquote className="line-clamp-4 whitespace-pre-wrap rounded-lg bg-slate-50 px-3 py-2 text-slate-800 ring-1 ring-line">{answer}</blockquote>
            ) : evaluation ? (
              evaluationObservation(evaluation)
            ) : (
              "No answer was recorded."
            )}
          </dd>
          <dt className="font-semibold text-slate-500">Why</dt>
          <dd className="text-slate-800">{caseDifferenceExplanation(item)}</dd>
        </dl>

        <div className="mt-5 flex flex-wrap gap-2">
          {item.candidateTrace ? (
            <Link href={traceComparisonHref(item.candidateTrace.id, "candidate", ids.baseline, ids.candidate)} className="btn-dark btn-sm">
              Open the {labels.candidate} run
            </Link>
          ) : null}
          {item.baselineTrace ? (
            <Link href={traceComparisonHref(item.baselineTrace.id, "baseline", ids.baseline, ids.candidate)} className="btn-secondary btn-sm">
              Open the {labels.baseline} run
            </Link>
          ) : null}
        </div>
      </div>

      <details className="border-t border-line bg-slate-50/60 px-5 py-3 sm:px-6">
        <summary className="text-sm font-semibold text-slate-700">Evidence side by side</summary>
        <div className="mt-4 space-y-6 pb-2">
          <div className="overflow-x-auto rounded-xl bg-white ring-1 ring-line">
            <table className="w-full min-w-[34rem] text-left text-sm">
              <thead className="text-xs text-slate-500">
                <tr className="border-b border-line">
                  <th scope="col" className="px-3 py-2 font-semibold">Evidence</th>
                  <th scope="col" className="px-3 py-2 font-semibold">{labels.baseline}</th>
                  <th scope="col" className="px-3 py-2 font-semibold">{labels.candidate}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line align-top">
                <EvidenceRow label="Answer" baseline={traceAnswer(item.baselineTrace)} candidate={traceAnswer(item.candidateTrace)} multiline />
                <EvidenceRow label="Sources retrieved" baseline={listText(retrievalIds(item.baselineTrace))} candidate={listText(retrievalIds(item.candidateTrace))} />
                <EvidenceRow label="Tools called" baseline={listText(toolNames(item.baselineTrace))} candidate={listText(toolNames(item.candidateTrace))} />
                {pairedEvaluatorRows(item).map((row) => (
                  <tr key={row.name}>
                    <th scope="row" className="px-3 py-2.5 font-semibold text-ink-950">
                      {evaluatorInfo(row.name).name}
                      <div className="text-xs font-normal text-slate-500">{evaluatorInfo(row.name).category}</div>
                    </th>
                    <td className="px-3 py-2.5"><CheckCell evaluation={row.baseline} /></td>
                    <td className="px-3 py-2.5"><CheckCell evaluation={row.candidate} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {item.candidateTrace ? (
            <div>
              <h4 className="mb-3 text-sm font-bold text-ink-950">Where in {labels.candidate} it happened</h4>
              <ApplicationArchitecture
                architecture={observedApplicationArchitecture([item.candidateTrace])}
                highlightedLayer={architectureLayerForDifference(firstSupportedDifference(item.failedEvaluations))}
                title=""
              />
            </div>
          ) : null}

          <div>
            <h4 className="text-sm font-bold text-ink-950">How each check was scored</h4>
            <ScoringDetails item={item} labels={labels} />
          </div>
        </div>
      </details>
    </article>
  );
}

function CompactList({ items, labels, ids, empty }: { items: RegressionCase[]; labels: Labels; ids: Ids; empty: string }) {
  if (!items.length) return empty ? <p className="mt-3 text-sm text-slate-600">{empty}</p> : null;
  return (
    <ul className="mt-3 divide-y divide-line">
      {items.slice(0, 20).map((item) => (
        <li key={item.key} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <div className="text-sm font-semibold text-ink-950">{item.title}</div>
            <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-500">
              {labels.baseline} <OutcomeBadge passed={item.baselinePassed} empty={!item.baselineEvaluations.length} />
              <span aria-hidden="true">→</span>
              {labels.candidate} <OutcomeBadge passed={item.candidatePassed} empty={!item.candidateEvaluations.length} />
            </div>
          </div>
          {item.candidateTrace ? (
            <Link href={traceComparisonHref(item.candidateTrace.id, "candidate", ids.baseline, ids.candidate)} className="link shrink-0 text-sm">
              Open run
            </Link>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

function OutcomeBadge({ passed, empty }: { passed: boolean; empty: boolean }) {
  if (empty) return <span className="pill bg-slate-100 text-slate-600">No result</span>;
  return <EvaluationStatusBadge status={passed ? "PASS" : "FAIL"} />;
}

function EvidenceRow({ label, baseline, candidate, multiline = false }: { label: string; baseline: string | null; candidate: string | null; multiline?: boolean }) {
  const cell = (value: string | null) => (
    <td className={`px-3 py-2.5 text-slate-700 ${multiline ? "whitespace-pre-wrap" : "break-words"}`}>
      {value ?? <span className="text-slate-400">Not recorded</span>}
    </td>
  );
  return (
    <tr>
      <th scope="row" className="px-3 py-2.5 font-semibold text-ink-950">{label}</th>
      {cell(baseline)}
      {cell(candidate)}
    </tr>
  );
}

function CheckCell({ evaluation }: { evaluation: EvaluationResult | null }) {
  if (!evaluation) return <span className="text-slate-400">No result</span>;
  return (
    <div className="flex items-center gap-2">
      <EvaluationStatusBadge status={evaluation.status} />
      <span className="text-xs text-slate-500">{Math.round((numeric(evaluation.score) ?? 0) * 100)}/100</span>
    </div>
  );
}

function ScoringDetails({ item, labels }: { item: RegressionCase; labels: Labels }) {
  return (
    <div className="mt-2 divide-y divide-line">
      {pairedEvaluatorRows(item).map((row) => {
        const info = evaluatorInfo(row.name);
        const focus = row.candidate ?? row.baseline;
        return (
          <section key={row.name} className="py-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm font-semibold text-ink-950">{info.name}</div>
              <div className="flex items-center gap-1.5 text-xs text-slate-500">
                {labels.baseline} {row.baseline ? <EvaluationStatusBadge status={row.baseline.status} /> : <span>—</span>}
                <span aria-hidden="true">→</span>
                {labels.candidate} {row.candidate ? <EvaluationStatusBadge status={row.candidate.status} /> : <span>—</span>}
              </div>
            </div>
            {row.candidate ? (
              <dl className="mt-2 grid gap-x-4 gap-y-1 text-sm leading-6 text-slate-700 sm:grid-cols-[6rem_1fr]">
                <dt className="font-semibold text-slate-500">Expected</dt><dd>{evaluationExpectation(row.candidate)}</dd>
                <dt className="font-semibold text-slate-500">Observed</dt><dd>{evaluationObservation(row.candidate)}</dd>
                <dt className="font-semibold text-slate-500">Decision</dt><dd>{evaluationDecision(row.candidate)}</dd>
              </dl>
            ) : null}
            {focus ? (
              <details className="mt-2 text-xs text-slate-500">
                <summary className="font-semibold">Scoring rule and provenance</summary>
                <div className="mt-2 space-y-1 leading-5">
                  <div>{explainEvaluation(focus).calculation}</div>
                  <div>{evaluationReliability(focus)}</div>
                  <div className="font-mono text-[11px]">
                    score {formatScore(focus.score)} · threshold {formatScore(focus.threshold)} · {focus.evaluator_name}@{focus.evaluator_version} · {focus.method}
                    {focus.judge_model ? ` · judge ${focus.judge_model}` : ""}
                  </div>
                </div>
              </details>
            ) : null}
          </section>
        );
      })}
    </div>
  );
}

function primaryCandidateEvaluation(item: RegressionCase): EvaluationResult | null {
  const changed = pairedEvaluatorRows(item).find((row) => row.baseline?.passed !== row.candidate?.passed);
  return changed?.candidate ?? item.failedEvaluations[0] ?? item.primaryEvaluation;
}

function listText(values: string[]): string | null {
  return values.length ? values.join(", ") : null;
}

function configGroupLabel(label: string): string {
  if (label.toLowerCase().includes("model")) return "Model";
  if (label.toLowerCase().includes("retrieval")) return "Retrieval";
  if (label.toLowerCase().includes("prompt")) return "Prompt";
  if (label.toLowerCase().includes("workflow") || label.toLowerCase().includes("agent")) {
    return "Agent workflow";
  }
  return "Configuration";
}

function configFieldLabel(field: string): string {
  return field.replaceAll("_", " ");
}


function pairedEvaluatorRows(item: RegressionCase) {
  const baseline = new Map(item.baselineEvaluations.map((evaluation) => [evaluation.evaluator_name, evaluation]));
  const candidate = new Map(item.candidateEvaluations.map((evaluation) => [evaluation.evaluator_name, evaluation]));
  return [...new Set([...baseline.keys(), ...candidate.keys()])].map((name) => ({
    name,
    baseline: baseline.get(name) ?? null,
    candidate: candidate.get(name) ?? null
  }));
}


function caseDifferenceExplanation(item: RegressionCase): string {
  const rows = pairedEvaluatorRows(item);
  const regressions = rows.filter((row) => row.baseline?.passed && row.candidate && !row.candidate.passed);
  const improvements = rows.filter((row) => row.baseline && !row.baseline.passed && row.candidate?.passed);
  const retrieval = regressions.find((row) => evaluatorInfo(row.name).category === "Retrieval");
  if (retrieval?.candidate) {
    const detail = explainEvaluation(retrieval.candidate);
    return `This got worse because a retrieval check passed in the baseline and failed in the candidate. ${detail.summary}${detail.missing.length ? ` The candidate did not retrieve: ${detail.missing.join(", ")}.` : ""}`;
  }
  const tool = regressions.find((row) => evaluatorInfo(row.name).category === "Agent Behavior");
  if (tool?.candidate) return `This got worse because an expected tool or workflow check passed in the baseline and failed in the candidate. ${explainEvaluation(tool.candidate).summary}`;
  const answer = regressions.find((row) => evaluatorInfo(row.name).category === "Answer Quality");
  if (answer?.candidate) {
    const detail = explainEvaluation(answer.candidate);
    const retrievalStable = rows.filter((row) => evaluatorInfo(row.name).category === "Retrieval").every((row) => row.baseline?.passed === row.candidate?.passed);
    const prefix = retrievalStable
      ? "This got worse because the answer check passed in the baseline and failed in the candidate, while recorded retrieval checks remained equivalent. The first supported divergence is therefore in generation or answer construction, not retrieval."
      : "This got worse because the candidate answer no longer met the stored requirement.";
    return `${prefix} ${detail.summary}${detail.missing.length ? ` The missing evidence was: ${detail.missing.join(", ")}.` : ""}`;
  }
  const improved = improvements[0];
  if (improved?.candidate) {
    const info = evaluatorInfo(improved.name);
    return `This got better because the ${info.name.toLowerCase()} check failed in the baseline and passed in the candidate. ${explainEvaluation(improved.candidate).summary}`;
  }
  if (item.scoreDelta > 0) {
    return `Both versions produced the same pass/fail outcome, but the candidate's stored score increased by ${Math.abs(item.scoreDelta * 100).toFixed(0)} percentage points. AgentGuard treats that measured score movement as an improvement.`;
  }
  if (item.scoreDelta < 0) {
    return `Both versions produced the same pass/fail outcome, but the candidate's stored score decreased by ${Math.abs(item.scoreDelta * 100).toFixed(0)} percentage points. AgentGuard treats that measured score movement as supporting evidence, not a proven cause.`;
  }
  if (item.failureAnalysis?.summary) return String(item.failureAnalysis.summary);
  return "The paired evaluations produced equivalent outcomes and scores. Open the evidence comparison only if you need to inspect the underlying answers, sources, tools, or execution steps.";
}


function traceComparisonHref(traceId: string, role: "baseline" | "candidate", baselineVersionId?: string, candidateVersionId?: string) {
  const params = new URLSearchParams({ role });
  if (baselineVersionId) params.set("baseline_version_id", baselineVersionId);
  if (candidateVersionId) params.set("candidate_version_id", candidateVersionId);
  return `/traces/${traceId}?${params.toString()}`;
}

function mergeChanges(left: ChangeItem[], right: ChangeItem[]): ChangeItem[] {
  const normalizedKey = (change: ChangeItem) => {
    const group = configGroupLabel(change.label);
    const field = change.field === "retrieval_top_k" ? "top_k" : change.field ?? "";
    return `${group}:${field}`;
  };
  return [...new Map([...right, ...left].map((change) => [normalizedKey(change), change])).values()];
}

