"use client";

import { useActionState, useState } from "react";

import { createApiKeyAction, type CreateApiKeyState } from "@/app/settings/actions";
import type { ApiKey, Workspace } from "@/lib/types";

import { LocalTime } from "./local-time";

const initialState: CreateApiKeyState = { status: "idle" };

export function ApiKeyCreator({ workspaces, apiKeys }: { workspaces: Workspace[]; apiKeys: ApiKey[] }) {
  const [state, formAction, pending] = useActionState(createApiKeyAction, initialState);
  const [copied, setCopied] = useState<string | null>(null);

  async function copy(text: string, what: string) {
    await navigator.clipboard.writeText(text);
    setCopied(what);
    window.setTimeout(() => setCopied(null), 1800);
  }

  const envLine = state.apiKey ? `export AGENTGUARD_API_KEY="${state.apiKey}"` : "";

  return (
    <section className="card p-6">
      <h2 className="section-title">Create a key</h2>
      <p className="section-lede">Name it after where it will live, so you can tell keys apart later.</p>

      <form action={formAction} className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-end">
        {workspaces.length > 1 ? (
          <label className="sm:w-56">
            <span className="field-label mb-1.5">Workspace</span>
            <select className="select" name="workspace_id" required>
              {workspaces.map((workspace) => (
                <option key={workspace.id} value={workspace.id}>{workspace.name}</option>
              ))}
            </select>
          </label>
        ) : (
          <input type="hidden" name="workspace_id" value={workspaces[0]?.id ?? ""} />
        )}
        <label className="flex-1">
          <span className="field-label mb-1.5">Key name</span>
          <input className="input" name="name" placeholder="Laptop, staging server, CI" required />
        </label>
        <button className="btn-dark sm:mb-0.5" disabled={pending || workspaces.length === 0}>
          {pending ? "Creating…" : "Create key"}
        </button>
      </form>

      {state.status === "error" ? (
        <div role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900">{state.message}</div>
      ) : null}

      {state.status === "created" && state.apiKey ? (
        <div role="status" className="mt-5 rounded-xl border border-emerald-200 bg-emerald-50 p-4">
          <div className="text-sm font-bold text-emerald-950">Copy this key now. It won’t be shown again.</div>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <input
              readOnly
              aria-label="New API key"
              value={state.apiKey}
              onFocus={(event) => event.currentTarget.select()}
              className="input min-w-0 flex-1 font-mono text-xs"
            />
            <button type="button" className="btn-primary" onClick={() => copy(state.apiKey!, "key")}>
              {copied === "key" ? "Copied" : "Copy key"}
            </button>
          </div>
          <div className="mt-3 text-xs text-emerald-900">Or set it as an environment variable:</div>
          <div className="mt-1.5 flex items-start gap-2">
            <code className="min-w-0 flex-1 overflow-x-auto whitespace-nowrap rounded-lg bg-ink-950 px-3 py-2 font-mono text-xs text-slate-100">{envLine}</code>
            <button type="button" className="btn-secondary btn-sm" onClick={() => copy(envLine, "env")}>
              {copied === "env" ? "Copied" : "Copy"}
            </button>
          </div>
        </div>
      ) : null}

      <div className="mt-7">
        <h3 className="text-sm font-bold text-ink-950">Your keys</h3>
        {apiKeys.length === 0 ? (
          <p className="mt-2 text-sm text-slate-500">No keys yet.</p>
        ) : (
          <ul className="mt-2 divide-y divide-line">
            {apiKeys.map((key) => (
              <li key={key.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
                <div>
                  <div className="text-sm font-semibold text-ink-950">{key.name}</div>
                  <div className="mt-0.5 font-mono text-xs text-slate-500">{key.prefix}…</div>
                </div>
                <div className="flex items-center gap-3 text-xs text-slate-500">
                  {key.last_used_at ? (
                    <span>Last used <LocalTime value={key.last_used_at} mode="relative" /></span>
                  ) : (
                    <span>Never used</span>
                  )}
                  <span className={`pill ${key.is_active ? "bg-emerald-50 text-emerald-800" : "bg-slate-100 text-slate-600"}`}>
                    {key.is_active ? "Active" : "Inactive"}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
