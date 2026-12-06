/**
 * The model as it sits in a phone conversation: docked above the thread, small
 * enough that the messages and the composer stay on screen. The Bot's tool
 * calls move it while the person keeps chatting below.
 *
 * The only controls on it are a stepper and Hide; what each stop means is the
 * Bot's to say in the thread. It folds down to a single row, so the thread can
 * have the whole screen back.
 */

import React, { useEffect, useRef } from "react";
import {
  Animated,
  Easing,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useTheme } from "@principal-ade/industry-theme";

import type { GuideStep } from "./agentWalkthrough";
import { SubsystemGraphView } from "./SubsystemGraphView";
import type { LaidOutSubsystemGraph } from "./types";

interface SubsystemDockProps {
  graph: LaidOutSubsystemGraph;
  /** What to call the model in the folded row. */
  title: string;
  steps: GuideStep[];
  activeIndex: number;
  onChangeIndex: (index: number) => void;
  /** The Bot is moving through the stops itself. */
  following?: boolean;
  collapsed: boolean;
  onToggleCollapsed: () => void;
  /** Height of the graph while open. */
  graphHeight?: number;
  /** Which edge meets the thread: the dock sits above it (`bottom`) or under it (`top`). */
  edge?: "top" | "bottom";
  /** Something small to float at the graph's bottom right, such as a reply button. */
  accessory?: React.ReactNode;
}

/** Height of the dock when folded to one row. */
const FOLDED_HEIGHT = 46;

export function SubsystemDock({
  graph,
  title,
  steps,
  activeIndex,
  onChangeIndex,
  following,
  collapsed,
  onToggleCollapsed,
  graphHeight = 300,
  edge = "bottom",
  accessory,
}: SubsystemDockProps) {
  const { theme } = useTheme();
  const step: GuideStep | undefined = steps[activeIndex];
  const surface = theme.colors.backgroundSecondary ?? theme.colors.background;
  const muted = theme.colors.textMuted ?? theme.colors.textSecondary;

  const arrow = (delta: number, glyph: string, label: string) => {
    const target = activeIndex + delta;
    const disabled = target < 0 || target >= steps.length;
    return (
      <Pressable
        onPress={() => onChangeIndex(target)}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={label}
        hitSlop={8}
        style={[styles.arrow, { opacity: disabled ? 0.3 : 1 }]}
      >
        <Text style={[styles.arrowGlyph, { color: theme.colors.text }]}>
          {glyph}
        </Text>
      </Pressable>
    );
  };
  /** The dock is under the thread, so the thread's words are above it. */
  const under = edge === "top";
  const chip = { backgroundColor: surface, borderColor: theme.colors.border };

  // One value drives the whole dock: its height. It grows from nothing when the
  // model first appears, and moves between the folded row and the open graph.
  // The graph keeps its full size underneath and is revealed, so it does not
  // re-frame itself on every frame of the change.
  const target = collapsed ? FOLDED_HEIGHT : graphHeight;
  const height = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.timing(height, {
      toValue: target,
      duration: 320,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [height, target]);
  const graphOpacity = height.interpolate({
    inputRange: [FOLDED_HEIGHT, FOLDED_HEIGHT + 90],
    outputRange: [0, 1],
    extrapolate: "clamp",
  });
  const foldedOpacity = height.interpolate({
    inputRange: [FOLDED_HEIGHT, FOLDED_HEIGHT + 50],
    outputRange: [1, 0],
    extrapolate: "clamp",
  });

  return (
    <Animated.View
      style={{
        height,
        overflow: "hidden",
        borderColor: theme.colors.border,
        borderBottomWidth: edge === "bottom" ? 1 : 0,
        borderTopWidth: edge === "top" ? 1 : 0,
      }}
    >
      <Animated.View
        pointerEvents={collapsed ? "none" : "auto"}
        style={{ height: graphHeight, opacity: graphOpacity }}
      >
        <SubsystemGraphView
          graph={graph}
          controls={false}
          insetTop={under ? 56 : 36}
          insetBottom={under || steps.length > 1 ? 56 : 0}
          focus={
            step ? { trailId: step.trailId, stepIndex: step.stepIndex } : null
          }
        />

        <View
          style={[styles.top, under ? styles.chromeUnder : styles.chromeOver]}
          pointerEvents="box-none"
        >
          {following ? (
            <View style={[styles.pill, chip]}>
              <View
                style={[styles.dot, { backgroundColor: theme.colors.primary }]}
              />
              <Text style={[styles.pillText, { color: theme.colors.text }]}>
                Your Bot is showing you
              </Text>
            </View>
          ) : (
            <View />
          )}
          <Pressable
            onPress={onToggleCollapsed}
            accessibilityRole="button"
            accessibilityLabel="Hide the model"
            hitSlop={8}
            style={[styles.pill, chip]}
          >
            <Text style={[styles.pillText, { color: theme.colors.text }]}>
              Hide
            </Text>
          </Pressable>
        </View>

        {step && steps.length > 1 ? (
          <View
            style={[
              styles.bottom,
              under ? styles.stepperUnder : styles.stepperOver,
            ]}
            pointerEvents="box-none"
          >
            <View style={[styles.stepper, chip]}>
              {arrow(-1, "‹", "Previous step")}
              <View style={styles.stepperMiddle}>
                <Text
                  style={[styles.stepTitle, { color: theme.colors.text }]}
                  numberOfLines={1}
                >
                  {step.title}
                </Text>
                <View style={styles.pips}>
                  {steps.map((each, index) => (
                    <View
                      key={each.id}
                      style={[
                        styles.pip,
                        index === activeIndex
                          ? { width: 16, backgroundColor: theme.colors.primary }
                          : { width: 6, backgroundColor: muted, opacity: 0.45 },
                      ]}
                    />
                  ))}
                </View>
              </View>
              {arrow(1, "›", "Next step")}
            </View>
          </View>
        ) : null}
        {accessory ? (
          <View style={styles.accessory} pointerEvents="box-none">
            {accessory}
          </View>
        ) : null}
      </Animated.View>
      <Animated.View
        pointerEvents={collapsed ? "auto" : "none"}
        style={[styles.foldedLayer, { opacity: foldedOpacity }]}
      >
        <Pressable
          onPress={onToggleCollapsed}
          accessibilityRole="button"
          accessibilityLabel="Show the model"
          style={[styles.folded, { backgroundColor: surface }]}
        >
          <Text
            style={[styles.foldedText, { color: theme.colors.text }]}
            numberOfLines={1}
          >
            {title}
            {step ? (
              <Text style={{ color: muted }}> · {step.title}</Text>
            ) : null}
          </Text>
          <Text style={[styles.foldedAction, { color: theme.colors.accent }]}>
            Show
          </Text>
        </Pressable>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  folded: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    height: FOLDED_HEIGHT,
    paddingHorizontal: 14,
  },
  foldedLayer: { position: "absolute", top: 0, left: 0, right: 0 },
  foldedText: { flex: 1, fontSize: 15, fontWeight: "600" },
  foldedAction: { fontSize: 15, fontWeight: "600" },
  top: {
    position: "absolute",
    left: 10,
    right: 10,
    flexDirection: "row",
    justifyContent: "space-between",
  },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    height: 28,
    paddingHorizontal: 10,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
  },
  pillText: { fontSize: 13, fontWeight: "600" },
  dot: { width: 7, height: 7, borderRadius: 4 },
  // Under the thread, the stepper moves up beside the Bot's words and the rest
  // drops to the bottom row, level with the accessory.
  chromeUnder: {
    bottom: 16,
    flexDirection: "row-reverse",
    justifyContent: "flex-end",
    gap: 8,
  },
  chromeOver: { top: 8 },
  stepperOver: { bottom: 8 },
  stepperUnder: { top: 8 },
  accessory: { position: "absolute", right: 10, bottom: 8 },
  bottom: {
    position: "absolute",
    left: 0,
    right: 0,
    alignItems: "center",
    paddingHorizontal: 10,
  },
  stepper: {
    flexDirection: "row",
    alignItems: "center",
    height: 44,
    borderRadius: 22,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 4,
    // A long step title is cut short rather than pushing the arrows off screen.
    maxWidth: "100%",
  },
  stepperMiddle: {
    alignItems: "center",
    gap: 4,
    minWidth: 150,
    flexShrink: 1,
    paddingHorizontal: 6,
  },
  stepTitle: { fontSize: 14, fontWeight: "700", maxWidth: "100%" },
  pips: { flexDirection: "row", gap: 4 },
  pip: { height: 4, borderRadius: 2 },
  arrow: {
    width: 36,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  arrowGlyph: { fontSize: 24, lineHeight: 26, fontWeight: "500" },
});
