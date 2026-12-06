import React from "react";
import Svg, {
  Circle,
  Ellipse,
  Line,
  Path,
  Polyline,
  Rect,
} from "react-native-svg";

import { GRAPH_ICONS } from "./graphIconData";

const TAGS = {
  path: Path,
  rect: Rect,
  circle: Circle,
  ellipse: Ellipse,
  line: Line,
  polyline: Polyline,
} as const;

/** Which icon stands for each construct, as on the web graph. */
export const CONSTRUCT_ICON: Record<string, string> = {
  function: "FunctionLetter",
  class: "ClassGlyph",
  method: "SquareFunction",
  interface: "Unplug",
  type_alias: "Type",
  enum: "List",
  store: "Layers3",
  external: "Network",
  custom_entity: "UserRound",
};

const ENTITY_ICON: Record<string, string> = {
  person: "UserRound",
  agent: "Bot",
  bot: "Bot",
  service: "Server",
  queue: "List",
};

/** Icons for the badges under a node's name: role, storage backing, deprecation. */
export const BADGE_ICON: Record<string, string> = {
  entry: "LogIn",
  service: "Workflow",
  memory: "MemoryStick",
  disk: "HardDrive",
  external: "Database",
  deprecated: "Archive",
};

export function iconForComponent(
  construct: string,
  entityKind?: string,
): string {
  if (construct !== "custom_entity")
    return CONSTRUCT_ICON[construct] ?? "Network";
  return (
    ENTITY_ICON[entityKind?.trim().toLowerCase() ?? ""] ??
    CONSTRUCT_ICON.custom_entity
  );
}

export function GraphIcon({
  name,
  size,
  color,
  strokeWidth = 2,
}: {
  name: string;
  size: number;
  color: string;
  strokeWidth?: number;
}) {
  const nodes = GRAPH_ICONS[name];
  if (!nodes) return null;
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {nodes.map(([tag, attrs], index) => {
        const Tag = TAGS[tag as keyof typeof TAGS] as unknown as
          React.ComponentType<{ [attr: string]: string }> | undefined;
        return Tag
          ? React.createElement(Tag, { key: String(index), ...attrs })
          : null;
      })}
    </Svg>
  );
}
