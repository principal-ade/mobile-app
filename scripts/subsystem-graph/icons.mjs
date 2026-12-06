/**
 * Regenerates the icon shapes in src/components/SubsystemGraph/graphIconData.ts
 * from the lucide-react copy the web graph uses. Prints JSON; paste it into
 * GRAPH_ICONS.
 *
 *   bun scripts/subsystem-graph/icons.mjs
 */
import { execSync } from "node:child_process";
const REPO =
  process.env.SUBSYSTEM_MODELING ??
  new URL("../../../../principal-ai/subsystem-modeling", import.meta.url)
    .pathname;
const L = execSync(
  `find ${REPO} -path '*lucide-react/dist/esm/icons' -not -path '*/storybook-static/*' | head -1`,
)
  .toString()
  .trim();
const names = {
  SquareFunction: "square-function",
  Unplug: "unplug",
  Type: "type",
  List: "list",
  Layers3: "layers",
  Network: "network",
  UserRound: "user-round",
  Bot: "bot",
  Server: "server",
  LogIn: "log-in",
  Workflow: "workflow",
  MemoryStick: "memory-stick",
  HardDrive: "hard-drive",
  Database: "database",
  Archive: "archive",
  AppWindow: "app-window",
  Package: "package",
  Component: "component",
  Maximize2: "maximize-2",
  Minimize2: "minimize-2",
};
const out = {
  FunctionLetter: [
    ["path", { d: "M9 17c2 0 2.8-1 2.8-2.8V10c0-2 1-3.3 3.2-3" }],
    ["path", { d: "M9 11.2h5.7" }],
  ],
  ClassGlyph: [
    ["rect", { x: "3", y: "3", width: "18", height: "18", rx: "2" }],
    ["path", { d: "M16 7.5a5.5 5.5 0 1 0 0 9" }],
  ],
};
for (const [k, f] of Object.entries(names)) {
  const m = await import(`${L}/${f}.js`);
  const node = m.__iconNode ?? m.default?.iconNode;
  if (!node) {
    console.error("no node", k, Object.keys(m));
    continue;
  }
  out[k] = node.map(([tag, attrs]) => {
    const { key, ...rest } = attrs;
    return [tag, rest];
  });
}
console.log(JSON.stringify(out));
