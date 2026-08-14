import { describe, expect, it } from "vitest";
import {
  deleteNode,
  exportDocument,
  parseSeqSeeDocument,
  renameNode,
  stringifyDocument,
  validateSeqSee,
} from "../src/seqsee/document";
import { createSampleChart } from "../src/seqsee/sample";
import type { EditorPage, SeqSeeChart } from "../src/seqsee/types";

function page(chart: SeqSeeChart): EditorPage {
  return { editorId: crypto.randomUUID(), chart };
}

describe("SeqSee document compatibility", () => {
  it("exports a valid single chart", () => {
    const document = exportDocument([page(createSampleChart())]);
    const validation = validateSeqSee(document);

    expect(validation).toEqual({ valid: true, errors: [] });
    expect(document).not.toHaveProperty("charts");
    expect(document).toHaveProperty("$schema");
  });

  it("exports multiple pages as an embedded collection", () => {
    const document = exportDocument([
      page(createSampleChart()),
      page(createSampleChart()),
    ]);

    expect(validateSeqSee(document).valid).toBe(true);
    expect(document).toHaveProperty("charts");
    expect("charts" in document && document.charts).toHaveLength(2);
  });

  it("imports upstream's minimal single-node shape", () => {
    const source = JSON.stringify({
      nodes: { "1": { x: 0, y: 0, label: "1" } },
    });
    const parsed = parseSeqSeeDocument(source);

    expect(parsed.validation.valid).toBe(true);
    expect(parsed.pages).toHaveLength(1);
    expect(parsed.pages[0].chart.nodes?.["1"].label).toBe("1");
  });

  it("rejects collections with unresolved file references", () => {
    const parsed = parseSeqSeeDocument(
      JSON.stringify({ charts: ["Adams-E2.json", "Adams-E3.json"] }),
    );

    expect(parsed.validation.valid).toBe(false);
    expect(parsed.validation.errors[0]).toContain("external files");
  });

  it("renames nodes without breaking target edges", () => {
    const chart = createSampleChart();
    const renamed = renameNode(chart, "alpha", "a_1");

    expect(renamed.nodes?.alpha).toBeUndefined();
    expect(renamed.nodes?.a_1).toBeDefined();
    expect(renamed.edges?.[0].source).toBe("a_1");
  });

  it("deletes all incident edges with a node", () => {
    const chart = deleteNode(createSampleChart(), "beta");

    expect(chart.nodes?.beta).toBeUndefined();
    expect(chart.edges).toHaveLength(0);
  });

  it("serializes deterministically regardless of object insertion order", () => {
    const left = stringifyDocument({
      edges: [],
      nodes: { b: { x: 1, y: 1 }, a: { x: 0, y: 0 } },
    });
    const right = stringifyDocument({
      nodes: { a: { y: 0, x: 0 }, b: { y: 1, x: 1 } },
      edges: [],
    });

    expect(left).toBe(right);
  });
});
