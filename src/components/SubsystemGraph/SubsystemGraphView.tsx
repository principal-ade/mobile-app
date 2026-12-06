/**
 * Native renderer for a laid-out subsystem model: the same nodes, frames, edges
 * and labels the web graph (subsystems-react) draws, at the same positions,
 * built from React Native views and react-native-svg instead of the DOM.
 *
 * Layout is not done here. The graph arrives already positioned (see
 * `types.ts`); this file only draws it and lets the person pan and zoom.
 */

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Animated,
  Easing,
  PanResponder,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import type {
  GestureResponderEvent,
  LayoutChangeEvent,
  StyleProp,
  ViewStyle,
} from "react-native";
import Svg, {
  Circle,
  Defs,
  G,
  Path,
  Pattern,
  Polygon,
  Rect,
} from "react-native-svg";
import { useTheme } from "@principal-ade/industry-theme";

import { BADGE_ICON, GraphIcon, iconForComponent } from "./GraphIcon";
import type {
  GraphComponentNode,
  GraphEdge,
  GraphFocus,
  GraphFrameNode,
  LaidOutSubsystemGraph,
} from "./types";

const MONO = Platform.select({
  ios: "Menlo",
  android: "monospace",
  default: "Menlo, monospace",
});

/** Empty canvas kept around the graph. */
const MARGIN = 48;
/** The dotted background reaches this far past the graph, so panning does not find its edge. */
const BACKDROP = 3000;
const DOT_GAP = 20;

/** Edge label chip, in graph units. Matches the web graph's fixed chip. */
const LABEL_WIDTH = 140;
const LABEL_HEIGHT = 40;

/** Arrowhead size: the web graph's closed marker at a 1.5 stroke. */
const ARROW_LENGTH = 12;
const ARROW_HALF_WIDTH = 9.6;

const MIN_SCALE = 0.1;
const MAX_SCALE = 3;

interface SubsystemGraphViewProps {
  graph: LaidOutSubsystemGraph;
  /**
   * A trail, or one step of it, to bring forward: the rest of the graph dims,
   * the trail's edges are numbered, and the camera moves to frame it.
   */
  focus?: GraphFocus | null;
  /** The node drawn as selected. */
  selectedId?: string | null;
  onSelect?: (id: string) => void;
  /** Open or collapse a container card. */
  onToggleFrame?: (id: string) => void;
  /** Show the zoom buttons. Leave them off where the graph is small. */
  controls?: boolean;
  /** Height at the top and bottom covered by overlays; the focus is framed clear of them. */
  insetTop?: number;
  insetBottom?: number;
  style?: StyleProp<ViewStyle>;
}

interface Bounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

function graphBounds(graph: LaidOutSubsystemGraph): Bounds {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  const grow = (x: number, y: number) => {
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  };
  for (const node of graph.nodes) {
    grow(node.x, node.y);
    grow(node.x + node.width, node.y + node.height);
  }
  for (const edge of graph.edges) {
    for (const point of edge.points ?? []) grow(point.x, point.y);
    grow(edge.labelX - LABEL_WIDTH / 2, edge.labelY - LABEL_HEIGHT / 2);
    grow(edge.labelX + LABEL_WIDTH / 2, edge.labelY + LABEL_HEIGHT / 2);
  }
  if (!Number.isFinite(minX)) return { x: 0, y: 0, width: 1, height: 1 };
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}

/** How faint the parts of the graph outside the focused trail are drawn. */
const OUTSIDE_OPACITY = 0.18;
/** How faint the rest of the trail is drawn while one step is focused. */
const TRAIL_OPACITY = 0.5;

interface ResolvedFocus {
  /** Every node the trail touches. */
  trailNodes: Set<string>;
  /** The trail's edges, each with the numbers of the steps it carries. */
  trailEdges: Map<string, number[]>;
  /** Set while one step is focused. */
  stepNodes?: Set<string>;
  stepEdge?: string;
  /** What the camera should frame. */
  bounds: Bounds | null;
}

function resolveFocus(
  graph: LaidOutSubsystemGraph,
  focus: GraphFocus | null | undefined,
): ResolvedFocus | null {
  const trail = focus && graph.trails?.find((t) => t.id === focus.trailId);
  if (!trail) return null;
  const trailNodes = new Set<string>();
  const trailEdges = new Map<string, number[]>();
  trail.steps.forEach((step, index) => {
    trailNodes.add(step.from);
    trailNodes.add(step.to);
    trailEdges.set(step.edgeId, [
      ...(trailEdges.get(step.edgeId) ?? []),
      index + 1,
    ]);
  });
  const step =
    focus.stepIndex === undefined ? undefined : trail.steps[focus.stepIndex];
  const stepNodes = step ? new Set([step.from, step.to]) : undefined;
  const framedNodes = stepNodes ?? trailNodes;
  const framedEdges = step ? new Set([step.edgeId]) : trailEdges;
  const framed = graphBounds({
    name: graph.name,
    nodes: graph.nodes.filter((node) => framedNodes.has(node.id)),
    edges: graph.edges.filter((edge) => framedEdges.has(edge.id)),
  });
  return {
    trailNodes,
    trailEdges,
    stepNodes,
    stepEdge: step?.edgeId,
    bounds: framed.width > 1 ? framed : null,
  };
}

/** The triangle at an edge's end, pointing along its last segment. */
function arrowPoints(edge: GraphEdge): string | null {
  const points = edge.points ?? [];
  if (points.length < 2) return null;
  const tip = points[points.length - 1];
  // Skip back past any point sitting on the tip, so the direction is defined.
  let from = points[points.length - 2];
  for (let i = points.length - 2; i >= 0; i--) {
    from = points[i];
    if (Math.hypot(tip.x - from.x, tip.y - from.y) > 0.5) break;
  }
  const length = Math.hypot(tip.x - from.x, tip.y - from.y) || 1;
  const ux = (tip.x - from.x) / length;
  const uy = (tip.y - from.y) / length;
  const baseX = tip.x - ux * ARROW_LENGTH;
  const baseY = tip.y - uy * ARROW_LENGTH;
  return [
    `${tip.x},${tip.y}`,
    `${baseX - uy * ARROW_HALF_WIDTH},${baseY + ux * ARROW_HALF_WIDTH}`,
    `${baseX + uy * ARROW_HALF_WIDTH},${baseY - ux * ARROW_HALF_WIDTH}`,
  ].join(" ");
}

function touchDistance(event: GestureResponderEvent): number {
  const [a, b] = event.nativeEvent.touches;
  return Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY);
}

export function SubsystemGraphView({
  graph,
  focus,
  selectedId,
  onSelect,
  onToggleFrame,
  controls = true,
  insetTop = 0,
  insetBottom = 0,
  style,
}: SubsystemGraphViewProps) {
  const { theme } = useTheme();
  const bounds = useMemo(() => graphBounds(graph), [graph]);

  // The camera lives in animated values, so panning and zooming move one view
  // without re-rendering the graph.
  const camera = useRef({ scale: 1, x: 0, y: 0 });
  const scale = useRef(new Animated.Value(1)).current;
  const translateX = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(0)).current;
  const [viewport, setViewport] = useState<{
    width: number;
    height: number;
  } | null>(null);
  const origin = useRef({ x: 0, y: 0 });

  const apply = useCallback(
    (next: { scale: number; x: number; y: number }) => {
      camera.current = next;
      scale.setValue(next.scale);
      translateX.setValue(next.x);
      translateY.setValue(next.y);
    },
    [scale, translateX, translateY],
  );

  /** Move the camera so `rect` fills the view, gliding there when `animate`. */
  const frame = useCallback(
    (
      size: { width: number; height: number },
      rect: Bounds,
      animate: boolean,
    ) => {
      const margin = Math.min(MARGIN, size.width * 0.06);
      const fitted = Math.min(
        (size.width - margin * 2) / rect.width,
        (size.height - insetTop - insetBottom - margin * 2) / rect.height,
        1,
      );
      const next = Math.max(MIN_SCALE, fitted);
      const target = {
        scale: next,
        x: (size.width - rect.width * next) / 2 - rect.x * next,
        y:
          insetTop +
          (size.height - insetTop - insetBottom - rect.height * next) / 2 -
          rect.y * next,
      };
      if (!animate) {
        apply(target);
        return;
      }
      camera.current = target;
      const glide = (value: Animated.Value, toValue: number) =>
        Animated.timing(value, {
          toValue,
          duration: 450,
          easing: Easing.inOut(Easing.cubic),
          useNativeDriver: false,
        });
      Animated.parallel([
        glide(scale, target.scale),
        glide(translateX, target.x),
        glide(translateY, target.y),
      ]).start();
    },
    [apply, scale, translateX, translateY, insetTop, insetBottom],
  );

  const focused = useMemo(() => resolveFocus(graph, focus), [graph, focus]);
  const focusBounds = focused?.bounds ?? bounds;

  // Frame the focus whenever it or the view's size changes. The first framing
  // is immediate, so the graph does not fly in from the corner.
  const framedOnce = useRef(false);
  useEffect(() => {
    if (!viewport) return;
    frame(viewport, focusBounds, framedOnce.current);
    framedOnce.current = true;
  }, [frame, viewport, focusBounds]);

  /** Zoom by `factor`, keeping the point under (`focusX`, `focusY`) still. */
  const zoomAt = useCallback(
    (factor: number, focusX: number, focusY: number) => {
      const current = camera.current;
      const next = Math.min(
        MAX_SCALE,
        Math.max(MIN_SCALE, current.scale * factor),
      );
      const ratio = next / current.scale;
      apply({
        scale: next,
        x: focusX - (focusX - current.x) * ratio,
        y: focusY - (focusY - current.y) * ratio,
      });
    },
    [apply],
  );

  const gesture = useRef({ x: 0, y: 0, distance: 0, touches: 0 });
  const responder = useMemo(
    () =>
      PanResponder.create({
        // Taps go to the nodes; a drag or a second finger takes over.
        onMoveShouldSetPanResponder: (event, state) =>
          event.nativeEvent.touches.length > 1 ||
          Math.abs(state.dx) + Math.abs(state.dy) > 4,
        onPanResponderGrant: (event) => {
          const touches = event.nativeEvent.touches;
          gesture.current = {
            x: touches[0]?.pageX ?? 0,
            y: touches[0]?.pageY ?? 0,
            distance: touches.length > 1 ? touchDistance(event) : 0,
            touches: touches.length,
          };
        },
        onPanResponderMove: (event) => {
          const touches = event.nativeEvent.touches;
          const last = gesture.current;
          if (touches.length !== last.touches) {
            // A finger went down or up: restart from here rather than jump.
            gesture.current = {
              x: touches[0]?.pageX ?? 0,
              y: touches[0]?.pageY ?? 0,
              distance: touches.length > 1 ? touchDistance(event) : 0,
              touches: touches.length,
            };
            return;
          }
          if (touches.length > 1) {
            const distance = touchDistance(event);
            const midX =
              (touches[0].pageX + touches[1].pageX) / 2 - origin.current.x;
            const midY =
              (touches[0].pageY + touches[1].pageY) / 2 - origin.current.y;
            if (last.distance > 0) zoomAt(distance / last.distance, midX, midY);
            gesture.current = { ...last, distance };
            return;
          }
          const touch = touches[0];
          if (!touch) return;
          const current = camera.current;
          apply({
            scale: current.scale,
            x: current.x + touch.pageX - last.x,
            y: current.y + touch.pageY - last.y,
          });
          gesture.current = { ...last, x: touch.pageX, y: touch.pageY };
        },
      }),
    [apply, zoomAt],
  );

  const containerRef = useRef<View>(null);
  const onLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    containerRef.current?.measureInWindow((x, y) => {
      origin.current = { x, y };
    });
    setViewport((current) =>
      current?.width === width && current.height === height
        ? current
        : { width, height },
    );
  };

  /** How strongly to draw a node or edge, given the focus. */
  const emphasis = (inStep: boolean, inTrail: boolean): number => {
    if (!focused) return 1;
    if (focused.stepNodes) {
      return inStep ? 1 : inTrail ? TRAIL_OPACITY : OUTSIDE_OPACITY;
    }
    return inTrail ? 1 : OUTSIDE_OPACITY;
  };
  const nodeEmphasis = (id: string) =>
    emphasis(
      focused?.stepNodes?.has(id) ?? false,
      focused?.trailNodes.has(id) ?? false,
    );
  const edgeEmphasis = (id: string) =>
    emphasis(focused?.stepEdge === id, focused?.trailEdges.has(id) ?? false);
  /** A frame is as strong as the strongest node inside it. */
  const frameEmphasis = (id: string) =>
    Math.max(
      nodeEmphasis(id),
      ...graph.nodes
        .filter((node) => node.parentId === id)
        .map((node) => nodeEmphasis(node.id)),
    );

  const surface = theme.colors.backgroundSecondary ?? theme.colors.background;
  const muted = theme.colors.textMuted ?? theme.colors.textSecondary;

  const frames = graph.nodes.filter(
    (node): node is GraphFrameNode => node.type === "subsystem-group",
  );
  const openFrames = frames.filter((frame) => !frame.collapsed);
  const closedFrames = frames.filter((frame) => frame.collapsed);
  const components = graph.nodes.filter(
    (node): node is GraphComponentNode => node.type === "subsystem-component",
  );

  const frameChrome = (frame: GraphFrameNode) => (
    <View
      key={frame.id}
      pointerEvents="box-none"
      style={[
        styles.frame,
        {
          left: frame.x,
          top: frame.y,
          width: frame.width,
          height: frame.height,
          borderRadius: frame.radius,
          borderColor: frame.color,
          borderStyle: frame.dashed ? "dashed" : "solid",
          opacity: frameEmphasis(frame.id),
          backgroundColor: frame.frame === "card" ? surface : "transparent",
        },
      ]}
    >
      {frame.frame === "card" ? (
        <View style={styles.frameHeader} pointerEvents="none">
          <View style={styles.frameLabelRow}>
            <Text
              style={[styles.frameLabel, { color: theme.colors.text }]}
              numberOfLines={2}
            >
              {/* Break after each slash, as the web card does. */}
              {frame.label.replace(/\//g, "/​")}
            </Text>
            <View style={styles.frameKind}>
              <GraphIcon
                name={frame.icon}
                size={16}
                color={frame.color}
                strokeWidth={2.25}
              />
            </View>
          </View>
          <View style={styles.frameTechRow}>
            <Text
              style={[styles.frameTech, { color: muted }]}
              numberOfLines={1}
            >
              {frame.topLabel}
            </Text>
            <View style={styles.frameCount}>
              <Text style={[styles.frameCountText, { color: muted }]}>
                {frame.count}
              </Text>
              <GraphIcon
                name="Component"
                size={12}
                color={muted}
                strokeWidth={2.25}
              />
            </View>
          </View>
        </View>
      ) : (
        <View
          style={[
            styles.folderBadge,
            { backgroundColor: surface, borderColor: frame.color },
          ]}
        >
          <Text
            style={[styles.folderBadgeText, { color: frame.color }]}
            numberOfLines={1}
          >
            {frame.label}
          </Text>
        </View>
      )}
      {frame.frame === "card" ? (
        <Pressable
          onPress={() => onToggleFrame?.(frame.id)}
          accessibilityRole="button"
          accessibilityLabel={frame.collapsed ? "Show members" : "Hide members"}
          style={[
            styles.frameToggle,
            { borderColor: frame.color, backgroundColor: surface },
          ]}
        >
          <GraphIcon
            name={frame.collapsed ? "Maximize2" : "Minimize2"}
            size={13}
            color={frame.color}
            strokeWidth={2.25}
          />
        </Pressable>
      ) : null}
    </View>
  );

  return (
    <View
      ref={containerRef}
      style={[
        styles.container,
        { backgroundColor: theme.colors.background },
        style,
      ]}
      onLayout={onLayout}
      {...responder.panHandlers}
    >
      <Animated.View
        style={[
          styles.world,
          {
            transform: [{ translateX }, { translateY }, { scale }],
            opacity: viewport ? 1 : 0,
          },
        ]}
      >
        <Svg
          pointerEvents="none"
          style={{
            position: "absolute",
            left: bounds.x - BACKDROP,
            top: bounds.y - BACKDROP,
          }}
          width={bounds.width + BACKDROP * 2}
          height={bounds.height + BACKDROP * 2}
        >
          <Defs>
            <Pattern
              id="subsystem-graph-dots"
              width={DOT_GAP}
              height={DOT_GAP}
              patternUnits="userSpaceOnUse"
            >
              <Circle cx={1} cy={1} r={0.6} fill={theme.colors.border} />
            </Pattern>
          </Defs>
          <Rect width="100%" height="100%" fill="url(#subsystem-graph-dots)" />
        </Svg>

        {openFrames.map(frameChrome)}

        <Svg
          pointerEvents="none"
          style={{
            position: "absolute",
            left: bounds.x - MARGIN,
            top: bounds.y - MARGIN,
          }}
          width={bounds.width + MARGIN * 2}
          height={bounds.height + MARGIN * 2}
          viewBox={`${bounds.x - MARGIN} ${bounds.y - MARGIN} ${bounds.width + MARGIN * 2} ${
            bounds.height + MARGIN * 2
          }`}
        >
          {graph.edges.map((edge) => {
            const arrow = arrowPoints(edge);
            return (
              <G key={edge.id} opacity={edgeEmphasis(edge.id)}>
                <Path
                  d={edge.path}
                  fill="none"
                  stroke={edge.color}
                  strokeWidth={1.5}
                  strokeDasharray={edge.dashed ? "6 4" : undefined}
                />
                {arrow ? <Polygon points={arrow} fill={edge.color} /> : null}
              </G>
            );
          })}
        </Svg>

        {closedFrames.map(frameChrome)}

        {components.map((node) => {
          const external = node.construct === "external";
          const selected = node.id === selectedId;
          return (
            <Pressable
              key={node.id}
              onPress={() => onSelect?.(node.id)}
              style={[
                styles.node,
                {
                  left: node.x,
                  top: node.y,
                  width: node.width,
                  height: node.height,
                  borderRadius: external ? 0 : 8,
                  borderColor: node.color,
                  opacity: nodeEmphasis(node.id),
                  borderWidth: selected ? 4 : 2,
                  // The thicker selected border must not push the content in.
                  paddingTop: selected ? 12 : 14,
                  paddingHorizontal: selected ? 14 : 16,
                  backgroundColor: surface,
                },
              ]}
            >
              <View style={styles.nodePrimary}>
                <GraphIcon
                  name={iconForComponent(node.construct, node.entityKind)}
                  size={node.construct === "function" ? 34 : 24}
                  color={node.primaryColor}
                />
                <Text
                  style={[
                    styles.nodePrimaryLabel,
                    { color: node.primaryColor },
                  ]}
                  numberOfLines={1}
                >
                  {node.primaryLabel}
                </Text>
              </View>
              <Text style={[styles.nodeName, { color: theme.colors.text }]}>
                {node.name}
              </Text>
              {node.identity ? (
                <Text
                  style={[styles.nodeIdentity, { color: node.color }]}
                  numberOfLines={1}
                >
                  {node.identity}
                </Text>
              ) : null}
              {node.badges.length > 0 ? (
                <View style={styles.badgeRow}>
                  {node.badges.map((badge) => (
                    <View
                      key={badge.label}
                      style={[
                        styles.badge,
                        {
                          borderColor: badge.color,
                          borderRadius: external ? 0 : 4,
                        },
                      ]}
                    >
                      <GraphIcon
                        name={BADGE_ICON[badge.icon] ?? "Network"}
                        size={14}
                        color={badge.color}
                      />
                      <Text style={[styles.badgeText, { color: badge.color }]}>
                        {badge.label}
                      </Text>
                    </View>
                  ))}
                </View>
              ) : null}
            </Pressable>
          );
        })}

        {graph.edges.map((edge) => (
          <View
            key={edge.id}
            pointerEvents="none"
            style={[
              styles.edgeLabel,
              {
                left: edge.labelX - LABEL_WIDTH / 2,
                top: edge.labelY - LABEL_HEIGHT / 2,
                borderColor: edge.color,
                backgroundColor: surface,
                opacity: edgeEmphasis(edge.id),
              },
            ]}
          >
            <Text
              style={[styles.edgeLabelText, { color: edge.color }]}
              numberOfLines={1}
            >
              {focused?.trailEdges.has(edge.id)
                ? `${focused.trailEdges.get(edge.id)?.join(", ")}: ${edge.label}`
                : edge.label}
            </Text>
          </View>
        ))}
      </Animated.View>

      {controls ? (
        <View
          style={[
            styles.controls,
            { backgroundColor: surface, borderColor: theme.colors.border },
          ]}
        >
          {(
            [
              [
                "+",
                "Zoom in",
                () =>
                  viewport &&
                  zoomAt(1.25, viewport.width / 2, viewport.height / 2),
              ],
              [
                "−",
                "Zoom out",
                () =>
                  viewport &&
                  zoomAt(0.8, viewport.width / 2, viewport.height / 2),
              ],
              [
                "⤢",
                "Fit to screen",
                () => viewport && frame(viewport, bounds, true),
              ],
            ] as const
          ).map(([glyph, label, onPress]) => (
            <Pressable
              key={label}
              onPress={onPress}
              accessibilityRole="button"
              accessibilityLabel={label}
              style={styles.control}
            >
              <Text style={[styles.controlGlyph, { color: theme.colors.text }]}>
                {glyph}
              </Text>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    overflow: "hidden",
  },
  world: {
    position: "absolute",
    left: 0,
    top: 0,
    transformOrigin: "top left",
  },
  frame: {
    position: "absolute",
    borderWidth: 2,
  },
  frameHeader: {
    paddingVertical: 10 - 2,
    paddingHorizontal: 12 - 2,
    gap: 3,
  },
  frameLabelRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 6,
    height: 40,
  },
  frameLabel: {
    flexShrink: 1,
    fontSize: 16,
    lineHeight: 20,
    fontWeight: "600",
  },
  frameKind: { marginTop: 3 },
  frameTechRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 6,
    height: 18,
  },
  frameTech: {
    flexShrink: 1,
    fontFamily: MONO,
    fontSize: 12,
    fontWeight: "600",
    letterSpacing: 0.5,
  },
  frameCount: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  frameCountText: {
    fontFamily: MONO,
    fontSize: 12,
  },
  frameToggle: {
    position: "absolute",
    right: 6 - 2,
    bottom: 6 - 2,
    width: 22,
    height: 22,
    borderWidth: 1,
    borderRadius: 4,
    alignItems: "center",
    justifyContent: "center",
  },
  folderBadge: {
    position: "absolute",
    left: 12,
    top: -11,
    height: 22,
    paddingHorizontal: 8,
    borderWidth: 1,
    borderRadius: 4,
    justifyContent: "center",
  },
  folderBadgeText: {
    fontFamily: MONO,
    fontSize: 12,
    fontWeight: "600",
  },
  node: {
    position: "absolute",
    alignItems: "center",
    gap: 8,
    shadowColor: "#000",
    shadowOpacity: 0.25,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 1 },
  },
  nodePrimary: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    height: 24,
    maxWidth: "100%",
  },
  nodePrimaryLabel: {
    flexShrink: 1,
    fontFamily: MONO,
    fontSize: 14,
    lineHeight: 16,
    fontWeight: "600",
    letterSpacing: 0.25,
  },
  nodeName: {
    fontSize: 16,
    lineHeight: 19.2,
    fontWeight: "600",
    textAlign: "center",
    maxWidth: "100%",
  },
  nodeIdentity: {
    fontFamily: MONO,
    fontSize: 12,
    marginTop: 1,
    textAlign: "center",
    maxWidth: "100%",
  },
  badgeRow: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 6,
  },
  badge: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    height: 22,
    paddingHorizontal: 8,
    borderWidth: 1,
  },
  badgeText: {
    fontFamily: MONO,
    fontSize: 14,
    lineHeight: 17,
    fontWeight: "700",
    letterSpacing: 0.5,
    textTransform: "uppercase",
  },
  edgeLabel: {
    position: "absolute",
    width: LABEL_WIDTH,
    height: LABEL_HEIGHT,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 4,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 8,
  },
  edgeLabelText: {
    fontFamily: MONO,
    fontSize: 14,
    fontWeight: "500",
  },
  controls: {
    position: "absolute",
    left: 12,
    bottom: 12,
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 8,
    overflow: "hidden",
  },
  control: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  controlGlyph: {
    fontSize: 18,
    fontWeight: "500",
  },
});
