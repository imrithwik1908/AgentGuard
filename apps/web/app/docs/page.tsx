import type { Metadata } from "next";
import Link from "next/link";

import { CodeBlock } from "@/components/code-block";

export const metadata: Metadata = { title: "Docs" };

const REPO = "https://github.com/imrithwik1908/AgentGuard";

const install = `python -m pip install "agentguard-reliability @ git+${REPO}.git#subdirectory=packages/python-sdk"`;

const envSetup = `export AGENTGUARD_API_KEY="ag_..."   # from the API keys page`;

const sdkExample = `import os

from agentguard import AgentGuard
from agentguard.integrations.openai import instrument_openai
from openai import OpenAI

ag = AgentGuard(
    base_url="https://agentguard-api-7evp.onrender.com",
    project="support-agent",      # the project's short name
    version="candidate-v2",       # the version label you registered
    api_key=os.environ["AGENTGUARD_API_KEY"],
)

llm = instrument_openai(OpenAI(), agentguard=ag)   # records every model call

@ag.trace_run("answer-question", input_arg="question")   # one run per call
def answer(question: str) -> str:
    with ag.retrieval("retrieve-policy", query={"question": question}) as span:
        docs = retrieve(question)
        span.set_output({"documents": [{"id": doc.id, "score": doc.score} for doc in docs]})

    response = llm.chat.completions.create(
        model="gpt-4o-mini",
        messages=[
            {"role": "system", "content": "Answer only from the supplied policy context."},
            {"role": "user", "content": question},
        ],
    )
    return response.choices[0].message.content`;

const workflow = [
  ["Connect your app", "The SDK records each run of your app: the question, every retrieval, model and tool call, and the answer."],
  ["Define scenarios", "A test suite lists the questions your app must keep handling well, and what a good answer includes."],
  ["Compare versions", "AgentGuard runs every scenario on the trusted baseline and the new candidate and grades both."],
  ["Investigate", "Each scenario that got worse links to the exact run, with the evidence side by side."],
  ["Decide", "A release policy turns the paired results into ship, review, or don’t ship, with the reasons."]
];

const sections = [
  ["Quickstart", "#quickstart"],
  ["How it works", "#workflow"],
  ["SDK reference", "#sdk"],
  ["More docs", "#reference"]
];

export default function DocsPage() {
  return (
    <div className="grid gap-10 lg:grid-cols-[13rem_minmax(0,1fr)]">
      <nav aria-label="On this page" className="hidden lg:block">
        <div className="sticky top-8 space-y-1 text-sm">
          <div className="px-3 pb-1 text-xs font-semibold text-slate-400">On this page</div>
          {sections.map(([label, href]) => (
            <a key={href} className="block rounded-lg px-3 py-1.5 font-semibold text-slate-600 hover:bg-white hover:text-ink-950" href={href}>
              {label}
            </a>
          ))}
        </div>
      </nav>

      <div className="min-w-0 space-y-14">
        <header>
          <h1 className="text-[2rem] font-extrabold leading-tight tracking-tight text-ink-950 sm:text-[2.5rem]">AgentGuard docs</h1>
          <p className="mt-3 max-w-2xl text-[15px] leading-7 text-slate-600">
            Connect a Python AI app in about ten lines, then compare any two versions of it scenario by scenario.
          </p>
        </header>

        <section id="quickstart" className="scroll-mt-8">
          <h2 className="text-2xl font-extrabold tracking-tight text-ink-950">Quickstart</h2>
          <ol className="mt-6 space-y-8">
            <Step n={1} title="Install the SDK">
              <CodeBlock code={install} label="shell" wrap />
            </Step>
            <Step n={2} title="Create an API key">
              <p>
                In the app, open <Link href="/settings" className="link">API keys</Link>, create a key, and set it in your environment:
              </p>
              <CodeBlock code={envSetup} label="shell" />
            </Step>
            <Step n={3} title="Register your project and two versions">
              <p>
                In <Link href="/projects" className="link">Projects &amp; versions</Link>, add your app and register the version you run today
                (for example <code className="font-mono text-[13px]">prod-v1</code>) and the one you want to try.
              </p>
            </Step>
            <Step n={4} title="Wrap the function that answers a request">
              <p>Runs show up on the Runs page as soon as this function is called. Telemetry errors never crash your app.</p>
              <CodeBlock code={sdkExample} />
            </Step>
            <Step n={5} title="Run a test suite on both versions">
              <p>
                Import your scenarios on <Link href="/datasets" className="link">Test suites</Link>, choose the baseline and the candidate,
                and select <b>Compare versions</b>. The release decision opens when grading finishes.
              </p>
            </Step>
          </ol>
        </section>

        <section id="workflow" className="scroll-mt-8">
          <h2 className="text-2xl font-extrabold tracking-tight text-ink-950">How it works</h2>
          <ol className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
            {workflow.map(([title, body], index) => (
              <li key={title} className="card p-4">
                <div className="font-mono text-xs font-semibold text-accent-700">{index + 1}</div>
                <div className="mt-1 text-sm font-bold text-ink-950">{title}</div>
                <p className="mt-1 text-[13px] leading-5 text-slate-600">{body}</p>
              </li>
            ))}
          </ol>
          <p className="mt-4 max-w-2xl text-sm leading-6 text-slate-600">
            The decision always comes from stored, paired results. Averages are shown for context, but a single scenario that
            used to pass and now fails is what blocks a release.
          </p>
        </section>

        <section id="sdk" className="scroll-mt-8">
          <h2 className="text-2xl font-extrabold tracking-tight text-ink-950">SDK reference</h2>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600">
            Start with the run decorator and the OpenAI integration. Add retrieval and tool helpers where you want evidence about
            those steps.
          </p>
          <dl className="card mt-5 divide-y divide-line">
            {[
              ["AgentGuard(...)", "A client bound to one project and version."],
              ["@ag.trace_run(...)", "Records one complete run of a sync or async function."],
              ["instrument_openai(...)", "Records OpenAI-compatible chat calls: model, timing, tokens, errors."],
              ["ag.retrieval(...)", "Records which documents were retrieved, with scores."],
              ["ag.tool(...)", "Records a tool call: name, arguments, output, timing, errors."],
              ["span.set_output(...)", "Stores a step’s output so you can inspect it later."],
              ["ag.trace(...) / trace.span(...)", "Low-level contexts for anything the helpers don’t cover."],
              ["raise_on_failure=False", "The default. If AgentGuard is unreachable, your app logs a warning and keeps going."]
            ].map(([term, description]) => (
              <div key={term} className="grid gap-1 px-5 py-3 sm:grid-cols-[15rem_1fr] sm:gap-4">
                <dt className="font-mono text-[13px] font-semibold text-ink-950">{term}</dt>
                <dd className="text-sm leading-6 text-slate-600">{description}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section id="reference" className="scroll-mt-8">
          <h2 className="text-2xl font-extrabold tracking-tight text-ink-950">More docs</h2>
          <p className="mt-2 text-sm text-slate-600">Full guides live in the repository.</p>
          <ul className="mt-5 grid gap-3 sm:grid-cols-2">
            {[
              ["Getting started", "docs/getting-started.md", "From an empty workspace to a release decision."],
              ["Core concepts", "docs/concepts.md", "Runs, steps, scenarios, checks, and pairing."],
              ["Python SDK", "docs/sdk.md", "Every helper and option."],
              ["API reference", "docs/api-reference.md", "REST endpoints for CI and scripts."],
              ["Configuration", "docs/configuration.md", "Environment variables for self-hosting."],
              ["Troubleshooting", "docs/troubleshooting.md", "Common problems and fixes."]
            ].map(([title, path, description]) => (
              <li key={path}>
                <a href={`${REPO}/blob/main/${path}`} className="card block p-4 transition hover:border-accent-300" target="_blank" rel="noreferrer">
                  <div className="text-sm font-bold text-ink-950">{title}</div>
                  <div className="mt-0.5 text-xs text-slate-500">{description}</div>
                </a>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <li className="grid grid-cols-[2rem_minmax(0,1fr)] gap-4">
      <span className="grid h-8 w-8 place-items-center rounded-full bg-accent-600 text-sm font-bold text-white" aria-hidden="true">{n}</span>
      <div className="min-w-0 space-y-3 pt-1 text-sm leading-6 text-slate-700">
        <h3 className="text-base font-bold text-ink-950">{title}</h3>
        {children}
      </div>
    </li>
  );
}
