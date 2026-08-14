export type SeqSeeAttributeObject = {
  color?: string;
  size?: number;
  thickness?: number;
  arrowTip?: "simple" | "none";
  pattern?: "solid" | "dashed" | "dotted";
  [key: string]: string | number | undefined;
};

export type SeqSeeAttribute = string | SeqSeeAttributeObject;

export type SeqSeeRange = {
  min?: number | null;
  max?: number | null;
};

export type SeqSeeNode = {
  x?: number;
  absoluteX?: number;
  y?: number;
  absoluteY?: number;
  position?: number;
  label?: string;
  attributes?: SeqSeeAttribute[];
};

export type SeqSeeEdge = {
  source: string;
  target?: string;
  offset?: { x: number; y: number };
  label?: string;
  bezier?: Array<{ x: number; y: number }>;
  attributes?: SeqSeeAttribute[];
};

export type SeqSeeHeader = {
  metadata?: {
    htmltitle?: string;
    title?: string;
    displaytitle?: string;
    id?: number;
  };
  coordinates?: null | number | number[];
  chart?: {
    width?: SeqSeeRange;
    height?: SeqSeeRange;
    scale?: number;
    nodeSize?: number;
    nodeSpacing?: number;
    nodeSlope?: number | null;
  };
  aliases?: {
    colors?: Record<string, string>;
    attributes?: Record<string, SeqSeeAttribute[]>;
  };
};

export type SeqSeeChart = {
  $schema?: string;
  header?: SeqSeeHeader;
  nodes?: Record<string, SeqSeeNode>;
  edges?: SeqSeeEdge[];
};

export type SeqSeeCollection = {
  $schema?: string;
  header?: Record<string, unknown>;
  charts: Array<SeqSeeChart | string>;
};

export type SeqSeeDocument = SeqSeeChart | SeqSeeCollection;

export type EditorPage = {
  editorId: string;
  chart: SeqSeeChart;
};

export type ValidationResult = {
  valid: boolean;
  errors: string[];
};
