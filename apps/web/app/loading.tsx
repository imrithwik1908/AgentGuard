export default function Loading() {
  return (
    <div aria-busy="true" aria-live="polite" className="animate-pulse">
      <span className="sr-only">Loading your workspace</span>
      <div className="h-8 w-56 rounded-lg bg-slate-200/80" />
      <div className="mt-3 h-4 w-96 max-w-full rounded bg-slate-200/70" />
      <div className="mt-9 h-56 rounded-2xl bg-white shadow-panel ring-1 ring-line" />
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <div className="h-28 rounded-2xl bg-white ring-1 ring-line" />
        <div className="h-28 rounded-2xl bg-white ring-1 ring-line" />
      </div>
      <p className="mt-6 text-sm text-slate-500">
        Loading your workspace. After a quiet period the hosted API can take up to a minute to wake up.
      </p>
    </div>
  );
}
