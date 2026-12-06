/**
 * Regenerates src/components/SubsystemGraph/fixtures/*.json.
 *
 *   bun scripts/subsystem-graph/fixtures.mjs
 *
 * Runs the web graph's own layout (`buildSubsystemGraph` in subsystems-react)
 * on that package's Storybook scenarios and writes each result as the
 * renderer-ready shape in src/components/SubsystemGraph/types.ts. Needs the
 * subsystem-modeling repo checked out beside this one, or SUBSYSTEM_MODELING
 * pointing at it. Bun, not Node: it imports that repo's TypeScript directly.
 */
// The layout engine (elkjs) takes any runtime that defines `self` but has no
// `document` for a web worker and then exports nothing. Hide `self` first.
globalThis.self = undefined;
import { readFileSync, rmSync, writeFileSync } from "node:fs";
const REPO =
  process.env.SUBSYSTEM_MODELING ??
  new URL("../../../../principal-ai/subsystem-modeling", import.meta.url)
    .pathname;
const R = `${REPO}/packages/subsystems-react/src`;
const OUT = new URL(
  "../../src/components/SubsystemGraph/fixtures/",
  import.meta.url,
).pathname;
const M = await import(`${R}/subsystem/model.ts`);
const { componentColor } = await import(`${R}/pierre/constructColors.ts`);
const story = readFileSync(
  `${R}/stories/Canvases/Subsystem/Scenarios.stories.tsx`,
  "utf8",
).split("\n");
const slice = (a, b) => story.slice(a - 1, b).join("\n");
const head = `import { components, graphSpecFromSteps } from '${R}/stories/Canvases/Subsystem/fixtures.ts';\n`;
const FX = `${OUT}.fixture-source.ts`;
writeFileSync(
  FX,
  head +
    slice(36, 101).replace(/^const /gm, "export const ") +
    "\n" +
    slice(174, 378).replace(/^const /gm, "export const "),
);
const walkthrough = readFileSync(
  `${R}/stories/Canvases/Subsystem/AgentDrivenWalkthrough.stories.tsx`,
  "utf8",
)
  .split("\n")
  .slice(73, 185)
  .join("\n");
const WALK = `${OUT}.walkthrough-source.ts`;
writeFileSync(WALK, walkthrough.replace(/^const /gm, "export const "));
const walk = await import(WALK);
rmSync(WALK);
const fx = await import(FX);
rmSync(FX);

const breakWords = (s) =>
  s
    .replace(/([a-z0-9])([A-Z])/g, "$1​$2")
    .replace(/([A-Z])([A-Z][a-z])/g, "$1​$2")
    .replace(/([_\-.])([^_\-.​])/g, "$1​$2");

async function dump(name, doc, opts = {}) {
  const g = await M.buildSubsystemGraph(doc, opts);
  const rects = g.absoluteRects;
  const nodes = g.nodes.map((n) => {
    const r = rects.get(n.id) ?? {
      x: n.position.x,
      y: n.position.y,
      width: n.width,
      height: n.height,
    };
    const base = {
      id: n.id,
      type: n.type,
      x: r.x,
      y: r.y,
      width: r.width,
      height: r.height,
      parentId: n.parentId,
    };
    const c = n.data?.component;
    if (n.type === "subsystem-group") {
      const region = n.data.region;
      const isPackage =
        region.kind === "package" || region.chrome === "package";
      const kind = region.containerKind ?? "application";
      const card = M.isCardFrame(region);
      return {
        ...base,
        frame: card ? "card" : "badge",
        collapsed: n.data.collapsed === true,
        color:
          n.data.color ??
          (card
            ? M.packageColor(region.key)
            : M.isFolderFrame(region)
              ? M.FOLDER_FRAME_COLOR
              : M.packageColor(region.key)),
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
      };
    }
    if (n.type !== "subsystem-component" || !c)
      return { ...base, data: n.data };
    const badges = [];
    const st = M.storageBadgeLabel(c);
    if (st)
      badges.push({
        label: st,
        color: M.storageBadgeColor(c),
        icon: st === "db" ? "external" : st.toLowerCase(),
      });
    const role = M.rightBadgeLabel(c);
    if (role)
      badges.push({ label: role, color: M.rightBadgeColor(c), icon: role });
    const dep = M.deprecatedBadgeLabel(c);
    if (dep)
      badges.push({
        label: dep,
        color: M.deprecatedBadgeColor(c),
        icon: "deprecated",
      });
    const color = componentColor(c, "pierre-dark");
    return {
      ...base,
      construct: c.construct,
      entityKind: c.entityKind,
      color,
      primaryColor: M.constructBadgeColor(c) ?? color,
      primaryLabel: M.constructBadgeLabel(c).toUpperCase(),
      name: breakWords(
        M.deriveNameFromSymbol(
          c.symbol,
          c.construct,
          c.name,
          c.file,
          c.stereotype,
        ),
      ),
      identity: M.showsIdentityLine(c) ? c.symbol : undefined,
      badges,
    };
  });
  const edges = g.edges.map((e) => ({
    id: e.id,
    source: e.source,
    target: e.target,
    points: e.data?.elkPathPoints,
    path: e.data?.elkPath,
    color: M.edgeColor({
      mechanism: e.data?.mechanism,
      provenance: e.data?.provenance,
    }),
    dashed:
      M.edgeStrokeStyle({
        mechanism: e.data?.mechanism,
        provenance: e.data?.provenance,
      }) === "dashed",
    label: e.data?.mechanism,
    labelX: e.data?.labelX,
    labelY: e.data?.labelY,
  }));
  const names = new Map(
    nodes.map((n) => [n.id, n.name?.replace(/\u200b/g, "")]),
  );
  const trails = (doc.trails ?? []).map((trail) => ({
    id: trail.id,
    title: trail.title,
    steps: trail.steps.map((step) => {
      const edgeId = M.derivedGraphEdgeId(step.from, step.to, step.mechanism);
      if (!edges.some((e) => e.id === edgeId)) {
        console.error(`  ${name}: no edge for step ${edgeId}`);
      }
      return {
        from: step.from,
        to: step.to,
        fromName: names.get(step.from) ?? step.from,
        toName: names.get(step.to) ?? step.to,
        mechanism: step.mechanism,
        annotation: step.annotation,
        symbol: step.symbol,
        edgeId,
      };
    }),
  }));
  writeFileSync(
    `${OUT}${name}.json`,
    JSON.stringify({ name, nodes, edges, trails }, null, 1),
  );
  console.error(name, nodes.length, edges.length, [
    ...new Set(nodes.map((n) => n.type)),
  ]);
}
await dump("pipeline", {
  components: fx.mermaidComponents,
  trails: fx.mermaidEdges.trails,
});
await dump("access", {
  components: fx.accessSurfaceComponents,
  trails: fx.accessSurfaceEdges.trails,
});
await dump(
  "access-collapsed",
  {
    components: fx.accessSurfaceComponents,
    trails: fx.accessSurfaceEdges.trails,
  },
  { cardFramesCollapsed: true },
);
await dump("booking", {
  components: walk.seedComponents,
  trails: walk.seedTrails,
});
// The same model laid out top to bottom, which is what fits a phone held upright.
await dump(
  "booking-vertical",
  { components: walk.seedComponents, trails: walk.seedTrails },
  { layoutDirection: "vertical" },
);
process.exit(0);
