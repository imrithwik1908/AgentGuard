"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

import type { EvaluationJob } from "@/lib/types";

const TERMINAL = new Set(["COMPLETED", "PARTIAL", "FAILED"]);

export function EvaluationJobProgress({
  jobs,
  releaseUrl
}: {
  jobs: EvaluationJob[];
  releaseUrl: string;
}) {
  const router = useRouter();
  const [currentJobs, setCurrentJobs] = useState(jobs);
  const [statusError, setStatusError] = useState(false);
  const jobIds = useMemo(() => jobs.map((job) => job.id).join(","), [jobs]);
  const finished = currentJobs.length > 0 && currentJobs.every((job) => TERMINAL.has(job.status));

  useEffect(() => setCurrentJobs(jobs), [jobs]);

  useEffect(() => {
    if (finished) {
      const redirect = window.setTimeout(() => router.replace(releaseUrl), 700);
      return () => window.clearTimeout(redirect);
    }

    let active = true;
    const refreshStatus = async () => {
      try {
        const response = await fetch(`/api/evaluation-jobs?job_ids=${encodeURIComponent(jobIds)}`, {
          cache: "no-store"
        });
        if (!response.ok) throw new Error("Evaluation status request failed");
        const nextJobs = (await response.json()) as EvaluationJob[];
        if (active) {
          setCurrentJobs(nextJobs);
          setStatusError(false);
        }
      } catch {
        if (active) setStatusError(true);
      }
    };

    void refreshStatus();
    const poll = window.setInterval(() => void refreshStatus(), 1500);
    return () => {
      active = false;
      window.clearInterval(poll);
    };
  }, [finished, jobIds, releaseUrl, router]);

  const completedCases = currentJobs.reduce((total, job) => total + job.completed_cases, 0);
  const failedCases = currentJobs.reduce((total, job) => total + job.failed_cases, 0);
  const totalCases = currentJobs.reduce((total, job) => total + job.total_cases, 0);
  const percent = finished
    ? 100
    : totalCases
      ? Math.round(((completedCases + failedCases) / totalCases) * 100)
      : 0;
  const completedJobs = currentJobs.filter((job) => TERMINAL.has(job.status)).length;

  const stage = finished ? 3 : completedCases + failedCases > 0 ? 2 : 1;
  const stages = ["Run every scenario on both versions", "Grade each answer", "Build the release decision"];

  return (
    <section className="card overflow-hidden" aria-live="polite">
      <div className="p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className={`pill ring-1 ${finished ? "bg-emerald-50 text-emerald-800 ring-emerald-200" : "bg-accent-50 text-accent-800 ring-accent-200"}`}>
              {finished ? "Done" : "Comparing versions"}
            </span>
            <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-ink-950">
              {finished ? "Evidence is ready" : "Checking both versions"}
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              {finished
                ? "Opening the comparison and release decision."
                : "This usually takes under a minute. You can leave this page; results are saved as they finish."}
            </p>
          </div>
          <div className="text-right">
            <div className="text-3xl font-extrabold tracking-tight text-ink-950">{percent}%</div>
            <div className="text-xs text-slate-500">{completedJobs} of {currentJobs.length} checks finished</div>
          </div>
        </div>

        <div className="mt-5 h-2.5 overflow-hidden rounded-full bg-slate-100">
          <div
            className={`h-full rounded-full transition-all duration-500 ${finished ? "bg-emerald-500" : "scanline bg-accent-600"}`}
            style={{ width: `${Math.max(percent, 4)}%` }}
          />
        </div>

        <ol className="mt-6 grid gap-3 sm:grid-cols-3">
          {stages.map((label, index) => {
            const number = index + 1;
            const done = number < stage || finished;
            const current = number === stage && !finished;
            return (
              <li key={label} className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm ${current ? "bg-accent-50 ring-1 ring-accent-100" : ""}`}>
                <span
                  aria-hidden="true"
                  className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-bold ${
                    done ? "bg-emerald-500 text-white" : current ? "step-pulse bg-accent-600 text-white" : "bg-slate-100 text-slate-500"
                  }`}
                >
                  {done ? "✓" : number}
                </span>
                <span className={done || current ? "font-semibold text-ink-950" : "text-slate-500"}>{label}</span>
              </li>
            );
          })}
        </ol>

        {failedCases > 0 ? (
          <p className="mt-4 text-sm text-amber-800">
            {failedCases} case{failedCases === 1 ? "" : "s"} couldn’t be checked. Everything else is still saved.
          </p>
        ) : null}
        {statusError ? (
          <p className="mt-4 text-sm text-amber-800">Lost contact with the server for a moment. Retrying automatically.</p>
        ) : null}
        {finished ? (
          <a href={releaseUrl} className="btn-dark mt-5">
            Open comparison
          </a>
        ) : null}
      </div>
      <details className="border-t border-line px-6 py-3 text-xs text-slate-500 sm:px-8">
        <summary className="font-semibold">Progress for each check</summary>
        <ul className="mt-3 divide-y divide-line pb-1">
          {currentJobs.map((job) => (
            <li key={job.id} className="flex items-center justify-between gap-4 py-2">
              <span className="truncate font-semibold text-slate-700">{job.evaluator_name.replace("builtin.", "").replaceAll("_", " ")}</span>
              <span className="flex shrink-0 items-center gap-4">
                <span>{job.completed_cases}/{job.total_cases} cases</span>
                <span>{job.status.toLowerCase()}</span>
              </span>
            </li>
          ))}
        </ul>
      </details>
    </section>
  );
}
