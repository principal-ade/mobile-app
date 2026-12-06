/**
 * A subsystem model after layout: every node, frame and edge with its final
 * position, colours and labels resolved. This is what the native renderer
 * draws. It is produced by the same layout the web graph uses
 * (`buildSubsystemGraph` in subsystems-react), so both place things identically.
 */

export interface GraphPoint {
  x: number;
  y: number;
}

interface GraphBox {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  parentId?: string;
}

export interface GraphBadge {
  label: string;
  color: string;
  /** Key into the role, storage and deprecated icon tables. */
  icon: string;
}

/** One declared piece of code: a class, function, store, external system and so on. */
export interface GraphComponentNode extends GraphBox {
  type: "subsystem-component";
  construct: string;
  entityKind?: string;
  /** Border colour, from the construct. */
  color: string;
  /** Colour of the icon and construct label. */
  primaryColor: string;
  primaryLabel: string;
  /** Display name, with zero-width spaces where it may wrap. */
  name: string;
  /** The code symbol, when it says more than the name. */
  identity?: string;
  badges: GraphBadge[];
}

/** A process, package or module boundary, drawn open around its members or collapsed to a card. */
export interface GraphFrameNode extends GraphBox {
  type: "subsystem-group";
  /** `card` is a container (process, package); `badge` is a code folder. */
  frame: "card" | "badge";
  collapsed: boolean;
  color: string;
  label: string;
  topLabel: string;
  icon: string;
  dashed: boolean;
  radius: number;
  count: number;
}

export type GraphNode = GraphComponentNode | GraphFrameNode;

export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  points: GraphPoint[];
  /** SVG path through `points`, corners already rounded. */
  path: string;
  color: string;
  dashed: boolean;
  label: string;
  labelX: number;
  labelY: number;
}

export interface LaidOutSubsystemGraph {
  name: string;
  nodes: GraphNode[];
  edges: GraphEdge[];
}
