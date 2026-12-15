import type { Metadata } from "next";
import Link from "next/link";

import { ApiUnavailable } from "@/components/api-unavailable";
import { ApiKeyCreator } from "@/components/api-key-creator";
import { LocalTime } from "@/components/local-time";
import { PageHeader } from "@/components/ui";
import { getEvaluationCapabilities, listApiKeys, listProviders, listRedactionPolicies, listWorkspaces } from "@/lib/api";

export const metadata: Metadata = { title: "API keys" };

export default async function SettingsPage() {
  let workspaces;
  let apiKeys;
  let providers;
  let policies;
  let capabilities;
  try {
    [workspaces, apiKeys, providers, policies, capabilities] = await Promise.all([
      listWorkspaces(),
      listApiKeys(),
      listProviders(),
      listRedactionPolicies(),
      getEvaluationCapabilities()
    ]);
  } catch (error) {
    return <ApiUnavailable title="API keys can’t reach the AgentGuard API" detail={error instanceof Error ? error.message : String(error)} />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="API keys"
        description="Your app uses an API key to send runs to this workspace through the Python SDK. Signing in here is only for people."
        actions={<Link className="btn-secondary" href="/docs">SDK quickstart</Link>}
      />

      <ApiKeyCreator workspaces={workspaces} apiKeys={apiKeys} />

      <section className="card divide-y divide-line">
        <Row title="Answer judging">
          {capabilities.ai_judges_enabled ? (
            <>Answer meaning is judged by <span className="font-mono">{capabilities.judge_model}</span>, alongside rule-based checks.</>
          ) : (
            <>Rule-based checks only (answer content, sources, tools, errors, latency). Answer meaning isn’t judged because no AI judge is connected to this deployment.</>
          )}
        </Row>
        {workspaces.map((workspace) => (
          <Row key={workspace.id} title="Workspace">
            <span className="font-semibold text-ink-950">{workspace.name}</span>{" "}
            <span className="font-mono text-xs text-slate-500">{workspace.slug}</span>
            <span className="text-slate-500"> · created <LocalTime value={workspace.created_at} mode="relative" /></span>
          </Row>
        ))}
        {providers.length ? (
          <Row title="Model providers">
            <ul className="space-y-1">
              {providers.map((provider) => (
                <li key={provider.id}>
                  {provider.provider} / {provider.name} · {provider.default_model ?? "no default model"} · {provider.is_enabled ? "on" : "off"}
                </li>
              ))}
            </ul>
          </Row>
        ) : null}
        {policies.length ? (
          <Row title="Redaction">
            <ul className="space-y-1">
              {policies.map((policy) => (
                <li key={policy.id}>
                  {policy.name} · {policy.mode} · {policy.is_enabled ? "on" : "off"}
                </li>
              ))}
            </ul>
          </Row>
        ) : null}
      </section>
    </div>
  );
}

function Row({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1 px-6 py-4 text-sm leading-6 text-slate-700 sm:grid-cols-[10rem_1fr] sm:gap-4">
      <div className="font-bold text-ink-950">{title}</div>
      <div>{children}</div>
    </div>
  );
}
