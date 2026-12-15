"use client";

export default function ErrorPage({
  error,
  reset
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <section className="card mx-auto max-w-xl p-7">
      <span className="pill bg-amber-50 text-amber-900 ring-1 ring-amber-200">Connection problem</span>
      <h1 className="mt-4 text-xl font-extrabold tracking-tight text-ink-950">This page didn’t finish loading</h1>
      <p className="mt-2 text-sm leading-6 text-slate-600">
        The AgentGuard API may still be waking up. Your data is safe. Try again in a few seconds.
      </p>
      <button type="button" onClick={reset} className="btn-dark mt-5">
        Try again
      </button>
      <details className="mt-5 text-sm text-slate-500">
        <summary className="font-semibold">Technical details</summary>
        <pre className="mt-2 max-w-full overflow-x-auto rounded-lg bg-slate-100 p-3 font-mono text-xs text-slate-700">
          {error.message}
          {error.digest ? `\nreference: ${error.digest}` : ""}
        </pre>
      </details>
    </section>
  );
}
