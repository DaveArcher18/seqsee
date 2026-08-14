import {
  AlertCircle,
  ArrowUpRight,
  Braces,
  Check,
  ChevronRight,
  CircleDot,
  Clipboard,
  CopyPlus,
  Download,
  ExternalLink,
  FileJson,
  GitFork,
  GripVertical,
  Layers3,
  Minus,
  MousePointer2,
  Plus,
  Redo2,
  Trash2,
  Undo2,
  Upload,
  X,
  ZoomIn,
  ZoomOut,
  type LucideIcon,
} from "lucide-react";
import katex from "katex";
import {
  type ChangeEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from "react";
import {
  chartTitle,
  deleteNode,
  directAttributes,
  edgeEndpoint,
  exportDocument,
  getRange,
  nextNodeId,
  parseSeqSeeDocument,
  renameNode,
  stringifyDocument,
  validateSeqSee,
  withDirectAttributes,
} from "./seqsee/document";
import { createBlankChart, createInitialPages } from "./seqsee/sample";
import type {
  EditorPage,
  SeqSeeChart,
  SeqSeeEdge,
  SeqSeeNode,
} from "./seqsee/types";

const CELL = 76;
const PAD = 64;
const HISTORY_LIMIT = 80;

type Tool = "select" | "node" | "edge";
type Selection =
  | { kind: "node"; id: string }
  | { kind: "edge"; index: number }
  | null;

type HistoryState = {
  past: EditorPage[][];
  present: EditorPage[];
  future: EditorPage[][];
};

type HistoryAction =
  | { type: "commit"; value: EditorPage[] }
  | { type: "replace"; value: EditorPage[] }
  | { type: "undo" }
  | { type: "redo" };

type EdgeDraft = {
  source: string;
  pointerId: number;
  x: number;
  y: number;
};

type NodeDrag = {
  id: string;
  pointerId: number;
  x: number;
  y: number;
};

function historyReducer(
  state: HistoryState,
  action: HistoryAction,
): HistoryState {
  if (action.type === "commit") {
    if (action.value === state.present) return state;
    return {
      past: [...state.past, state.present].slice(-HISTORY_LIMIT),
      present: action.value,
      future: [],
    };
  }
  if (action.type === "replace") {
    return { past: [], present: action.value, future: [] };
  }
  if (action.type === "undo" && state.past.length) {
    return {
      past: state.past.slice(0, -1),
      present: state.past[state.past.length - 1],
      future: [state.present, ...state.future],
    };
  }
  if (action.type === "redo" && state.future.length) {
    return {
      past: [...state.past, state.present],
      present: state.future[0],
      future: state.future.slice(1),
    };
  }
  return state;
}

function loadInitialPages(): EditorPage[] {
  try {
    const saved = localStorage.getItem("seqsee-editor:document");
    if (!saved) return createInitialPages();
    const parsed = parseSeqSeeDocument(saved);
    return parsed.validation.valid && parsed.pages.length
      ? parsed.pages
      : createInitialPages();
  } catch {
    return createInitialPages();
  }
}

function renderMath(source: string): string {
  try {
    return katex.renderToString(source || "\\bullet", {
      throwOnError: false,
      displayMode: false,
      strict: false,
    });
  } catch {
    return source;
  }
}

function cloneChart(chart: SeqSeeChart): SeqSeeChart {
  return structuredClone(chart);
}

function getNodeCoordinates(node: SeqSeeNode): { x: number; y: number } {
  return {
    x: node.x ?? node.absoluteX ?? 0,
    y: node.y ?? node.absoluteY ?? 0,
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function positionOffset(position = 0): { x: number; y: number } {
  if (!position) return { x: 0, y: 0 };
  const angle = (position - 1) * (Math.PI / 3);
  return { x: Math.cos(angle) * 17, y: Math.sin(angle) * 17 };
}

function fieldNumber(value: string, fallback: number): number {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function ToolButton({
  icon: Icon,
  label,
  shortcut,
  active,
  disabled,
  onClick,
}: {
  icon: LucideIcon;
  label: string;
  shortcut?: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      className={`tool-button${active ? " is-active" : ""}`}
      type="button"
      aria-label={label}
      aria-pressed={active}
      title={`${label}${shortcut ? ` (${shortcut})` : ""}`}
      disabled={disabled}
      onClick={onClick}
    >
      <Icon size={19} strokeWidth={1.9} />
      <span>{label}</span>
      {shortcut && <kbd>{shortcut}</kbd>}
    </button>
  );
}

function InspectorSection({
  eyebrow,
  title,
  children,
}: {
  eyebrow: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="inspector-section">
      <div className="inspector-heading">
        <span>{eyebrow}</span>
        <h2>{title}</h2>
      </div>
      {children}
    </section>
  );
}

function Field({
  label,
  hint,
  children,
}: {
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <label className="field">
      <span className="field-label">
        {label}
        {hint && <small>{hint}</small>}
      </span>
      {children}
    </label>
  );
}

export function App() {
  const [history, dispatch] = useReducer(historyReducer, undefined, () => ({
    past: [],
    present: loadInitialPages(),
    future: [],
  }));
  const pages = history.present;
  const [activePageId, setActivePageId] = useState(pages[0].editorId);
  const [tool, setTool] = useState<Tool>("select");
  const [selection, setSelection] = useState<Selection>(null);
  const [zoom, setZoom] = useState(0.95);
  const [edgeDraft, setEdgeDraft] = useState<EdgeDraft | null>(null);
  const [nodeDrag, setNodeDrag] = useState<NodeDrag | null>(null);
  const [jsonOpen, setJsonOpen] = useState(false);
  const [toast, setToast] = useState("");
  const [importErrors, setImportErrors] = useState<string[]>([]);
  const svgRef = useRef<SVGSVGElement>(null);
  const importRef = useRef<HTMLInputElement>(null);

  const activePage =
    pages.find((page) => page.editorId === activePageId) ?? pages[0];
  const chart = activePage.chart;
  const nodes = chart.nodes ?? {};
  const edges = chart.edges ?? [];
  const xRange = getRange(chart, "width");
  const yRange = getRange(chart, "height");
  const svgWidth = PAD * 2 + (xRange.max - xRange.min) * CELL;
  const svgHeight = PAD * 2 + (yRange.max - yRange.min) * CELL;

  const seqseeDocument = useMemo(() => exportDocument(pages), [pages]);
  const json = useMemo(
    () => stringifyDocument(seqseeDocument),
    [seqseeDocument],
  );
  const validation = useMemo(
    () => validateSeqSee(seqseeDocument),
    [seqseeDocument],
  );

  useEffect(() => {
    localStorage.setItem("seqsee-editor:document", json);
  }, [json]);

  useEffect(() => {
    if (!pages.some((page) => page.editorId === activePageId)) {
      setActivePageId(pages[0].editorId);
      setSelection(null);
    }
  }, [activePageId, pages]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 2200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const commitPages = (value: EditorPage[]) =>
    dispatch({ type: "commit", value });

  const updateChart = (updater: (current: SeqSeeChart) => SeqSeeChart) => {
    commitPages(
      pages.map((page) =>
        page.editorId === activePage.editorId
          ? { ...page, chart: updater(page.chart) }
          : page,
      ),
    );
  };

  const updateNode = (nodeId: string, patch: Partial<SeqSeeNode>) => {
    updateChart((current) => ({
      ...current,
      nodes: {
        ...(current.nodes ?? {}),
        [nodeId]: { ...(current.nodes ?? {})[nodeId], ...patch },
      },
    }));
  };

  const updateEdge = (index: number, patch: Partial<SeqSeeEdge>) => {
    updateChart((current) => ({
      ...current,
      edges: (current.edges ?? []).map((edge, edgeIndex) =>
        edgeIndex === index ? { ...edge, ...patch } : edge,
      ),
    }));
  };

  const gridToScreen = (x: number, y: number) => ({
    x: PAD + (x - xRange.min) * CELL,
    y: PAD + (yRange.max - y) * CELL,
  });

  const nodeToScreen = (nodeId: string, node: SeqSeeNode) => {
    const drag = nodeDrag?.id === nodeId ? nodeDrag : undefined;
    const coordinates = drag ?? getNodeCoordinates(node);
    const point = gridToScreen(coordinates.x, coordinates.y);
    const offset = positionOffset(node.position);
    return { x: point.x + offset.x, y: point.y + offset.y };
  };

  const eventToGrid = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0, screenX: 0, screenY: 0 };
    const point = svg.createSVGPoint();
    point.x = clientX;
    point.y = clientY;
    const local = point.matrixTransform(svg.getScreenCTM()?.inverse());
    const x = clamp(
      Math.round((local.x - PAD) / CELL + xRange.min),
      xRange.min,
      xRange.max,
    );
    const y = clamp(
      Math.round(yRange.max - (local.y - PAD) / CELL),
      yRange.min,
      yRange.max,
    );
    return { x, y, screenX: local.x, screenY: local.y };
  };

  const createNodeAt = (x: number, y: number) => {
    const id = nextNodeId(nodes);
    updateChart((current) => ({
      ...current,
      nodes: {
        ...(current.nodes ?? {}),
        [id]: {
          x,
          y,
          label: "\\mathbb{Z}/2",
          attributes: [{ color: "#183f3a" }],
        },
      },
    }));
    setSelection({ kind: "node", id });
  };

  const handleCanvasPointerDown = (
    event: ReactPointerEvent<SVGRectElement>,
  ) => {
    if (event.button !== 0) return;
    if (tool === "node") {
      const point = eventToGrid(event.clientX, event.clientY);
      createNodeAt(point.x, point.y);
    } else {
      setSelection(null);
    }
  };

  const handleNodePointerDown = (
    event: ReactPointerEvent<SVGGElement>,
    nodeId: string,
  ) => {
    event.stopPropagation();
    setSelection({ kind: "node", id: nodeId });
    const point = nodeToScreen(nodeId, nodes[nodeId]);
    svgRef.current?.setPointerCapture(event.pointerId);
    if (tool === "edge") {
      setEdgeDraft({
        source: nodeId,
        pointerId: event.pointerId,
        x: point.x,
        y: point.y,
      });
    } else if (tool === "select") {
      const coordinates = getNodeCoordinates(nodes[nodeId]);
      setNodeDrag({
        id: nodeId,
        pointerId: event.pointerId,
        x: coordinates.x,
        y: coordinates.y,
      });
    }
  };

  const handlePointerMove = (event: ReactPointerEvent<SVGSVGElement>) => {
    const point = eventToGrid(event.clientX, event.clientY);
    if (edgeDraft?.pointerId === event.pointerId) {
      setEdgeDraft({
        ...edgeDraft,
        x: point.screenX,
        y: point.screenY,
      });
    }
    if (nodeDrag?.pointerId === event.pointerId) {
      setNodeDrag({ ...nodeDrag, x: point.x, y: point.y });
    }
  };

  const finishPointerGesture = (event: ReactPointerEvent<SVGSVGElement>) => {
    if (nodeDrag?.pointerId === event.pointerId) {
      const original = getNodeCoordinates(nodes[nodeDrag.id]);
      if (original.x !== nodeDrag.x || original.y !== nodeDrag.y) {
        updateNode(nodeDrag.id, { x: nodeDrag.x, y: nodeDrag.y });
      }
      setNodeDrag(null);
    }

    if (edgeDraft?.pointerId === event.pointerId) {
      const hit = documentElementAt(event.clientX, event.clientY);
      const targetId = hit?.closest<SVGGElement>("[data-node-id]")?.dataset
        .nodeId;
      const sourceNode = nodes[edgeDraft.source];
      const point = eventToGrid(event.clientX, event.clientY);
      const sourceCoordinates = getNodeCoordinates(sourceNode);
      const nextEdge: SeqSeeEdge | null = targetId
        ? targetId !== edgeDraft.source
          ? {
              source: edgeDraft.source,
              target: targetId,
              label: "d_r",
              attributes: [{ color: "#d6654f", thickness: 0.028 }],
            }
          : null
        : point.x !== sourceCoordinates.x || point.y !== sourceCoordinates.y
          ? {
              source: edgeDraft.source,
              offset: {
                x: point.x - sourceCoordinates.x,
                y: point.y - sourceCoordinates.y,
              },
              label: "d_r",
              attributes: [{ color: "#d6654f", thickness: 0.028 }],
            }
          : null;
      if (nextEdge) {
        const nextIndex = edges.length;
        updateChart((current) => ({
          ...current,
          edges: [...(current.edges ?? []), nextEdge],
        }));
        setSelection({ kind: "edge", index: nextIndex });
      }
      setEdgeDraft(null);
    }
    if (svgRef.current?.hasPointerCapture(event.pointerId)) {
      svgRef.current.releasePointerCapture(event.pointerId);
    }
  };

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      const editing =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.tagName === "SELECT";

      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "z") {
        event.preventDefault();
        dispatch({ type: event.shiftKey ? "redo" : "undo" });
        return;
      }
      if (editing) return;
      if (event.key.toLowerCase() === "v") setTool("select");
      if (event.key.toLowerCase() === "n") setTool("node");
      if (event.key.toLowerCase() === "e") setTool("edge");
      if (event.key === "Escape") {
        setSelection(null);
        setEdgeDraft(null);
        setNodeDrag(null);
      }
      if ((event.key === "Delete" || event.key === "Backspace") && selection) {
        event.preventDefault();
        if (selection.kind === "node") {
          updateChart((current) => deleteNode(current, selection.id));
        } else {
          updateChart((current) => ({
            ...current,
            edges: (current.edges ?? []).filter(
              (_, index) => index !== selection.index,
            ),
          }));
        }
        setSelection(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  });

  const addPage = () => {
    const page: EditorPage = {
      editorId: crypto.randomUUID(),
      chart: createBlankChart(pages.length),
    };
    commitPages([...pages, page]);
    setActivePageId(page.editorId);
    setSelection(null);
  };

  const duplicatePage = () => {
    const page: EditorPage = {
      editorId: crypto.randomUUID(),
      chart: cloneChart(chart),
    };
    const metadata = page.chart.header?.metadata ?? {};
    page.chart.header = {
      ...(page.chart.header ?? {}),
      metadata: {
        ...metadata,
        displaytitle: `E_${pages.length + 2}`,
      },
    };
    const insertAt = pages.findIndex(
      (candidate) => candidate.editorId === activePage.editorId,
    );
    const next = [...pages];
    next.splice(insertAt + 1, 0, page);
    commitPages(next);
    setActivePageId(page.editorId);
    setSelection(null);
  };

  const removePage = () => {
    if (pages.length === 1) return;
    const index = pages.findIndex(
      (candidate) => candidate.editorId === activePage.editorId,
    );
    const next = pages.filter(
      (candidate) => candidate.editorId !== activePage.editorId,
    );
    commitPages(next);
    setActivePageId(next[Math.max(0, index - 1)].editorId);
    setSelection(null);
  };

  const copyJson = async () => {
    await navigator.clipboard.writeText(json);
    setToast("SeqSee JSON copied");
  };

  const downloadJson = () => {
    const blob = new Blob([json], { type: "application/json" });
    const href = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = href;
    anchor.download = pages.length > 1 ? "spectral-sequence.json" : "chart.json";
    anchor.click();
    URL.revokeObjectURL(href);
    setToast("JSON downloaded");
  };

  const importJson = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const parsed = parseSeqSeeDocument(await file.text());
      if (!parsed.validation.valid || !parsed.pages.length) {
        setImportErrors(parsed.validation.errors);
        setJsonOpen(true);
        return;
      }
      dispatch({ type: "replace", value: parsed.pages });
      setActivePageId(parsed.pages[0].editorId);
      setSelection(null);
      setImportErrors([]);
      setToast(`Imported ${file.name}`);
    } catch (error) {
      setImportErrors([
        error instanceof Error ? error.message : "The JSON file could not be read.",
      ]);
      setJsonOpen(true);
    } finally {
      event.target.value = "";
    }
  };

  const selectedNode =
    selection?.kind === "node" ? nodes[selection.id] : undefined;
  const selectedEdge =
    selection?.kind === "edge" ? edges[selection.index] : undefined;

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand-lockup">
          <div className="brand-mark" aria-hidden="true">
            S²
          </div>
          <div>
            <div className="brand-line">
              <strong>SeqSee</strong>
              <span>Editor</span>
            </div>
            <p>Visual authoring for the SeqSee schema</p>
          </div>
        </div>

        <div className="document-title">
          <span>Document</span>
          <strong>{chart.header?.metadata?.title || "Untitled sequence"}</strong>
        </div>

        <div className="topbar-actions">
          <div
            className={`schema-status ${validation.valid ? "is-valid" : "is-invalid"}`}
            title={validation.errors.join("\n")}
          >
            {validation.valid ? <Check size={14} /> : <AlertCircle size={14} />}
            {validation.valid ? "SeqSee valid" : "Needs attention"}
          </div>
          <a
            className="icon-link"
            href="https://github.com/JoeyBF/SeqSee"
            target="_blank"
            rel="noreferrer"
            title="Open upstream SeqSee"
          >
            <GitFork size={18} />
          </a>
          <button
            className="button button-ghost"
            type="button"
            onClick={() => importRef.current?.click()}
          >
            <Upload size={16} /> Import
          </button>
          <button
            className="button button-primary"
            type="button"
            onClick={() => setJsonOpen(true)}
          >
            <Braces size={16} /> Export
          </button>
          <input
            ref={importRef}
            className="visually-hidden"
            type="file"
            accept="application/json,.json"
            onChange={importJson}
          />
        </div>
      </header>

      <div className="workspace">
        <aside className="toolrail" aria-label="Editor tools">
          <div className="tool-group">
            <ToolButton
              icon={MousePointer2}
              label="Select"
              shortcut="V"
              active={tool === "select"}
              onClick={() => setTool("select")}
            />
            <ToolButton
              icon={CircleDot}
              label="Node"
              shortcut="N"
              active={tool === "node"}
              onClick={() => setTool("node")}
            />
            <ToolButton
              icon={ArrowUpRight}
              label="Edge"
              shortcut="E"
              active={tool === "edge"}
              onClick={() => setTool("edge")}
            />
          </div>
          <div className="tool-divider" />
          <div className="tool-group">
            <ToolButton
              icon={Undo2}
              label="Undo"
              shortcut="⌘Z"
              disabled={!history.past.length}
              onClick={() => dispatch({ type: "undo" })}
            />
            <ToolButton
              icon={Redo2}
              label="Redo"
              shortcut="⇧⌘Z"
              disabled={!history.future.length}
              onClick={() => dispatch({ type: "redo" })}
            />
          </div>
          <div className="toolrail-spacer" />
          <button
            className="schema-chip"
            type="button"
            onClick={() => setJsonOpen(true)}
          >
            <FileJson size={18} />
            <span>v0.3.1</span>
          </button>
        </aside>

        <main className="editor-area">
          <nav className="pagebar" aria-label="Spectral sequence pages">
            <div className="pagebar-label">
              <Layers3 size={15} /> Pages
            </div>
            <div className="page-tabs">
              {pages.map((page, index) => (
                <button
                  key={page.editorId}
                  className={`page-tab${page.editorId === activePage.editorId ? " is-active" : ""}`}
                  type="button"
                  onClick={() => {
                    setActivePageId(page.editorId);
                    setSelection(null);
                  }}
                >
                  <GripVertical size={13} />
                  <span
                    dangerouslySetInnerHTML={{
                      __html: renderMath(chartTitle(page.chart, index)),
                    }}
                  />
                </button>
              ))}
              <button
                className="page-add"
                type="button"
                onClick={addPage}
                title="Add blank page"
              >
                <Plus size={15} />
              </button>
            </div>
            <div className="page-actions">
              <button type="button" onClick={duplicatePage}>
                <CopyPlus size={14} /> Duplicate
              </button>
              <button
                type="button"
                disabled={pages.length === 1}
                onClick={removePage}
              >
                <Trash2 size={14} />
              </button>
            </div>
          </nav>

          <section className="canvas-stage" aria-label="Chart editing canvas">
            <div className="canvas-meta">
              <div>
                <span>{Object.keys(nodes).length} nodes</span>
                <span>{edges.length} edges</span>
              </div>
              <p>
                {tool === "node" && "Click a bidegree to place a node"}
                {tool === "edge" && "Drag from a node to connect or offset"}
                {tool === "select" && "Select or drag nodes to refine the chart"}
              </p>
            </div>
            <div className="canvas-scroll">
              <div
                className="canvas-paper"
                style={{
                  width: svgWidth * zoom,
                  height: svgHeight * zoom,
                }}
              >
                <svg
                  ref={svgRef}
                  className={`chart-canvas tool-${tool}`}
                  viewBox={`0 0 ${svgWidth} ${svgHeight}`}
                  width="100%"
                  height="100%"
                  role="img"
                  aria-label={`${chartTitle(chart)} spectral sequence chart`}
                  onPointerMove={handlePointerMove}
                  onPointerUp={finishPointerGesture}
                  onPointerCancel={finishPointerGesture}
                >
                  <defs>
                    <pattern
                      id="paper-grain"
                      width="22"
                      height="22"
                      patternUnits="userSpaceOnUse"
                    >
                      <circle cx="2" cy="2" r="0.55" fill="#173f3820" />
                    </pattern>
                    <marker
                      id="arrowhead"
                      markerWidth="8"
                      markerHeight="8"
                      refX="7"
                      refY="4"
                      orient="auto"
                      markerUnits="strokeWidth"
                    >
                      <path d="M 0 0 L 8 4 L 0 8 z" fill="context-stroke" />
                    </marker>
                  </defs>
                  <rect
                    className="canvas-background"
                    width={svgWidth}
                    height={svgHeight}
                    fill="url(#paper-grain)"
                    onPointerDown={handleCanvasPointerDown}
                    onDoubleClick={(event) => {
                      if (tool === "node") return;
                      const point = eventToGrid(event.clientX, event.clientY);
                      createNodeAt(point.x, point.y);
                    }}
                  />

                  <g className="grid-lines" aria-hidden="true">
                    {Array.from(
                      { length: xRange.max - xRange.min + 1 },
                      (_, index) => xRange.min + index,
                    ).map((x) => {
                      const point = gridToScreen(x, yRange.min);
                      return (
                        <g key={`x-${x}`}>
                          <line
                            x1={point.x}
                            x2={point.x}
                            y1={PAD}
                            y2={svgHeight - PAD}
                          />
                          <text
                            x={point.x}
                            y={svgHeight - 28}
                            textAnchor="middle"
                          >
                            {x}
                          </text>
                        </g>
                      );
                    })}
                    {Array.from(
                      { length: yRange.max - yRange.min + 1 },
                      (_, index) => yRange.min + index,
                    ).map((y) => {
                      const point = gridToScreen(xRange.min, y);
                      return (
                        <g key={`y-${y}`}>
                          <line
                            x1={PAD}
                            x2={svgWidth - PAD}
                            y1={point.y}
                            y2={point.y}
                          />
                          <text x={34} y={point.y + 5} textAnchor="middle">
                            {y}
                          </text>
                        </g>
                      );
                    })}
                    <text
                      className="axis-label"
                      x={svgWidth - 28}
                      y={svgHeight - 28}
                    >
                      p
                    </text>
                    <text className="axis-label" x={34} y={30}>
                      q
                    </text>
                  </g>

                  <g className="edges-layer">
                    {edges.map((edge, index) => {
                      const sourceNode = nodes[edge.source];
                      const endpoint = edgeEndpoint(edge, nodes);
                      if (!sourceNode || !endpoint) return null;
                      const source = nodeToScreen(edge.source, sourceNode);
                      const target = edge.target
                        ? nodeToScreen(edge.target, nodes[edge.target])
                        : gridToScreen(endpoint.x, endpoint.y);
                      const attributes = directAttributes(edge.attributes);
                      const color = String(attributes.color || "#d6654f");
                      const thickness = Number(attributes.thickness || 0.028);
                      const dash =
                        attributes.pattern === "dashed"
                          ? "9 7"
                          : attributes.pattern === "dotted"
                            ? "2 7"
                            : undefined;
                      const path = makeEdgePath(source, target, edge.bezier);
                      const selected =
                        selection?.kind === "edge" && selection.index === index;
                      return (
                        <g key={`${edge.source}-${edge.target ?? "offset"}-${index}`}>
                          <path
                            className="edge-hitarea"
                            d={path}
                            onPointerDown={(event) => {
                              event.stopPropagation();
                              setSelection({ kind: "edge", index });
                            }}
                          />
                          <path
                            className={`chart-edge${selected ? " is-selected" : ""}`}
                            d={path}
                            stroke={color}
                            strokeWidth={Math.max(2.2, thickness * 100)}
                            strokeDasharray={dash}
                            markerEnd={
                              attributes.arrowTip === "none"
                                ? undefined
                                : "url(#arrowhead)"
                            }
                          />
                          {edge.label && (
                            <foreignObject
                              x={(source.x + target.x) / 2 - 34}
                              y={(source.y + target.y) / 2 - 31}
                              width="68"
                              height="30"
                              className="edge-label"
                            >
                              <span
                                dangerouslySetInnerHTML={{
                                  __html: renderMath(edge.label),
                                }}
                              />
                            </foreignObject>
                          )}
                        </g>
                      );
                    })}
                    {edgeDraft && (
                      <path
                        className="edge-draft"
                        d={`M ${nodeToScreen(edgeDraft.source, nodes[edgeDraft.source]).x} ${nodeToScreen(edgeDraft.source, nodes[edgeDraft.source]).y} L ${edgeDraft.x} ${edgeDraft.y}`}
                        markerEnd="url(#arrowhead)"
                      />
                    )}
                  </g>

                  <g className="nodes-layer">
                    {Object.entries(nodes).map(([nodeId, node]) => {
                      const point = nodeToScreen(nodeId, node);
                      const attributes = directAttributes(node.attributes);
                      const color = String(attributes.color || "#183f3a");
                      const selected =
                        selection?.kind === "node" && selection.id === nodeId;
                      return (
                        <g
                          key={nodeId}
                          data-node-id={nodeId}
                          className={`chart-node${selected ? " is-selected" : ""}`}
                          transform={`translate(${point.x} ${point.y})`}
                          onPointerDown={(event) =>
                            handleNodePointerDown(event, nodeId)
                          }
                        >
                          <circle
                            className="node-halo"
                            r="22"
                            fill="transparent"
                          />
                          <circle className="node-dot" r="10" fill={color} />
                          <circle className="node-ring" r="17" />
                          <foreignObject
                            x="-58"
                            y="15"
                            width="116"
                            height="34"
                            className="node-label"
                          >
                            <span
                              dangerouslySetInnerHTML={{
                                __html: renderMath(node.label || nodeId),
                              }}
                            />
                          </foreignObject>
                        </g>
                      );
                    })}
                  </g>
                </svg>
              </div>
            </div>
            <div className="zoom-control">
              <button
                type="button"
                aria-label="Zoom out"
                onClick={() => setZoom((value) => Math.max(0.6, value - 0.1))}
              >
                <ZoomOut size={15} />
              </button>
              <span>{Math.round(zoom * 100)}%</span>
              <button
                type="button"
                aria-label="Zoom in"
                onClick={() => setZoom((value) => Math.min(1.4, value + 0.1))}
              >
                <ZoomIn size={15} />
              </button>
            </div>
          </section>
        </main>

        <aside className="inspector" aria-label="Properties inspector">
          {selectedNode && selection?.kind === "node" ? (
            <NodeInspector
              nodeId={selection.id}
              node={selectedNode}
              onUpdate={(patch) => updateNode(selection.id, patch)}
              onRename={(nextId) => {
                const previousId = selection.id;
                const renamed = renameNode(chart, previousId, nextId);
                if (renamed !== chart) {
                  updateChart(() => renamed);
                  setSelection({ kind: "node", id: nextId.trim() });
                }
              }}
              onDelete={() => {
                updateChart((current) => deleteNode(current, selection.id));
                setSelection(null);
              }}
            />
          ) : selectedEdge && selection?.kind === "edge" ? (
            <EdgeInspector
              edge={selectedEdge}
              onUpdate={(patch) => updateEdge(selection.index, patch)}
              onDelete={() => {
                updateChart((current) => ({
                  ...current,
                  edges: (current.edges ?? []).filter(
                    (_, index) => index !== selection.index,
                  ),
                }));
                setSelection(null);
              }}
            />
          ) : (
            <ChartInspector
              chart={chart}
              pageCount={pages.length}
              onUpdate={updateChart}
            />
          )}
          <div className="inspector-footer">
            <a
              href="https://github.com/JoeyBF/SeqSee/blob/master/seqsee/input_schema.json"
              target="_blank"
              rel="noreferrer"
            >
              View upstream schema <ExternalLink size={13} />
            </a>
          </div>
        </aside>
      </div>

      {jsonOpen && (
        <div
          className="modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.currentTarget === event.target) setJsonOpen(false);
          }}
        >
          <section className="json-modal" role="dialog" aria-modal="true">
            <header>
              <div className="json-icon">
                <FileJson size={22} />
              </div>
              <div>
                <span>Portable source</span>
                <h2>SeqSee JSON</h2>
              </div>
              <button
                type="button"
                aria-label="Close export panel"
                onClick={() => setJsonOpen(false)}
              >
                <X size={20} />
              </button>
            </header>
            <div className="json-content">
              <div className="json-summary">
                <div
                  className={`validation-card ${validation.valid ? "is-valid" : "is-invalid"}`}
                >
                  {validation.valid ? <Check size={18} /> : <AlertCircle size={18} />}
                  <div>
                    <strong>
                      {validation.valid
                        ? "Ready for SeqSee"
                        : "Schema validation failed"}
                    </strong>
                    <span>
                      {validation.valid
                        ? `${pages.length} ${pages.length === 1 ? "chart" : "charts"} · ${Object.keys(nodes).length} nodes on this page`
                        : validation.errors[0]}
                    </span>
                  </div>
                </div>
                {importErrors.length > 0 && (
                  <div className="import-errors">
                    <strong>Import was not completed</strong>
                    {importErrors.map((error) => (
                      <p key={error}>{error}</p>
                    ))}
                  </div>
                )}
                <div className="pipeline-card">
                  <div className="pipeline-step">
                    <span>1</span>
                    <strong>Download JSON</strong>
                  </div>
                  <ChevronRight size={16} />
                  <div className="pipeline-step">
                    <span>2</span>
                    <strong>Run SeqSee</strong>
                  </div>
                  <ChevronRight size={16} />
                  <div className="pipeline-step">
                    <span>3</span>
                    <strong>Open HTML</strong>
                  </div>
                </div>
                <code className="command-line">
                  seqsee chart.json chart.html
                </code>
              </div>
              <pre className="json-preview">{json}</pre>
            </div>
            <footer>
              <p>
                Schema pinned to upstream SeqSee <strong>v0.3.1</strong>
              </p>
              <div>
                <button className="button button-ghost" type="button" onClick={copyJson}>
                  <Clipboard size={16} /> Copy
                </button>
                <button className="button button-primary" type="button" onClick={downloadJson}>
                  <Download size={16} /> Download JSON
                </button>
              </div>
            </footer>
          </section>
        </div>
      )}

      {toast && (
        <div className="toast" role="status">
          <Check size={15} /> {toast}
        </div>
      )}
    </div>
  );
}

function documentElementAt(x: number, y: number): Element | null {
  return document.elementFromPoint(x, y);
}

function makeEdgePath(
  source: { x: number; y: number },
  target: { x: number; y: number },
  bezier?: Array<{ x: number; y: number }>,
): string {
  if (!bezier?.length) {
    return `M ${source.x} ${source.y} L ${target.x} ${target.y}`;
  }
  if (bezier.length === 1) {
    const control = {
      x: source.x + bezier[0].x * CELL,
      y: source.y - bezier[0].y * CELL,
    };
    return `M ${source.x} ${source.y} Q ${control.x} ${control.y} ${target.x} ${target.y}`;
  }
  const first = {
    x: source.x + bezier[0].x * CELL,
    y: source.y - bezier[0].y * CELL,
  };
  const second = {
    x: target.x + bezier[1].x * CELL,
    y: target.y - bezier[1].y * CELL,
  };
  return `M ${source.x} ${source.y} C ${first.x} ${first.y} ${second.x} ${second.y} ${target.x} ${target.y}`;
}

function NodeInspector({
  nodeId,
  node,
  onUpdate,
  onRename,
  onDelete,
}: {
  nodeId: string;
  node: SeqSeeNode;
  onUpdate: (patch: Partial<SeqSeeNode>) => void;
  onRename: (id: string) => void;
  onDelete: () => void;
}) {
  const attributes = directAttributes(node.attributes);
  const coordinates = getNodeCoordinates(node);
  return (
    <InspectorSection eyebrow="Selection" title="Node">
      <div className="selection-pill">
        <CircleDot size={14} /> {nodeId}
      </div>
      <Field label="Node ID" hint="used by edges">
        <input
          key={nodeId}
          defaultValue={nodeId}
          onBlur={(event) => onRename(event.target.value)}
        />
      </Field>
      <Field label="LaTeX label">
        <textarea
          rows={2}
          value={node.label ?? ""}
          spellCheck={false}
          onChange={(event) => onUpdate({ label: event.target.value })}
        />
      </Field>
      <div className="math-preview">
        <span>Preview</span>
        <div
          dangerouslySetInnerHTML={{
            __html: renderMath(node.label || nodeId),
          }}
        />
      </div>
      <div className="field-row">
        <Field label="x">
          <input
            type="number"
            value={coordinates.x}
            onChange={(event) =>
              onUpdate({ x: fieldNumber(event.target.value, coordinates.x) })
            }
          />
        </Field>
        <Field label="y">
          <input
            type="number"
            value={coordinates.y}
            onChange={(event) =>
              onUpdate({ y: fieldNumber(event.target.value, coordinates.y) })
            }
          />
        </Field>
        <Field label="Position" hint="stacking">
          <input
            type="number"
            min="0"
            value={node.position ?? 0}
            onChange={(event) =>
              onUpdate({
                position: Math.max(0, fieldNumber(event.target.value, 0)),
              })
            }
          />
        </Field>
      </div>
      <Field label="Node color">
        <div className="color-field">
          <input
            type="color"
            aria-label="Node color picker"
            value={String(attributes.color || "#183f3a")}
            onChange={(event) =>
              onUpdate({
                attributes: withDirectAttributes(node.attributes, {
                  color: event.target.value,
                }),
              })
            }
          />
          <input
            value={String(attributes.color || "#183f3a")}
            onChange={(event) =>
              onUpdate({
                attributes: withDirectAttributes(node.attributes, {
                  color: event.target.value,
                }),
              })
            }
          />
        </div>
      </Field>
      <button className="danger-button" type="button" onClick={onDelete}>
        <Trash2 size={15} /> Delete node and connected edges
      </button>
    </InspectorSection>
  );
}

function EdgeInspector({
  edge,
  onUpdate,
  onDelete,
}: {
  edge: SeqSeeEdge;
  onUpdate: (patch: Partial<SeqSeeEdge>) => void;
  onDelete: () => void;
}) {
  const attributes = directAttributes(edge.attributes);
  const curved = Boolean(edge.bezier?.length);
  return (
    <InspectorSection eyebrow="Selection" title="Edge">
      <div className="selection-pill">
        <ArrowUpRight size={14} /> {edge.source} → {edge.target ?? "offset"}
      </div>
      <Field label="LaTeX label">
        <input
          value={edge.label ?? ""}
          spellCheck={false}
          onChange={(event) => onUpdate({ label: event.target.value })}
        />
      </Field>
      <Field label="Edge color">
        <div className="color-field">
          <input
            type="color"
            aria-label="Edge color picker"
            value={String(attributes.color || "#d6654f")}
            onChange={(event) =>
              onUpdate({
                attributes: withDirectAttributes(edge.attributes, {
                  color: event.target.value,
                }),
              })
            }
          />
          <input
            value={String(attributes.color || "#d6654f")}
            onChange={(event) =>
              onUpdate({
                attributes: withDirectAttributes(edge.attributes, {
                  color: event.target.value,
                }),
              })
            }
          />
        </div>
      </Field>
      <Field label="Pattern">
        <select
          value={String(attributes.pattern || "solid")}
          onChange={(event) =>
            onUpdate({
              attributes: withDirectAttributes(edge.attributes, {
                pattern: event.target.value as "solid" | "dashed" | "dotted",
              }),
            })
          }
        >
          <option value="solid">Solid</option>
          <option value="dashed">Dashed</option>
          <option value="dotted">Dotted</option>
        </select>
      </Field>
      <Field label="Thickness">
        <div className="range-field">
          <input
            type="range"
            min="0.01"
            max="0.08"
            step="0.002"
            value={Number(attributes.thickness || 0.028)}
            onChange={(event) =>
              onUpdate({
                attributes: withDirectAttributes(edge.attributes, {
                  thickness: Number(event.target.value),
                }),
              })
            }
          />
          <output>{Number(attributes.thickness || 0.028).toFixed(3)}</output>
        </div>
      </Field>
      <label className="toggle-row">
        <span>
          <strong>Arrow tip</strong>
          <small>Show a directed endpoint</small>
        </span>
        <input
          type="checkbox"
          checked={attributes.arrowTip !== "none"}
          onChange={(event) =>
            onUpdate({
              attributes: withDirectAttributes(edge.attributes, {
                arrowTip: event.target.checked ? "simple" : "none",
              }),
            })
          }
        />
      </label>
      <label className="toggle-row">
        <span>
          <strong>Curved edge</strong>
          <small>Add a Bezier control point</small>
        </span>
        <input
          type="checkbox"
          checked={curved}
          onChange={(event) =>
            onUpdate({ bezier: event.target.checked ? [{ x: 0.5, y: 0.6 }] : undefined })
          }
        />
      </label>
      {curved && (
        <div className="field-row two">
          <Field label="Curve x">
            <input
              type="number"
              step="0.1"
              value={edge.bezier?.[0]?.x ?? 0.5}
              onChange={(event) =>
                onUpdate({
                  bezier: [
                    {
                      x: fieldNumber(event.target.value, 0.5),
                      y: edge.bezier?.[0]?.y ?? 0.6,
                    },
                  ],
                })
              }
            />
          </Field>
          <Field label="Curve y">
            <input
              type="number"
              step="0.1"
              value={edge.bezier?.[0]?.y ?? 0.6}
              onChange={(event) =>
                onUpdate({
                  bezier: [
                    {
                      x: edge.bezier?.[0]?.x ?? 0.5,
                      y: fieldNumber(event.target.value, 0.6),
                    },
                  ],
                })
              }
            />
          </Field>
        </div>
      )}
      <button className="danger-button" type="button" onClick={onDelete}>
        <Trash2 size={15} /> Delete edge
      </button>
    </InspectorSection>
  );
}

function ChartInspector({
  chart,
  pageCount,
  onUpdate,
}: {
  chart: SeqSeeChart;
  pageCount: number;
  onUpdate: (updater: (current: SeqSeeChart) => SeqSeeChart) => void;
}) {
  const xRange = getRange(chart, "width");
  const yRange = getRange(chart, "height");
  const metadata = chart.header?.metadata ?? {};
  const updateMetadata = (patch: typeof metadata) =>
    onUpdate((current) => ({
      ...current,
      header: {
        ...(current.header ?? {}),
        metadata: { ...(current.header?.metadata ?? {}), ...patch },
      },
    }));
  const updateRange = (
    axis: "width" | "height",
    edge: "min" | "max",
    value: number,
  ) =>
    onUpdate((current) => ({
      ...current,
      header: {
        ...(current.header ?? {}),
        chart: {
          ...(current.header?.chart ?? {}),
          [axis]: {
            ...(current.header?.chart?.[axis] ?? {}),
            [edge]: value,
          },
        },
      },
    }));

  return (
    <InspectorSection eyebrow="Document" title="Chart settings">
      <div className="welcome-card">
        <div className="welcome-icon">
          <CircleDot size={20} />
          <ArrowUpRight size={16} />
        </div>
        <strong>Draw the data you already know.</strong>
        <p>
          Nodes and edges map directly to SeqSee JSON. Nothing here claims to
          compute the mathematics.
        </p>
      </div>
      <Field label="Document title">
        <input
          value={metadata.title ?? ""}
          onChange={(event) => updateMetadata({ title: event.target.value })}
        />
      </Field>
      <Field label="Page label" hint={`${pageCount} total`}>
        <input
          value={metadata.displaytitle ?? ""}
          spellCheck={false}
          onChange={(event) =>
            updateMetadata({ displaytitle: event.target.value })
          }
        />
      </Field>
      <div className="field-group-label">Visible bidegrees</div>
      <div className="range-grid">
        <span>x</span>
        <input
          aria-label="Minimum x coordinate"
          type="number"
          value={xRange.min}
          onChange={(event) =>
            updateRange("width", "min", fieldNumber(event.target.value, 0))
          }
        />
        <Minus size={13} />
        <input
          aria-label="Maximum x coordinate"
          type="number"
          value={xRange.max}
          onChange={(event) =>
            updateRange("width", "max", fieldNumber(event.target.value, 8))
          }
        />
        <span>y</span>
        <input
          aria-label="Minimum y coordinate"
          type="number"
          value={yRange.min}
          onChange={(event) =>
            updateRange("height", "min", fieldNumber(event.target.value, 0))
          }
        />
        <Minus size={13} />
        <input
          aria-label="Maximum y coordinate"
          type="number"
          value={yRange.max}
          onChange={(event) =>
            updateRange("height", "max", fieldNumber(event.target.value, 6))
          }
        />
      </div>
      <div className="shortcut-card">
        <strong>Fast path</strong>
        <div><kbd>N</kbd><span>place nodes</span></div>
        <div><kbd>E</kbd><span>draw edges</span></div>
        <div><kbd>V</kbd><span>select and move</span></div>
        <div><kbd>⌫</kbd><span>delete selection</span></div>
      </div>
    </InspectorSection>
  );
}
