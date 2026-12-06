import type { Meta, StoryObj } from "@storybook/react-native-web-vite";
import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  Easing,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { useTheme } from "@principal-ade/industry-theme";

import { useAgentWalkthrough } from "./agentWalkthrough";
import type { GuideStep, WalkthroughToolCall } from "./agentWalkthrough";
import bookingVertical from "./fixtures/booking-vertical.json";
import booking from "./fixtures/booking.json";
import { SubsystemDock } from "./SubsystemDock";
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

/**
 * A longer exchange for the phone: after the Bot's walk, the person asks a
 * follow-up in the thread and the Bot answers by moving the model.
 * `wait` is how long after the previous event this one arrives.
 */
const PHONE_SCRIPT: (ScriptEvent & { wait: number })[] = [
  { ...SCRIPT[0], wait: 600 },
  {
    kind: "bot",
    text: "I will show the whole flow, then walk it hop by hop.",
    wait: 1000,
  },
  { ...SCRIPT[2], wait: 700 },
  { ...SCRIPT[3], wait: 700 },
  { ...SCRIPT[4], wait: 1200 },
  {
    kind: "bot",
    text: "Confirmation is the last hop of booking. Cancelling stops at the store, so nothing sends a refund.",
    wait: 4 * 1800 + 1200,
  },
  {
    kind: "user",
    text: "Where exactly does the booking get saved?",
    wait: 2200,
  },
  {
    kind: "tool",
    summary: "Showed the Persist step",
    wait: 1200,
    call: {
      tool: "subsystem_model_walkthrough_steps",
      args: { pauseMs: 0, stepIds: ["persist"] },
    },
  },
  {
    kind: "bot",
    text: "Here: checkoutApi() writes it to BookingStore. Everything after reads from there.",
    wait: 900,
  },
];

/** Phone: the model docks above the thread, and the conversation drives it. */
function PhoneChat({ below = false }: { below?: boolean }) {
  const { theme } = useTheme();
  const { state, handleToolCall, goTo, reset } = useAgentWalkthrough();
  const [played, setPlayed] = useState(0);
  const [collapsed, setCollapsed] = useState(false);
  // The thread: what was said, plus each stop the Bot showed, in its words.
  const [log, setLog] = useState<
    (ScriptEvent | { kind: "stop"; index: number })[]
  >([]);
  const byHand = useRef(false);
  // With the model under the thread, the composer shrinks to a button on the
  // graph until the person asks for it.
  const [composerOpen, setComposerOpen] = useState(false);
  const composerShown = !(below && state.open && !collapsed) || composerOpen;
  const composer = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    Animated.timing(composer, {
      toValue: composerShown ? 1 : 0,
      duration: 260,
      easing: Easing.out(Easing.cubic),
      useNativeDriver: false,
    }).start();
  }, [composer, composerShown]);
  const thread = useRef<ScrollView>(null);

  useEffect(() => {
    if (played >= PHONE_SCRIPT.length) return;
    const event = PHONE_SCRIPT[played];
    const timer = setTimeout(() => {
      if (event.kind === "tool") handleToolCall(event.call);
      setLog((current) => [...current, event]);
      setPlayed(played + 1);
    }, event.wait);
    return () => clearTimeout(timer);
  }, [played, handleToolCall]);

  // A stop the Bot moves to is said in the thread. One the person steps to is not.
  const activeStop = state.steps.length > 0 ? state.activeIndex : -1;
  useEffect(() => {
    if (activeStop < 0) return;
    if (byHand.current) {
      byHand.current = false;
      return;
    }
    setLog((current) => [...current, { kind: "stop", index: activeStop }]);
  }, [activeStop]);
  const stepTo = (index: number) => {
    byHand.current = index !== state.activeIndex;
    goTo(index);
  };

  const surface = theme.colors.backgroundSecondary;
  const dock = state.open ? (
    <SubsystemDock
      graph={TALL_GRAPH}
      title="Booking model"
      steps={state.steps}
      activeIndex={state.activeIndex}
      onChangeIndex={stepTo}
      following={state.following}
      collapsed={collapsed}
      onToggleCollapsed={() => setCollapsed((value) => !value)}
      edge={below ? "top" : "bottom"}
      accessory={
        below && !composerOpen ? (
          <Pressable
            onPress={() => setComposerOpen(true)}
            accessibilityRole="button"
            accessibilityLabel="Write a message"
            style={{
              width: 44,
              height: 44,
              borderRadius: 22,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: theme.colors.primary,
            }}
          >
            <Text
              style={{
                color: theme.colors.background,
                fontSize: 20,
                fontWeight: "700",
              }}
            >
              ✎
            </Text>
          </Pressable>
        ) : undefined
      }
    />
  ) : null;
  return (
    <View
      style={{
        width: 390,
        height: 800,
        backgroundColor: theme.colors.background,
      }}
    >
      <View
        style={{
          flexDirection: "row",
          justifyContent: "space-between",
          padding: 14,
          borderBottomWidth: 1,
          borderBottomColor: theme.colors.border,
        }}
      >
        <Text
          style={{ color: theme.colors.text, fontSize: 17, fontWeight: "700" }}
        >
          Atlas
        </Text>
        <Pressable
          onPress={() => {
            reset();
            setLog([]);
            setCollapsed(false);
            setComposerOpen(false);
            setPlayed(0);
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

      {below ? null : dock}

      <ScrollView
        ref={thread}
        style={{ flex: 1 }}
        contentContainerStyle={{ padding: 14, gap: 10 }}
        onLayout={() => thread.current?.scrollToEnd({ animated: false })}
        onContentSizeChange={() =>
          thread.current?.scrollToEnd({ animated: true })
        }
      >
        {log.map((event, index) =>
          event.kind === "stop" ? (
            <Pressable
              key={index}
              onPress={() => {
                setCollapsed(false);
                stepTo(event.index);
              }}
              style={{
                borderLeftWidth: 3,
                borderLeftColor:
                  event.index === state.activeIndex
                    ? theme.colors.primary
                    : theme.colors.border,
                paddingLeft: 10,
                gap: 2,
              }}
            >
              <Text
                style={{
                  color: theme.colors.text,
                  fontSize: 15,
                  fontWeight: "700",
                }}
              >
                {state.steps[event.index]?.title}
              </Text>
              <Text
                style={{
                  color: theme.colors.text,
                  fontSize: 15,
                  lineHeight: 21,
                }}
              >
                {state.steps[event.index]?.body}
              </Text>
            </Pressable>
          ) : event.kind === "tool" ? (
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
                  fontSize: 16,
                  lineHeight: 22,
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

      {below ? dock : null}

      <Animated.View
        pointerEvents={composerShown ? "auto" : "none"}
        style={{
          height: composer.interpolate({
            inputRange: [0, 1],
            outputRange: [0, 70],
          }),
          opacity: composer,
          overflow: "hidden",
        }}
      >
        <View
          style={{
            margin: 12,
            height: 46,
            borderRadius: 23,
            borderWidth: 1,
            borderColor: theme.colors.border,
            backgroundColor: surface,
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            paddingHorizontal: 16,
          }}
        >
          <Text style={{ color: theme.colors.textMuted, fontSize: 16 }}>
            Message Atlas
          </Text>
          {below && composerOpen ? (
            <Pressable onPress={() => setComposerOpen(false)} hitSlop={10}>
              <Text
                style={{
                  color: theme.colors.accent,
                  fontSize: 15,
                  fontWeight: "600",
                }}
              >
                Done
              </Text>
            </Pressable>
          ) : null}
        </View>
      </Animated.View>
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

/** Phone, in a conversation: the model docks above the thread and the Bot moves it as you talk. */
export const PhoneChatDriven: Story = { render: () => <PhoneChat /> };

/**
 * Phone, with the model under the thread: it opens where the composer was, and
 * the composer shrinks to a button on the graph until it is wanted.
 */
export const PhoneChatModelBelow: Story = { render: () => <PhoneChat below /> };
