/**
 * Parse a pasted test suite. Accepts either a JSON array of cases (the format of
 * the example apps’ test_cases.json files) or an object with { name, description, cases }.
 */
export interface ParsedSuite {
  name?: string;
  description?: string;
  cases: Array<{
    name: string;
    input: Record<string, unknown>;
    expected_substring?: string;
    expected_output?: unknown;
    metadata: Record<string, unknown>;
  }>;
}

const METADATA_KEYS = [
  "required_sources",
  "expected_document_ids",
  "expected_tool",
  "expected_tools",
  "forbidden_tools",
  "latency_budget_ms",
  "semantic_requirement",
  "required_keywords",
  "json_schema"
];

function slugCase(value: string, index: number): string {
  const slug = value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80);
  return slug || `case-${index + 1}`;
}

export function parseSuite(text: string): ParsedSuite {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch (error) {
    throw new Error(`That isn’t valid JSON: ${error instanceof Error ? error.message : String(error)}`);
  }
  const root = Array.isArray(data) ? { cases: data } : (data as Record<string, unknown>);
  if (!root || typeof root !== "object" || !Array.isArray(root.cases)) {
    throw new Error("Paste a JSON list of cases, or an object with a \"cases\" list.");
  }
  if (!root.cases.length) throw new Error("The suite has no cases.");
  if (root.cases.length > 500) throw new Error("Import at most 500 cases at a time.");

  const cases = root.cases.map((raw, index) => {
    if (!raw || typeof raw !== "object") throw new Error(`Case ${index + 1} is not an object.`);
    const item = raw as Record<string, unknown>;
    const input =
      item.input && typeof item.input === "object" && !Array.isArray(item.input)
        ? (item.input as Record<string, unknown>)
        : typeof item.question === "string"
          ? { question: item.question }
          : null;
    if (!input) throw new Error(`Case ${index + 1} needs a "question" or an "input" object.`);

    const metadata: Record<string, unknown> = {};
    for (const key of METADATA_KEYS) if (item[key] !== undefined) metadata[key] = item[key];
    if (item.metadata && typeof item.metadata === "object") Object.assign(metadata, item.metadata);
    const requiredDocument = item.required_document ?? item.required_documents;
    if (requiredDocument && !metadata.required_sources) {
      metadata.required_sources = Array.isArray(requiredDocument) ? requiredDocument : [requiredDocument];
    }

    const expected_substring = typeof item.expected_substring === "string" ? item.expected_substring : undefined;
    const hasExpectation =
      expected_substring ||
      item.expected_output !== undefined ||
      ["required_sources", "expected_document_ids", "expected_tool", "expected_tools", "forbidden_tools", "semantic_requirement", "json_schema"].some(
        (key) => metadata[key]
      );
    if (!hasExpectation) {
      throw new Error(
        `Case ${index + 1} has nothing to check. Add "expected_substring", "required_document", "expected_tool", or another expectation.`
      );
    }

    const label = typeof item.name === "string" ? item.name : typeof input.question === "string" ? input.question : "";
    return {
      name: slugCase(label, index),
      input,
      expected_substring,
      expected_output: item.expected_output,
      metadata
    };
  });

  return {
    name: typeof root.name === "string" ? root.name : undefined,
    description: typeof root.description === "string" ? root.description : undefined,
    cases
  };
}
