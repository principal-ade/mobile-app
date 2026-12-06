import type { Meta, StoryObj } from "@storybook/react-native-web-vite";
import React, { useEffect, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { useTheme } from "@principal-ade/industry-theme";

import { useAgentWalkthrough } from "./agentWalkthrough";
import type { GuideStep, WalkthroughToolCall } from "./agentWalkthrough";
import bookingVertical from "./fixtures/booking-vertical.json";
import booking from "./fixtures/booking.json";
import { SubsystemWalkthrough } from "./SubsystemWalkthrough";
import type { LaidOutSubsystemGraph } from "./types";

const GRAPH = booking as LaidOutSubsystemGraph;
const TALL_GRAPH = bookingVertical as LaidOutSubsystemGraph;
const QUESTION =
  "Where does confirmation happen, and what is missing for refunds?";

const STEPS: GuideStep[] = [
  {
    id: "frame",
    title: "The booking flow",
    trailId: "wt-book",
    body: "Booking a slot takes three hops, from the page to the confirmation email.",
  },
  {
    id: "submit",
    title: "Submit",
    trailId: "wt-book",
    stepIndex: 0,
    body: "The page sends the selected slot to the API. Nothing is saved yet.",
  },
  {
    id: "persist",
    title: "Persist",
    trailId: "wt-book",
    stepIndex: 1,
    body: "The API writes the booking. This is the source of truth for the next hop.",
  },
  {
    id: "confirm",
    title: "Confirm",
    trailId: "wt-book",
    stepIndex: 2,
    body: "The store sends the confirmation email.",
    guidance: "This hop is how the person booking knows it worked.",
  },
  {
    id: "cancel",
    title: "Compare with cancel",
    trailId: "wt-cancel",
    stepIndex: 1,
    body: "Cancelling stops at the store. Nothing in the model sends a refund.",
  },
];

/** What a Bot would send, in order: its words, and the tool calls that drive the graph. */
type ScriptEvent =
  | { kind: "user" | "bot"; text: string }
  | { kind: "tool"; summary: string; call: WalkthroughToolCall };

const SCRIPT: ScriptEvent[] = [
  {
    kind: "user",
    text: "Walk me through how a booking is confirmed, then tell me what is missing for refunds.",
  },
  {
    kind: "bot",
    text: "I found the path. I will show the whole flow, then walk it hop by hop.",
  },
  {
    kind: "tool",
    summary: "Opened the booking model",
    call: { tool: "open_subsystem_model" },
  },
  {
    kind: "tool",
    summary: "Prepared a 5-step walkthrough",
    call: {
      tool: "subsystem_model_guided_walkthrough",
      args: { question: QUESTION, steps: STEPS },
    },
  },
  {
    kind: "tool",
    summary: "Walking the steps",
    call: {
      tool: "subsystem_model_walkthrough_steps",
      args: { pauseMs: 1800, stepIds: STEPS.map((step) => step.id) },
    },
  },
];

function Manual({ width, height }: { width: number; height: number }) {
  const graph = height > width ? TALL_GRAPH : GRAPH;
  const [index, setIndex] = useState(0);
  return (
    <View style={{ width, height }}>
      <SubsystemWalkthrough
        graph={graph}
        question={QUESTION}
        steps={STEPS}
        activeIndex={index}
        onChangeIndex={setIndex}
      />
    </View>
  );
}

/** Plays the script the way a live conversation would arrive. */
function AgentDriven() {
  const { theme } = useTheme();
  const { state, handleToolCall, goTo, reset } = useAgentWalkthrough();
  const [played, setPlayed] = useState(0);

  useEffect(() => {
    if (played >= SCRIPT.length) return;
    const timer = setTimeout(() => {
      const event = SCRIPT[played];
      if (event.kind === "tool") handleToolCall(event.call);
      setPlayed(played + 1);
    }, 900);
    return () => clearTimeout(timer);
  }, [played, handleToolCall]);

  const surface = theme.colors.backgroundSecondary;
  return (
    <View
      style={{
        flexDirection: "row",
        height: 760,
        backgroundColor: theme.colors.background,
      }}
    >
      <View
        style={{
          width: 340,
          borderRightWidth: 1,
          borderRightColor: theme.colors.border,
        }}
      >
        <ScrollView contentContainerStyle={{ padding: 14, gap: 10 }}>
          {SCRIPT.slice(0, played).map((event, index) =>
            event.kind === "tool" ? (
              <Text
                key={index}
                style={{ color: theme.colors.textMuted, fontSize: 14 }}
              >
                ◆ {event.summary}
              </Text>
            ) : (
              <View
                key={index}
                style={{
                  alignSelf: event.kind === "user" ? "flex-end" : "flex-start",
                  maxWidth: "88%",
                  padding: 10,
                  borderRadius: 14,
                  backgroundColor:
                    event.kind === "user" ? theme.colors.primary : surface,
                }}
              >
                <Text
                  style={{
                    fontSize: 15,
                    lineHeight: 21,
                    color:
                      event.kind === "user"
                        ? theme.colors.background
                        : theme.colors.text,
                  }}
                >
                  {event.text}
                </Text>
              </View>
            ),
          )}
        </ScrollView>
        <Pressable
          onPress={() => {
            reset();
            setPlayed(0);
          }}
          style={{
            padding: 14,
            borderTopWidth: 1,
            borderTopColor: theme.colors.border,
          }}
        >
          <Text
            style={{
              color: theme.colors.accent,
              fontSize: 15,
              fontWeight: "600",
            }}
          >
            Replay
          </Text>
        </Pressable>
      </View>
      {state.open ? (
        <SubsystemWalkthrough
          graph={GRAPH}
          question={state.question}
          steps={state.steps}
          activeIndex={state.activeIndex}
          onChangeIndex={goTo}
          following={state.following}
        />
      ) : (
        <View style={{ flex: 1 }} />
      )}
    </View>
  );
}

const meta: Meta = {
  title: "Subsystem/Walkthrough",
  parameters: { layout: "fullscreen" },
};

export default meta;

type Story = StoryObj;

/** Phone size: the person steps through themselves, on a top-to-bottom layout. */
export const Phone: Story = {
  render: () => <Manual width={390} height={760} />,
};

/** Tablet split: the conversation on the left drives the model on the right. */
export const BotDriven: Story = { render: () => <AgentDriven /> };
