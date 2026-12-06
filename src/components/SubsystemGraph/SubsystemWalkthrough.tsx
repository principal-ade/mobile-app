/**
 * A guided walk through a subsystem model: the graph above, and below it the
 * current stop in the Bot's words, with the hop it is about.
 */

import React from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import type { StyleProp, ViewStyle } from "react-native";
import { useTheme } from "@principal-ade/industry-theme";

import type { GuideStep } from "./agentWalkthrough";
import { SubsystemGraphView } from "./SubsystemGraphView";
import type { LaidOutSubsystemGraph } from "./types";

const MONO = Platform.select({
  ios: "Menlo",
  android: "monospace",
  default: "Menlo, monospace",
});

interface SubsystemWalkthroughProps {
  graph: LaidOutSubsystemGraph;
  /** The question the walkthrough answers. */
  question?: string;
  steps: GuideStep[];
  activeIndex: number;
  onChangeIndex: (index: number) => void;
  /** The Bot is moving through the stops itself. */
  following?: boolean;
  style?: StyleProp<ViewStyle>;
}

export function SubsystemWalkthrough({
  graph,
  question,
  steps,
  activeIndex,
  onChangeIndex,
  following,
  style,
}: SubsystemWalkthroughProps) {
  const { theme } = useTheme();
  const step: GuideStep | undefined = steps[activeIndex];
  const trail = step
    ? graph.trails?.find((candidate) => candidate.id === step.trailId)
    : undefined;
  const hop =
    step?.stepIndex === undefined ? undefined : trail?.steps[step.stepIndex];
  const hopColor = hop
    ? (graph.edges.find((edge) => edge.id === hop.edgeId)?.color ??
      theme.colors.accent)
    : theme.colors.accent;
  const surface = theme.colors.backgroundSecondary ?? theme.colors.background;
  const muted = theme.colors.textMuted ?? theme.colors.textSecondary;
  const atStart = activeIndex <= 0;
  const atEnd = activeIndex >= steps.length - 1;

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: theme.colors.background },
        style,
      ]}
    >
      {question ? (
        <View
          style={[styles.question, { borderBottomColor: theme.colors.border }]}
        >
          <Text style={[styles.questionText, { color: theme.colors.text }]}>
            {question}
          </Text>
        </View>
      ) : null}

      <SubsystemGraphView
        graph={graph}
        focus={
          step ? { trailId: step.trailId, stepIndex: step.stepIndex } : null
        }
      />

      {step ? (
        <View
          style={[
            styles.guide,
            { backgroundColor: surface, borderTopColor: theme.colors.border },
          ]}
        >
          <View style={styles.guideHeader}>
            <Text style={[styles.counter, { color: muted }]}>
              {following ? "Following your Bot · " : ""}
              {activeIndex + 1} of {steps.length}
            </Text>
            {trail ? (
              <Text style={[styles.trail, { color: muted }]} numberOfLines={1}>
                {trail.title}
              </Text>
            ) : null}
          </View>

          <Text style={[styles.title, { color: theme.colors.text }]}>
            {step.title}
          </Text>
          <Text style={[styles.body, { color: theme.colors.text }]}>
            {step.body}
          </Text>

          {hop ? (
            <View style={[styles.hop, { borderLeftColor: hopColor }]}>
              <Text style={[styles.hopLine, { color: theme.colors.text }]}>
                {hop.fromName}{" "}
                <Text style={{ color: hopColor }}>{hop.mechanism}</Text>{" "}
                {hop.toName}
              </Text>
              {hop.annotation ? (
                <Text style={[styles.hopNote, { color: muted }]}>
                  {hop.annotation}
                </Text>
              ) : null}
            </View>
          ) : null}

          {step.guidance ? (
            <View
              style={[
                styles.guidance,
                {
                  borderColor: theme.colors.primary,
                  backgroundColor: theme.colors.background,
                },
              ]}
            >
              <Text style={[styles.guidanceText, { color: theme.colors.text }]}>
                {step.guidance}
              </Text>
            </View>
          ) : null}

          <View style={styles.buttons}>
            <Pressable
              onPress={() => onChangeIndex(activeIndex - 1)}
              disabled={atStart}
              accessibilityRole="button"
              style={[
                styles.button,
                {
                  borderColor: theme.colors.border,
                  opacity: atStart ? 0.4 : 1,
                },
              ]}
            >
              <Text style={[styles.buttonText, { color: theme.colors.text }]}>
                Previous
              </Text>
            </Pressable>
            <Pressable
              onPress={() => onChangeIndex(activeIndex + 1)}
              disabled={atEnd}
              accessibilityRole="button"
              style={[
                styles.button,
                {
                  borderColor: theme.colors.primary,
                  backgroundColor: theme.colors.primary,
                  opacity: atEnd ? 0.4 : 1,
                },
              ]}
            >
              <Text
                style={[styles.buttonText, { color: theme.colors.background }]}
              >
                Next
              </Text>
            </Pressable>
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  question: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  questionText: { fontSize: 16, lineHeight: 22, fontWeight: "600" },
  guide: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 16,
    gap: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  guideHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
  },
  counter: { fontSize: 13, fontWeight: "600" },
  trail: { flexShrink: 1, fontSize: 13 },
  title: { fontSize: 18, fontWeight: "700" },
  body: { fontSize: 16, lineHeight: 22 },
  hop: { borderLeftWidth: 3, paddingLeft: 10, gap: 2 },
  hopLine: { fontFamily: MONO, fontSize: 14, lineHeight: 20 },
  hopNote: { fontSize: 14, lineHeight: 20 },
  guidance: { borderWidth: 1, borderRadius: 8, padding: 10 },
  guidanceText: { fontSize: 14, lineHeight: 20 },
  buttons: { flexDirection: "row", gap: 10, marginTop: 4 },
  button: {
    flex: 1,
    height: 44,
    borderWidth: 1,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonText: { fontSize: 16, fontWeight: "600" },
});
