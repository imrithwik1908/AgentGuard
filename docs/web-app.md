# Web App Guide

The web app answers one question: **I changed my AI app. Did anything get worse, and is it safe to ship?**

The sidebar follows that workflow:

| Group | Page | What it is for |
| --- | --- | --- |
| Decide | **Overview** | The current release decision for your newest pair of versions, and where to look first. |
| Decide | **Releases** | Compare any baseline with any candidate, scenario by scenario. |
| Test | **Test suites** | The scenarios your app must keep handling well. Import, run, and compare. |
| Test | **Check history** | Every graded check, grouped by the run it graded, failures first. |
| Investigate | **Runs** | Every recorded execution of your app, with its answer, checks, and steps. |
| Set up | **Projects & versions** | Your apps, and the versions of each you want to compare. |
| Set up | **API keys** | Keys the Python SDK uses to send runs to your workspace. |
| Learn | **Docs**, **Guided tour** | SDK quickstart and a five-step walkthrough. |

The fastest way to see every page filled in is **Load example workspace** on the Overview of a new
workspace. It adds a demo project with two versions, a three-scenario suite, and one real regression.

## Overview

A new workspace shows a getting-started checklist (project and versions, API key, test suite,
comparison) that ticks itself off as you go, next to the one-click example workspace.

Once two versions of a project have results, Overview shows:

- **The release gate**: the verdict (safe to ship, needs a closer look, or don't ship) and one bar
  showing how every paired scenario moved: got worse, missing evidence, unchanged, got better.
- **Start here**: the scenarios that changed, linked straight to the run to inspect.
- **What changed in the app**: settings that differ between the two versions.
- **How the candidate runs**: the components AgentGuard reconstructed from recorded steps, with the
  stage the first failing check points to highlighted.

## Projects & versions

A project is one AI app. A version is one build of it you want to compare, for example a new prompt,
model, or retriever setting. The project's **short name** and the **version label** are what the SDK
uses to tag runs:

```python
AgentGuard(project="support-agent", version="candidate-v2", ...)
```

When you register a version you can also record its retrieval top-k, prompt profile, and git commit,
so Releases can show what changed.

## API keys

Create one key per place your app runs (laptop, staging, CI). The full key is shown once, with a
ready-to-paste `export AGENTGUARD_API_KEY=...` line. This page also shows whether answer meaning is
judged by an AI model or only rule-based checks are active.

## Test suites

A test suite is a list of scenarios. Each scenario has the input your app receives and at least one
thing to check:

| Field | Check it enables |
| --- | --- |
| `expected_substring` / `expected_output` | Answer content |
| `required_document` / `required_sources` | The right source was retrieved |
| `expected_tool` / `expected_tools` | The right tool was called |
| `forbidden_tools` | A tool that must not be called |
| `latency_budget_ms` | The run finished in time |
| `semantic_requirement` | Answer meaning (needs an AI judge) |
| `json_schema` | Structured output is valid |

Ways to add a suite:

- **Import a test suite**: paste JSON. A list of cases in the format of the example apps'
  `test_cases.json` works as-is.
- **Add the starter suite**: three example scenarios, useful for a first run.
- The REST API (`POST /api/v1/datasets`), see [API reference](api-reference.md).

To compare, pick a **baseline (trusted)** and a **candidate (new)** and select **Compare versions**.
A progress page shows the three stages (run every scenario on both versions, grade each answer,
build the decision) and opens the release comparison when it finishes.

## Releases

Pick a baseline and a candidate from the same project. The page shows, in order:

1. The release gate and the policy's reasons in plain language.
2. **Pass rate** for both versions. If one scenario got better and another got worse, the average
   can stay flat. The page points that out, because the decision looks at scenarios, not averages.
3. **What changed in the app**.
4. **Got worse**: each scenario with what was expected, what the candidate answered, and why it
   counts as worse. **Evidence side by side** opens the answers, sources, tools, every check, where
   in the app it happened, and how each check was scored.
5. Collapsed lists: failures that look alike, got better, unchanged, and missing evidence.

Result types:

- **Got worse**: a check that passed with the baseline fails with the candidate.
- **Got better**: the reverse.
- **Unchanged**: same results within tolerance.
- **Missing evidence**: one version has no result for the scenario. This is not a regression.

## Runs and run detail

Runs lists every execution. Filters (search, project, version, outcome, date range) apply as soon as
you change them.

A run page leads with three answers: did the app run (execution), did it behave (checks), and where to
look (the area of the first failing check). Then it shows the answer, the sources and tools it used,
the path the run took through your app, and every check with expected / observed / why. The full step
timeline and raw payloads are under **Every recorded step**.

## Check history

Every graded check, grouped by run, with runs that have failures first. Use **With failures** to see
only those. **What AgentGuard can check** lists every available check and whether it is rule-based
or uses an AI judge.

## A first session, start to finish

1. In **Projects & versions**, add your app and register `prod-v1` and `candidate-v2`.
2. In **API keys**, create a key and export it.
3. Wrap your app's request handler with the SDK ([quickstart](getting-started.md)).
4. In **Test suites**, import your scenarios.
5. Select **Compare versions**.
6. Read the verdict on **Releases**, open each scenario that got worse, and follow it to the run.
