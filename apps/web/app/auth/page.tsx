import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { AuthForm } from "@/components/auth-form";
import { PasswordField } from "@/components/password-field";
import { Notice } from "@/components/ui";
import { safeNextPath } from "@/lib/auth-form";
import { getSession } from "@/lib/session";

export const metadata: Metadata = { title: "Sign in" };

function Field({
  label,
  name,
  type = "text",
  placeholder,
  autoComplete,
  defaultValue,
  required = true,
  hint,
  autoFocus
}: {
  label: string;
  name: string;
  type?: string;
  placeholder?: string;
  autoComplete?: string;
  defaultValue?: string;
  required?: boolean;
  hint?: string;
  autoFocus?: boolean;
}) {
  return (
    <label className="block">
      <span className="field-label mb-1.5">{label}</span>
      <input
        className="input py-3"
        name={name}
        type={type}
        placeholder={placeholder}
        autoComplete={autoComplete}
        defaultValue={defaultValue}
        required={required}
        autoFocus={autoFocus}
      />
      {hint ? <span className="field-hint">{hint}</span> : null}
    </label>
  );
}

export default async function AuthPage({
  searchParams
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const session = await getSession();
  if (session) redirect("/");

  const query = await searchParams;
  const value = (key: string) => (typeof query[key] === "string" ? (query[key] as string) : "");
  const mode = query.mode === "login" ? "login" : "register";
  const error = value("error");
  const next = safeNextPath(value("next"));
  const signedOut = query.signed_out === "1";
  const tabHref = (target: string) => `/auth?mode=${target}${next !== "/" ? `&next=${encodeURIComponent(next)}` : ""}`;

  return (
    <div className="overflow-hidden rounded-[1.75rem] border border-line bg-white shadow-lift lg:grid lg:grid-cols-[1.05fr_1fr]">
      <section className="relative isolate overflow-hidden bg-ink-950 px-7 py-10 text-white sm:px-10 lg:py-14">
        <div aria-hidden="true" className="absolute -left-24 -top-24 -z-10 h-80 w-80 rounded-full bg-accent-600/50 blur-[90px]" />
        <div aria-hidden="true" className="absolute -bottom-32 right-0 -z-10 h-72 w-72 rounded-full bg-emerald-500/20 blur-[90px]" />
        <span className="pill bg-white/10 text-accent-100 ring-1 ring-white/15">Release safety for LLM, RAG and agent apps</span>
        <h1 className="mt-6 text-[2.1rem] font-extrabold leading-[1.08] tracking-tight sm:text-[2.75rem]">
          Ship AI changes without guessing what broke.
        </h1>
        <p className="mt-5 max-w-md text-[15px] leading-7 text-slate-300">
          Change a prompt, model or retriever and some answers get better while others quietly get worse. AgentGuard reruns
          the same scenarios on both versions and shows exactly which ones regressed.
        </p>

        <figure className="mt-9 max-w-md rounded-2xl bg-white p-5 text-ink-950 shadow-2xl ring-1 ring-white/10" aria-label="Example release decision">
          <div className="flex items-center justify-between">
            <span className="pill bg-red-50 text-red-800 ring-1 ring-red-200">
              <span className="h-2 w-2 rounded-full bg-red-500" /> Blocked
            </span>
            <span className="font-mono text-[11px] text-slate-500">prod-v1 → candidate-v2</span>
          </div>
          <div className="mt-3 text-xl font-extrabold tracking-tight text-red-700">Don’t ship: 2 scenarios got worse</div>
          <div className="mt-4 flex h-3 gap-[3px] overflow-hidden rounded-full bg-slate-100" aria-hidden="true">
            <div className="gate-segment h-full bg-red-500" style={{ flexGrow: 2 }} />
            <div className="gate-segment h-full bg-slate-300" style={{ flexGrow: 23, animationDelay: "120ms" }} />
            <div className="gate-segment h-full bg-emerald-500" style={{ flexGrow: 5, animationDelay: "240ms" }} />
          </div>
          <figcaption className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
            <span><b className="text-ink-950">2</b> got worse</span>
            <span><b className="text-ink-950">23</b> unchanged</span>
            <span><b className="text-ink-950">5</b> got better</span>
          </figcaption>
        </figure>
        <p className="mt-4 max-w-md text-sm leading-6 text-slate-400">
          The pass rate went up from 83% to 90%, yet two answers that used to be right are now wrong. Averages hide that. AgentGuard doesn’t.
        </p>
      </section>

      <section className="px-6 py-9 sm:px-10 lg:py-12">
        <div className="mx-auto max-w-md">
          <div className="grid grid-cols-2 rounded-xl bg-slate-100 p-1 text-sm font-semibold" role="tablist" aria-label="Account">
            <Link role="tab" aria-selected={mode === "register"} href={tabHref("register")}
              className={`rounded-lg px-3 py-2 text-center transition ${mode === "register" ? "bg-white text-ink-950 shadow-sm" : "text-slate-500 hover:text-ink-950"}`}>
              Create account
            </Link>
            <Link role="tab" aria-selected={mode === "login"} href={tabHref("login")}
              className={`rounded-lg px-3 py-2 text-center transition ${mode === "login" ? "bg-white text-ink-950 shadow-sm" : "text-slate-500 hover:text-ink-950"}`}>
              Sign in
            </Link>
          </div>

          <div className="mt-7 space-y-5">
            {signedOut && !error ? <Notice tone="success">You’re signed out.</Notice> : null}
            {error ? <Notice>{error}</Notice> : null}

            {mode === "login" ? (
              <AuthForm action="/auth/login" idleLabel="Sign in" pendingLabel="Signing in..." tone="dark">
                <div>
                  <h2 className="text-xl font-extrabold tracking-tight text-ink-950">Welcome back</h2>
                  <p className="mt-1 text-sm text-slate-600">Sign in to your workspace.</p>
                </div>
                <input type="hidden" name="next" value={next} />
                <Field label="Email" name="email" type="email" placeholder="you@example.com" autoComplete="email" defaultValue={value("email")} autoFocus={!value("email")} />
                <PasswordField label="Password" autoComplete="current-password" />
                <details className="text-sm" open={Boolean(value("workspace_slug")) || undefined}>
                  <summary className="font-semibold text-slate-600">Using this email in more than one workspace?</summary>
                  <div className="mt-3">
                    <Field label="Workspace short name" name="workspace_slug" placeholder="support-team" required={false}
                      defaultValue={value("workspace_slug")} hint="Leave empty if you only have one workspace." />
                  </div>
                </details>
              </AuthForm>
            ) : (
              <AuthForm action="/auth/register" idleLabel="Create account" pendingLabel="Creating your workspace..." tone="cyan">
                <div>
                  <h2 className="text-xl font-extrabold tracking-tight text-ink-950">Create your workspace</h2>
                  <p className="mt-1 text-sm text-slate-600">Free, no email confirmation. Takes a few seconds.</p>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Your name" name="name" placeholder="Alex Kim" autoComplete="name" defaultValue={value("name")} autoFocus={!value("name")} />
                  <Field label="Email" name="email" type="email" placeholder="you@example.com" autoComplete="email" defaultValue={value("email")} />
                </div>
                <Field label="Workspace name" name="workspace_name" placeholder="Support team" autoComplete="organization"
                  defaultValue={value("workspace_name")} hint="Usually your team or app." />
                <PasswordField label="Password" autoComplete="new-password" placeholder="At least 8 characters" />
                <details className="text-sm" open={Boolean(value("workspace_slug")) || undefined}>
                  <summary className="font-semibold text-slate-600">Choose the workspace short name yourself</summary>
                  <div className="mt-3">
                    <Field label="Workspace short name" name="workspace_slug" placeholder="support-team" required={false}
                      defaultValue={value("workspace_slug")} hint="Lowercase letters, numbers and dashes. Leave empty and we’ll make one." />
                  </div>
                </details>
              </AuthForm>
            )}

            <div className="flex items-center gap-3 text-xs font-semibold text-slate-400" aria-hidden="true">
              <span className="h-px flex-1 bg-line" /> or <span className="h-px flex-1 bg-line" />
            </div>

            <AuthForm action="/auth/demo" idleLabel="Try the demo, no sign-up" pendingLabel="Setting up your demo workspace..." tone="ghost">
              <p className="text-center text-xs leading-5 text-slate-500">
                Opens a private workspace filled with example data. Nothing to type, nothing shared with other visitors.
              </p>
            </AuthForm>
          </div>
        </div>
      </section>
    </div>
  );
}
