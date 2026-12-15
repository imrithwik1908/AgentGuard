import Link from "next/link";

export default function NotFound() {
  return (
    <section className="mx-auto max-w-xl py-16 text-center">
      <div className="font-mono text-sm font-semibold text-accent-700">404</div>
      <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-ink-950">This page doesn’t exist</h1>
      <p className="mt-3 text-[15px] leading-6 text-slate-600">
        The link may be old, or the item may belong to a different workspace.
      </p>
      <div className="mt-7 flex justify-center gap-2">
        <Link href="/" className="btn-dark">Go to overview</Link>
        <Link href="/docs" className="btn-secondary">Read the docs</Link>
      </div>
    </section>
  );
}
