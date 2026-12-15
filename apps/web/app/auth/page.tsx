import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { AuthForm } from "@/components/auth-form";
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
  hint
}: {
  label: string;
  name: string;
  type?: string;
  placeholder?: string;
  autoComplete?: string;
  defaultValue?: string;
  required?: boolean;
  hint?: string;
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
        minLength={type === "password" && autoComplete === "new-password" ? 8 : undefined}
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

  return (
    <div className="grid items-start gap-12 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16 lg:py-6">
      <section className="order-2 lg:order-1">
        <h1 className="text-[2.1rem] font-extrabold leading-[1.1] tracking-tight text-ink-950 sm:text-5xl">
          Ship AI changes without guessing what broke.
        </h1>
        <p className="mt-5 max-w-lg text-base leading-7 text-slate-600">
          Change a prompt, model, or retriever and some answers get better while others quietly get worse. AgentGuard
          reruns the same scenarios on both versions and tells you exactly which ones regressed, and where in your app.
        </p>

        <figure className="mt-9 max-w-lg rounded-2xl border border-line bg-white p-5 shadow-lift" aria-label="Example release decision">
          <div className="flex items-center justify-between">
            <span className="pill bg-red-50 text-red-800 ring-1 ring-red-200">
              <span className="h-2 w-2 rounded-full bg-red-500" /> Blocked
            </span>
            <span className="font-mono text-xs text-slate-500">prod-v1 → candidate-v2</span>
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
            <span>Pass rate looks better overall: 83% → 90%</span>
          </figcaption>
        </figure>
        <p className="mt-3 max-w-lg text-sm text-slate-500">
          The average improved, but two answers that used to be right are now wrong. That’s the kind of change AgentGuard catches.
        </p>
      </section>

      <section className="order-1 lg:order-2">
        <div className="card p-6 sm:p-8">
          <div className="grid grid-cols-2 rounded-xl bg-slate-100 p-1 text-sm font-semibold" role="tablist" aria-label="Account">
            <Link
              role="tab"
              aria-selected={mode === "register"}
              className={`rounded-lg px-3 py-2 text-center transition ${mode === "register" ? "bg-white text-ink-950 shadow-sm" : "text-slate-500 hover:text-ink-950"}`}
              href={`/auth?mode=register${next !== "/" ? `&next=${encodeURIComponent(next)}` : ""}`}
            >
              Create account
            </Link>
            <Link
              role="tab"
              aria-selected={mode === "login"}
              className={`rounded-lg px-3 py-2 text-center transition ${mode === "login" ? "bg-white text-ink-950 shadow-sm" : "text-slate-500 hover:text-ink-950"}`}
              href={`/auth?mode=login${next !== "/" ? `&next=${encodeURIComponent(next)}` : ""}`}
            >
              Sign in
            </Link>
          </div>

          <div className="mt-7">
            {error ? <div className="mb-5"><Notice>{error}</Notice></div> : null}

            {mode === "login" ? (
              <AuthForm action="/auth/login" idleLabel="Sign in" pendingLabel="Signing in..." tone="dark">
                <h2 className="text-xl font-extrabold tracking-tight text-ink-950">Welcome back</h2>
                <input type="hidden" name="next" value={next} />
                <Field label="Email" name="email" type="email" placeholder="you@example.com" autoComplete="email" defaultValue={value("email")} />
                <Field label="Password" name="password" type="password" autoComplete="current-password" />
                <details className="text-sm" open={Boolean(value("workspace_slug")) || undefined}>
                  <summary className="font-semibold text-slate-600">Belong to more than one workspace?</summary>
                  <div className="mt-3">
                    <Field
                      label="Workspace short name"
                      name="workspace_slug"
                      placeholder="research-agent"
                      required={false}
                      defaultValue={value("workspace_slug")}
                      hint="Only needed if this email is used in several workspaces."
                    />
                  </div>
                </details>
              </AuthForm>
            ) : (
              <AuthForm action="/auth/register" idleLabel="Create account" pendingLabel="Creating your workspace..." tone="cyan">
                <div>
                  <h2 className="text-xl font-extrabold tracking-tight text-ink-950">Create your workspace</h2>
                  <p className="mt-1 text-sm text-slate-600">Free. Takes a few seconds. You can load example data right after.</p>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Your name" name="name" placeholder="Alex Kim" autoComplete="name" defaultValue={value("name")} />
                  <Field label="Email" name="email" type="email" placeholder="you@example.com" autoComplete="email" defaultValue={value("email")} />
                </div>
                <Field
                  label="Workspace name"
                  name="workspace_name"
                  placeholder="Support team"
                  autoComplete="organization"
                  defaultValue={value("workspace_name")}
                  hint="Usually your team or app. You can create projects inside it."
                />
                <Field
                  label="Password"
                  name="password"
                  type="password"
                  placeholder="At least 8 characters"
                  autoComplete="new-password"
                />
                <details className="text-sm" open={Boolean(value("workspace_slug")) || undefined}>
                  <summary className="font-semibold text-slate-600">Choose the workspace short name yourself</summary>
                  <div className="mt-3">
                    <Field
                      label="Workspace short name"
                      name="workspace_slug"
                      placeholder="support-team"
                      required={false}
                      defaultValue={value("workspace_slug")}
                      hint="Lowercase letters, numbers and dashes. Leave empty to create it from the workspace name."
                    />
                  </div>
                </details>
              </AuthForm>
            )}
          </div>
        </div>
        <p className="mt-4 text-center text-sm text-slate-500">
          Just looking? Take the <Link href="/tutorial" className="link">guided tour</Link> or read the <Link href="/docs" className="link">docs</Link>.
        </p>
      </section>
    </div>
  );
}
