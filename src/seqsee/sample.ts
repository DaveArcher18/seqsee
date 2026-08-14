import type { EditorPage, SeqSeeChart } from "./types";

export function createSampleChart(): SeqSeeChart {
  return {
    header: {
      metadata: {
        htmltitle: "A small spectral sequence",
        displaytitle: "E_2",
        title: "A small spectral sequence",
      },
      chart: {
        width: { min: 0, max: 8 },
        height: { min: 0, max: 6 },
        scale: 60,
      },
      aliases: {
        colors: {
          ink: "#183f3a",
          differential: "#d6654f",
        },
        attributes: {
          defaultNode: [{ color: "ink" }],
          defaultEdge: [{ color: "differential", thickness: 0.02 }],
        },
      },
    },
    nodes: {
      unit: { x: 0, y: 0, label: "\\mathbb{Z}" },
      alpha: { x: 1, y: 2, label: "\\mathbb{Z}/2" },
      beta: { x: 3, y: 1, label: "\\mathbb{Z}/2" },
      gamma: { x: 5, y: 4, label: "\\mathbb{Z}" },
    },
    edges: [
      {
        source: "alpha",
        target: "beta",
        label: "d_2",
        attributes: [{ color: "#d6654f", thickness: 0.028 }],
      },
    ],
  };
}

export function createInitialPages(): EditorPage[] {
  return [{ editorId: crypto.randomUUID(), chart: createSampleChart() }];
}

export function createBlankChart(index: number): SeqSeeChart {
  return {
    header: {
      metadata: {
        htmltitle: `Spectral sequence E${index + 2}`,
        displaytitle: `E_${index + 2}`,
        title: "Spectral sequence",
      },
      chart: {
        width: { min: 0, max: 8 },
        height: { min: 0, max: 6 },
        scale: 60,
      },
    },
    nodes: {},
    edges: [],
  };
}
