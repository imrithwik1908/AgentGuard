import { describe, expect, it } from "vitest";

import { parseSuite } from "@/lib/suite-import";

describe("parseSuite", () => {
  it("accepts the example test_cases.json format", () => {
    const suite = parseSuite(
      JSON.stringify([
        {
          name: "opened-laptop-after-45-days",
          question: "Can I return an opened laptop after 45 days?",
          expected_substring: "should not promise a refund",
          required_document: "refund-laptop-opened"
        }
      ])
    );
    expect(suite.cases).toHaveLength(1);
    expect(suite.cases[0].input).toEqual({ question: "Can I return an opened laptop after 45 days?" });
    expect(suite.cases[0].metadata.required_sources).toEqual(["refund-laptop-opened"]);
  });

  it("explains what is wrong with a case that checks nothing", () => {
    expect(() => parseSuite(JSON.stringify([{ question: "hi" }]))).toThrow(/nothing to check/);
  });

  it("rejects invalid JSON with a readable message", () => {
    expect(() => parseSuite("{not json")).toThrow(/valid JSON/);
  });
});
