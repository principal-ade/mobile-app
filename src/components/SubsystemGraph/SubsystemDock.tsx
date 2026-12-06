/**
 * The model as it sits in a phone conversation: docked above the thread, small
 * enough that the messages and the composer stay on screen. The Bot's tool
 * calls move it while the person keeps chatting below.
 *
 * It folds down to a single row, so the thread can have the whole screen back.
 */

import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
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
}

export function SubsystemDock({
  graph,
  title,
  steps,
  activeIndex,
  onChangeIndex,
  following,
  collapsed,
  onToggleCollapsed,
  graphHeight = 250,
}: SubsystemDockProps) {
  const { theme } = useTheme();
  const step: GuideStep | undefined = steps[activeIndex];
  const surface = theme.colors.backgroundSecondary ?? theme.colors.background;
  const muted = theme.colors.textMuted ?? theme.colors.textSecondary;
  const position =
    steps.length > 0 ? `${activeIndex + 1} of ${steps.length}` : null;

  return (
    <View
      style={{ borderBottomWidth: 1, borderBottomColor: theme.colors.border }}
    >
      {collapsed ? null : (
        <View style={{ height: graphHeight }}>
          <SubsystemGraphView
            graph={graph}
            controls={false}
            focus={
              step ? { trailId: step.trailId, stepIndex: step.stepIndex } : null
            }
          />
        </View>
      )}

      <View style={[styles.strip, { backgroundColor: surface }]}>
        <Pressable
          onPress={onToggleCollapsed}
          accessibilityRole="button"
          accessibilityLabel={collapsed ? "Show the model" : "Hide the model"}
          style={styles.stripText}
        >
          <Text style={[styles.kicker, { color: muted }]} numberOfLines={1}>
            {collapsed ? "▸ " : "▾ "}
            {title}
            {position ? ` · ${position}` : ""}
            {following ? " · following your Bot" : ""}
          </Text>
          {step ? (
            <Text
              style={[styles.stepTitle, { color: theme.colors.text }]}
              numberOfLines={1}
            >
              {step.title}
            </Text>
          ) : null}
          {step && !collapsed ? (
            <Text style={[styles.stepBody, { color: muted }]} numberOfLines={2}>
              {step.body}
            </Text>
          ) : null}
        </Pressable>
        {steps.length > 1 ? (
          <View style={styles.arrows}>
            {(
              [
                ["‹", "Previous step", -1],
                ["›", "Next step", 1],
              ] as const
            ).map(([glyph, label, delta]) => {
              const target = activeIndex + delta;
              const disabled = target < 0 || target >= steps.length;
              return (
                <Pressable
                  key={label}
                  onPress={() => onChangeIndex(target)}
                  disabled={disabled}
                  accessibilityRole="button"
                  accessibilityLabel={label}
                  style={[
                    styles.arrow,
                    {
                      borderColor: theme.colors.border,
                      opacity: disabled ? 0.35 : 1,
                    },
                  ]}
                >
                  <Text
                    style={[styles.arrowGlyph, { color: theme.colors.text }]}
                  >
                    {glyph}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  strip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingLeft: 14,
    paddingRight: 10,
    paddingVertical: 8,
  },
  stripText: { flex: 1, gap: 2 },
  kicker: { fontSize: 13, fontWeight: "600" },
  stepTitle: { fontSize: 16, fontWeight: "700" },
  stepBody: { fontSize: 14, lineHeight: 19 },
  arrows: { flexDirection: "row", gap: 8 },
  arrow: {
    width: 44,
    height: 44,
    borderWidth: 1,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  arrowGlyph: { fontSize: 24, lineHeight: 28, fontWeight: "500" },
});
