/**
 * Lays out a subsystem model on the device and resolves it to the shape the
 * native renderer draws.
 *
 * The layout is the web graph's own (`buildSubsystemGraph`), loaded through the
 * package's DOM-free entry, so a model a Bot sends in a tool call lands exactly
 * where it would in the browser.
 */

import {
  FOLDER_FRAME_COLOR,
  buildSubsystemGraph,
  constructBadgeColor,
  constructBadgeLabel,
  deprecatedBadgeColor,
  deprecatedBadgeLabel,
  derivedGraphEdgeId,
  deriveNameFromSymbol,
  edgeColor,
  edgeStrokeStyle,
  isCardFrame,
  isFolderFrame,
  packageColor,
  rightBadgeColor,
  rightBadgeLabel,
  showsIdentityLine,
  storageBadgeColor,
  storageBadgeLabel,
} from "@principal-ai/subsystems-react/layout";
import type { SubsystemModelDocument } from "@principal-ai/subsystems-react/layout";
import { componentColor } from "@principal-ai/subsystems-react/dist/pierre/constructColors.js";

import type {
  GraphBadge,
  GraphEdge,
  GraphNode,
  GraphTrail,
  LaidOutSubsystemGraph,
} from "./types";

export type SubsystemModelInput = Pick<
  SubsystemModelDocument,
  "components" | "trails"
>;

export interface LayoutModelOptions {
  /** `vertical` (top to bottom) fits a phone held upright. */
  direction?: "horizontal" | "vertical";
  /** Draw containers closed, as single cards. */
  collapsed?: boolean;
}

/** Used only if a badge has a label but the palette holds no colour for it. */
const FALLBACK_BADGE = "#8b949e";

/** Zero-width spaces where a long identifier may wrap. */
const breakWords = (text: string) =>
  text
    .replace(/([a-z0-9])([A-Z])/g, "$1​$2")
    .replace(/([A-Z])([A-Z][a-z])/g, "$1​$2")
    .replace(/([_\-.])([^_\-.​])/g, "$1​$2");

export async function layoutSubsystemModel(
  name: string,
  model: SubsystemModelInput,
  options: LayoutModelOptions = {},
): Promise<LaidOutSubsystemGraph> {
  const graph = await buildSubsystemGraph(model, {
    layoutDirection: options.direction ?? "vertical",
    cardFramesCollapsed: options.collapsed === true,
  });

  const nodes: GraphNode[] = [];
  for (const node of graph.nodes) {
    const rect = graph.absoluteRects.get(node.id) ?? {
      x: node.position.x,
      y: node.position.y,
      width: node.width ?? 0,
      height: node.height ?? 0,
    };
    const box = {
      id: node.id,
      x: rect.x,
      y: rect.y,
      width: rect.width,
      height: rect.height,
      parentId: node.parentId,
    };

    if (node.type === "subsystem-group") {
      const region = node.data.region;
      const isPackage =
        region.kind === "package" || region.chrome === "package";
      const kind = region.containerKind ?? "application";
      const card = isCardFrame(region);
      nodes.push({
        ...box,
        type: "subsystem-group",
        frame: card ? "card" : "badge",
        collapsed: node.data.collapsed === true,
        color:
          node.data.color ??
          (!card && isFolderFrame(region)
            ? FOLDER_FRAME_COLOR
            : packageColor(region.key)),
        label: region.label,
        topLabel: (
          region.technology ?? (isPackage ? "package" : kind)
        ).toUpperCase(),
        icon: isPackage
          ? "Package"
          : kind === "data-store"
            ? "Database"
            : "AppWindow",
        dashed: card ? isPackage : true,
        radius: card ? (isPackage ? 12 : 4) : 8,
        count: region.memberAliases.length,
      });
      continue;
    }

    if (node.type !== "subsystem-component") continue;
    const component = node.data.component;
    const badges: GraphBadge[] = [];
    const storage = storageBadgeLabel(component);
    if (storage) {
      badges.push({
        label: storage,
        color: storageBadgeColor(component) ?? FALLBACK_BADGE,
        icon: storage === "db" ? "external" : storage.toLowerCase(),
      });
    }
    const role = rightBadgeLabel(component);
    if (role) {
      badges.push({
        label: role,
        color: rightBadgeColor(component) ?? FALLBACK_BADGE,
        icon: role,
      });
    }
    const deprecated = deprecatedBadgeLabel(component);
    if (deprecated) {
      badges.push({
        label: deprecated,
        color: deprecatedBadgeColor(component) ?? FALLBACK_BADGE,
        icon: "deprecated",
      });
    }
    const color = componentColor(component, "pierre-dark");
    nodes.push({
      ...box,
      type: "subsystem-component",
      construct: component.construct,
      entityKind: component.entityKind,
      color,
      primaryColor: constructBadgeColor(component) ?? color,
      primaryLabel: constructBadgeLabel(component).toUpperCase(),
      name: breakWords(
        deriveNameFromSymbol(
          component.symbol,
          component.construct,
          component.name,
          component.file,
          component.stereotype,
        ),
      ),
      identity: showsIdentityLine(component) ? component.symbol : undefined,
      badges,
    });
  }

  const edges: GraphEdge[] = [];
  for (const edge of graph.edges) {
    const data = edge.data;
    if (!data?.elkPath || !data.elkPathPoints) continue;
    const style = { mechanism: data.mechanism, provenance: data.provenance };
    edges.push({
      id: edge.id,
      source: edge.source,
      target: edge.target,
      points: data.elkPathPoints,
      path: data.elkPath,
      color: edgeColor(style),
      dashed: edgeStrokeStyle(style) === "dashed",
      label: data.mechanism ?? "",
      labelX: data.labelX ?? 0,
      labelY: data.labelY ?? 0,
    });
  }

  const names = new Map<string, string>();
  for (const node of nodes) {
    if (node.type === "subsystem-component") {
      names.set(node.id, node.name.replace(/​/g, ""));
    }
  }
  const trails: GraphTrail[] = (model.trails ?? []).map((trail) => ({
    id: trail.id,
    title: trail.title,
    steps: trail.steps.map((step) => ({
      from: step.from,
      to: step.to,
      fromName: names.get(step.from) ?? step.from,
      toName: names.get(step.to) ?? step.to,
      mechanism: step.mechanism,
      annotation: step.annotation,
      symbol: step.symbol,
      edgeId: derivedGraphEdgeId(step.from, step.to, step.mechanism),
    })),
  }));

  return { name, nodes, edges, trails };
}
