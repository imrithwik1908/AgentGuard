"use client";

import { useEffect, useState, type FormEvent, type ReactNode } from "react";

export function AuthForm({
  action,
  idleLabel,
  pendingLabel,
  tone,
  children
}: {
  action: string;
  idleLabel: string;
  pendingLabel: string;
  tone: "dark" | "cyan" | "ghost";
  children: ReactNode;
}) {
  const [pending, setPending] = useState(false);

  // Coming back with the browser's Back button restores the page from cache;
  // don't leave the button stuck on "Signing in…".
  useEffect(() => {
    const reset = (event: PageTransitionEvent) => event.persisted && setPending(false);
    window.addEventListener("pageshow", reset);
    return () => window.removeEventListener("pageshow", reset);
  }, []);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    if (pending) {
      event.preventDefault();
      return;
    }
    setPending(true);
  }

  return (
    <form action={action} method="post" className="space-y-4" onSubmit={handleSubmit}>
      {children}
      <button
        aria-busy={pending}
        disabled={pending}
        className={`${tone === "cyan" ? "btn-primary" : tone === "ghost" ? "btn-secondary" : "btn-dark"} w-full py-3 disabled:cursor-wait disabled:opacity-80`}
      >
        {pending ? (
          <span aria-hidden="true" className={`h-4 w-4 animate-spin rounded-full border-2 ${tone === "ghost" ? "border-slate-300 border-t-ink-950" : "border-white/35 border-t-white"}`} />
        ) : null}
        {pending ? pendingLabel : idleLabel}
      </button>
      {pending ? (
        <p className="text-center text-xs text-slate-500" role="status">
          Connecting securely. The first request after inactivity can take up to a minute while the server wakes up.
        </p>
      ) : null}
    </form>
  );
}
