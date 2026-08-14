import Ajv, { type ErrorObject } from "ajv";
import inputSchema from "./input_schema.json";
import type {
  EditorPage,
  SeqSeeAttribute,
  SeqSeeAttributeObject,
  SeqSeeChart,
  SeqSeeDocument,
  SeqSeeEdge,
  SeqSeeNode,
  ValidationResult,
} from "./types";

export const SEQSEE_SCHEMA_URL =
  "https://raw.githubusercontent.com/JoeyBF/SeqSee/refs/tags/v0.3.1/seqsee/input_schema.json";

const ajv = new Ajv({
  allErrors: true,
  strict: false,
  validateSchema: false,
});
const validateDocument = ajv.compile(inputSchema);

export function chartTitle(chart: SeqSeeChart, index = 0): string {
  const metadata = chart.header?.metadata;
  return (
    metadata?.displaytitle ||
    metadata?.title ||
    metadata?.htmltitle ||
    `E_${index + 2}`
  );
}

export function getRange(
  chart: SeqSeeChart,
  axis: "width" | "height",
): { min: number; max: number } {
  const range = chart.header?.chart?.[axis];
  return {
    min: range?.min ?? 0,
    max: range?.max ?? 8,
  };
}

export function nextNodeId(nodes: Record<string, SeqSeeNode> = {}): string {
  let index = Object.keys(nodes).length + 1;
  while (`n${index}` in nodes) index += 1;
  return `n${index}`;
}

export function directAttributes(
  attributes: SeqSeeAttribute[] | undefined,
): SeqSeeAttributeObject {
  return (attributes ?? []).reduce<SeqSeeAttributeObject>((result, item) => {
    if (typeof item === "object") Object.assign(result, item);
    return result;
  }, {});
}

export function withDirectAttributes(
  attributes: SeqSeeAttribute[] | undefined,
  patch: SeqSeeAttributeObject,
): SeqSeeAttribute[] {
  const aliases = (attributes ?? []).filter((item) => typeof item === "string");
  const current = directAttributes(attributes);
  const next = Object.fromEntries(
    Object.entries({ ...current, ...patch }).filter(
      ([, value]) => value !== undefined && value !== "",
    ),
  ) as SeqSeeAttributeObject;
  return Object.keys(next).length ? [...aliases, next] : aliases;
}

export function deleteNode(chart: SeqSeeChart, nodeId: string): SeqSeeChart {
  const nodes = { ...(chart.nodes ?? {}) };
  delete nodes[nodeId];
  const edges = (chart.edges ?? []).filter(
    (edge) => edge.source !== nodeId && edge.target !== nodeId,
  );
  return { ...chart, nodes, edges };
}

export function renameNode(
  chart: SeqSeeChart,
  previousId: string,
  nextId: string,
): SeqSeeChart {
  const cleanId = nextId.trim();
  if (
    !cleanId ||
    cleanId === previousId ||
    (chart.nodes ?? {})[cleanId]
  ) {
    return chart;
  }
  const nodes = Object.fromEntries(
    Object.entries(chart.nodes ?? {}).map(([id, node]) => [
      id === previousId ? cleanId : id,
      node,
    ]),
  );
  const edges = (chart.edges ?? []).map((edge) => ({
    ...edge,
    source: edge.source === previousId ? cleanId : edge.source,
    target: edge.target === previousId ? cleanId : edge.target,
  }));
  return { ...chart, nodes, edges };
}

export function exportDocument(pages: EditorPage[]): SeqSeeDocument {
  const charts = pages.map(({ chart }) => removeEmpty(chart));
  if (charts.length === 1) {
    return { $schema: SEQSEE_SCHEMA_URL, ...charts[0] };
  }
  return {
    $schema: SEQSEE_SCHEMA_URL,
    header: {
      metadata: {
        title: charts[0]?.header?.metadata?.title ?? "Spectral sequence",
      },
    },
    charts,
  };
}

function removeEmpty<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map(removeEmpty) as T;
  }
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .filter(([, entry]) => entry !== undefined)
        .map(([key, entry]) => [key, removeEmpty(entry)]),
    ) as T;
  }
  return value;
}

function sorted(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(sorted);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .sort(([left], [right]) => left.localeCompare(right))
        .map(([key, item]) => [key, sorted(item)]),
    );
  }
  return value;
}

export function stringifyDocument(document: SeqSeeDocument): string {
  return `${JSON.stringify(sorted(document), null, 2)}\n`;
}

function describeError(error: ErrorObject): string {
  const path = error.instancePath || "document";
  if (error.keyword === "required") {
    const missing = (error.params as { missingProperty?: string }).missingProperty;
    return `${path} is missing ${missing ?? "a required field"}`;
  }
  return `${path} ${error.message ?? "is invalid"}`;
}

export function validateSeqSee(document: SeqSeeDocument): ValidationResult {
  const valid = validateDocument(document);
  const errors = valid
    ? []
    : Array.from(new Set((validateDocument.errors ?? []).map(describeError)));
  return { valid: Boolean(valid), errors };
}

export function parseSeqSeeDocument(source: string): {
  pages: EditorPage[];
  validation: ValidationResult;
} {
  const document = JSON.parse(source) as SeqSeeDocument;
  const validation = validateSeqSee(document);
  if (!validation.valid) return { pages: [], validation };

  if ("charts" in document) {
    if (document.charts.some((chart) => typeof chart === "string")) {
      return {
        pages: [],
        validation: {
          valid: false,
          errors: [
            "This collection references external files. Import a collection with embedded chart objects.",
          ],
        },
      };
    }
    return {
      validation,
      pages: (document.charts as SeqSeeChart[]).map((chart, index) => ({
        editorId: crypto.randomUUID(),
        chart: { ...chart, $schema: undefined },
        index,
      })),
    };
  }

  const { $schema: _schema, ...chart } = document;
  return {
    validation,
    pages: [{ editorId: crypto.randomUUID(), chart }],
  };
}

export function edgeEndpoint(
  edge: SeqSeeEdge,
  nodes: Record<string, SeqSeeNode>,
): { x: number; y: number } | undefined {
  if (edge.target && nodes[edge.target]) {
    const target = nodes[edge.target];
    return {
      x: target.x ?? target.absoluteX ?? 0,
      y: target.y ?? target.absoluteY ?? 0,
    };
  }
  const source = nodes[edge.source];
  if (!source || !edge.offset) return undefined;
  return {
    x: (source.x ?? source.absoluteX ?? 0) + edge.offset.x,
    y: (source.y ?? source.absoluteY ?? 0) + edge.offset.y,
  };
}
