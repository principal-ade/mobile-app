/**
 * The App Store screenshots, as stories. Each story is one store image, in the
 * order it appears on the listing: a caption over the screen it describes.
 *
 * `npm run screenshots` renders every story here at Apple's pixel sizes into
 * `fastlane/screenshots/en-US/`. To change the listing's images, edit the shots
 * below; to see the plan, open this file's stories in Storybook.
 *
 * Everything shown has to be something the shipped app does, so the tab bar
 * and data here follow the app as it is in sign-in-first mode.
 */

import type { Meta, StoryObj } from "@storybook/react-native-web-vite";
import React from "react";
import { StyleSheet, Text, View, useWindowDimensions } from "react-native";
import {
  SafeAreaFrameContext,
  SafeAreaInsetsContext,
} from "react-native-safe-area-context";
import { useTheme } from "@principal-ade/industry-theme";

import { LucideIcon } from "../../components/LucideIcon";
import type { LucideIconName } from "../../components/LucideIcon";
import { AccountView } from "./AccountView";
import { ChatView } from "./ChatView";
import { ConversationsView } from "./ConversationsView";
import type { OpenBotBot, OpenBotConversation, OpenBotMessage } from "./types";

const noop = () => undefined;
const ago = (minutes: number) =>
  new Date(Date.now() - minutes * 60000).toISOString();

const BOTS: OpenBotBot[] = [
  {
    id: "bot-atlas",
    name: "Atlas",
    description: "Knows the codebase inside out",
  },
  {
    id: "bot-relay",
    name: "Relay",
    description: "Release notes and deploy status",
  },
  { id: "bot-scout", name: "Scout", description: "Triage for incoming issues" },
];

const CONVERSATIONS: OpenBotConversation[] = [
  {
    id: "c1",
    name: "Atlas",
    agentIds: ["bot-atlas"],
    lastMessage:
      "The token refresh lives in AuthService, but nothing calls it yet.",
    lastMessageAt: ago(4),
  },
  {
    id: "c2",
    name: "Relay",
    agentIds: ["bot-relay"],
    lastMessage:
      "Version 2.4 went out at 9:12. Two fixes and the new export flow.",
    lastMessageAt: ago(38),
  },
  {
    id: "c3",
    name: "Scout",
    agentIds: ["bot-scout"],
    lastMessage:
      "Three new issues since yesterday, one looks like a duplicate.",
    lastMessageAt: ago(60 * 26),
  },
];

const THREAD: OpenBotMessage[] = [
  {
    id: "m1",
    role: "user",
    content: "Where does the app refresh its tokens?",
    createdAt: ago(9),
    state: "delivered",
  },
  {
    id: "m2",
    role: "assistant",
    createdAt: ago(8),
    content: [
      "It doesn't yet. The refresh call is written but **nothing calls it**.",
      "",
      "- `AuthService.refreshTokens` posts to `/api/auth/refresh`",
      "- `AuthContext.updateTokens` would store the result",
      "- No screen or service triggers either one",
      "",
      "So a session lasts until the access token expires, then every request fails with a 401.",
    ].join("\n"),
  },
];

/** A reply that shows a subsystem model, as the server returns it. */
const MODEL_THREAD: OpenBotMessage[] = [
  {
    id: "s1",
    role: "user",
    content: "How does sign-in work?",
    createdAt: ago(3),
    state: "delivered",
  },
  {
    id: "s2",
    role: "assistant",
    createdAt: ago(2),
    content:
      "Three hops, from the screen to the token store.",
    toolCalls: [
      {
        id: "c1",
        name: "open_subsystem_model",
        args: {
          title: "Sign-in",
          model: {
            components: [
              {
                alias: "screen",
                name: "SignInScreen",
                construct: "function",
                symbol: "SignInScreen",
              },
              {
                alias: "auth",
                name: "AuthService",
                construct: "class",
                symbol: "AuthService",
              },
              {
                alias: "server",
                name: "Auth server",
                construct: "external",
                role: "service",
              },
              {
                alias: "tokens",
                name: "TokenStore",
                construct: "class",
                symbol: "TokenStore",
              },
            ],
            trails: [
              {
                id: "sign-in",
                title: "Sign in",
                steps: [
                  { from: "screen", to: "auth", mechanism: "calls" },
                  { from: "auth", to: "server", mechanism: "calls" },
                  { from: "auth", to: "tokens", mechanism: "writes" },
                ],
              },
            ],
          },
        },
      },
      {
        id: "c2",
        name: "subsystem_model_guided_walkthrough",
        args: {
          question: "How does sign-in work?",
          steps: [
            {
              id: "ask",
              title: "Start sign-in",
              trailId: "sign-in",
              stepIndex: 0,
              body: "The screen hands the code to AuthService.",
            },
            {
              id: "trade",
              title: "Trade the code",
              trailId: "sign-in",
              stepIndex: 1,
              body: "AuthService swaps it for tokens.",
            },
            {
              id: "keep",
              title: "Keep the tokens",
              trailId: "sign-in",
              stepIndex: 2,
              body: "They are written to the store.",
            },
          ],
        },
      },
    ],
  },
];

const WORKING: OpenBotMessage[] = [
  {
    id: "w1",
    role: "user",
    content: "What shipped in 2.4?",
    createdAt: ago(7),
    state: "delivered",
  },
  {
    id: "w2",
    role: "assistant",
    createdAt: ago(6),
    content: [
      "Version 2.4 went out at 9:12 this morning:",
      "",
      "- The new export flow",
      "- A fix for the stuck sync spinner",
      "- A fix for duplicate notifications",
    ].join("\n"),
  },
  {
    id: "w3",
    role: "user",
    content: "Can you also summarise what changed this week?",
    createdAt: ago(0.3),
    state: "running",
  },
];

/** The two tabs the app has in sign-in-first mode. */
const TABS: { key: string; icon: LucideIconName }[] = [
  { key: "Chat", icon: "MessageCircle" },
  { key: "You", icon: "User" },
];

function TabBar({ active }: { active: string }) {
  const { theme } = useTheme();
  return (
    <View
      style={[
        styles.tabBar,
        {
          backgroundColor: theme.colors.background,
          borderTopColor: theme.colors.border,
        },
      ]}
    >
      {TABS.map((tab) => {
        const color =
          tab.key === active ? theme.colors.primary : theme.colors.textMuted;
        return (
          <View key={tab.key} style={styles.tab}>
            <LucideIcon name={tab.icon} size={24} color={color} />
            <Text style={[styles.tabLabel, { color }]}>{tab.key}</Text>
          </View>
        );
      })}
    </View>
  );
}

/**
 * One store image: fills the browser window, which the capture script sizes to
 * the device (a phone-shaped or a tablet-shaped canvas), and scales the screen
 * to fit under the caption.
 */
function Shot({
  caption,
  detail,
  tab,
  phone = { width: 320, height: 600 },
  children,
}: {
  caption: string;
  detail: string;
  /** Which tab is lit, for screens that sit above the tab bar. */
  tab?: string;
  /** Layout size of the screen on the phone canvas; larger fits more, with smaller text. */
  phone?: { width: number; height: number };
  children: React.ReactNode;
}) {
  const { theme } = useTheme();
  const window = useWindowDimensions();
  const tablet = window.width >= 700;
  // The screen is laid out smaller than a real device and scaled up, so its
  // text stays readable at the size the store shows these images.
  const device = tablet ? { width: 560, height: 650 } : phone;
  const captionHeight = window.height * (tablet ? 0.2 : 0.24);
  const scale = Math.min(
    (window.width - (tablet ? 72 : 32)) / device.width,
    (window.height - captionHeight - (tablet ? 36 : 20)) / device.height,
  );
  const bezel = tablet ? 8 : 6;

  return (
    <View
      style={[
        styles.canvas,
        {
          width: window.width,
          height: window.height,
          backgroundColor: theme.colors.surface,
        },
      ]}
    >
      <View style={[styles.captionBlock, { height: captionHeight }]}>
        <Text
          style={[
            styles.caption,
            tablet && styles.captionTablet,
            { color: theme.colors.text },
          ]}
        >
          {caption}
        </Text>
        <Text
          style={[
            styles.detail,
            tablet && styles.detailTablet,
            { color: theme.colors.accent },
          ]}
        >
          {detail}
        </Text>
      </View>
      <View
        style={{
          width: device.width * scale + bezel * 2,
          height: device.height * scale + bezel * 2,
          borderRadius: (tablet ? 22 : 36) * scale + bezel,
          borderWidth: bezel,
          borderColor: "#05101d",
          overflow: "hidden",
          backgroundColor: theme.colors.background,
        }}
      >
        <View
          style={{
            width: device.width,
            height: device.height,
            transform: [{ scale }],
            transformOrigin: "top left",
          }}
        >
          <SafeAreaFrameContext.Provider value={{ x: 0, y: 0, ...device }}>
            <SafeAreaInsetsContext.Provider
              value={{ top: 14, left: 0, right: 0, bottom: 10 }}
            >
              <View style={styles.fill}>{children}</View>
              {tab ? <TabBar active={tab} /> : null}
            </SafeAreaInsetsContext.Provider>
          </SafeAreaFrameContext.Provider>
        </View>
      </View>
    </View>
  );
}

const meta: Meta = {
  title: "Store/Screenshots",
  parameters: { layout: "fullscreen" },
};

export default meta;

type Story = StoryObj;

export const S01Bots: Story = {
  name: "01 Bots",
  render: () => (
    <Shot
      caption="Every Bot, a tap away"
      detail="Pick up any conversation where you left it"
      tab="Chat"
    >
      <ConversationsView
        bots={BOTS}
        conversations={CONVERSATIONS}
        onOpenConversation={noop}
        onStartChat={noop}
      />
    </Shot>
  ),
};

export const S02Model: Story = {
  name: "02 Model",
  render: () => (
    <Shot
      caption="See how the code fits together"
      detail="Your Bot draws it and walks you through"
      phone={{ width: 360, height: 720 }}
    >
      <ChatView
        bot={BOTS[0]}
        messages={MODEL_THREAD}
        onSend={noop}
        onBack={noop}
        initialStop={1}
      />
    </Shot>
  ),
};

export const S03Conversation: Story = {
  name: "03 Conversation",
  render: () => (
    <Shot
      caption="Codebase comprehension in the palm of your hand"
      detail="Ask how the code works"
    >
      <ChatView bot={BOTS[0]} messages={THREAD} onSend={noop} onBack={noop} />
    </Shot>
  ),
};

export const S04Working: Story = {
  name: "04 Working",
  render: () => (
    <Shot
      caption="See your Bot at work"
      detail="A face that shows when it is thinking"
    >
      <ChatView bot={BOTS[1]} messages={WORKING} onSend={noop} onBack={noop} />
    </Shot>
  ),
};

export const S05NewChat: Story = {
  name: "05 New chat",
  render: () => (
    <Shot
      caption="Start with a question"
      detail="Each Bot knows its own corner of the work"
    >
      <ChatView bot={BOTS[1]} messages={[]} onSend={noop} onBack={noop} />
    </Shot>
  ),
};

export const S06You: Story = {
  name: "06 You",
  render: () => (
    <Shot
      caption="Your team of Bots"
      detail="All the Bots you have brought along"
      tab="You"
      phone={{ width: 372, height: 698 }}
    >
      <AccountView bots={BOTS} onOpenBot={noop} onSignOut={noop} />
    </Shot>
  ),
};

const styles = StyleSheet.create({
  canvas: {
    alignItems: "center",
    overflow: "hidden",
  },
  captionBlock: {
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 20,
    gap: 10,
  },
  caption: {
    fontSize: 36,
    lineHeight: 41,
    fontWeight: "800",
    textAlign: "center",
  },
  captionTablet: {
    fontSize: 76,
    lineHeight: 84,
  },
  detail: {
    fontSize: 19,
    lineHeight: 25,
    fontWeight: "500",
    textAlign: "center",
  },
  detailTablet: {
    fontSize: 36,
    lineHeight: 44,
  },
  fill: { flex: 1 },
  tabBar: {
    flexDirection: "row",
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 8,
    paddingBottom: 14,
  },
  tab: {
    flex: 1,
    alignItems: "center",
    gap: 3,
  },
  tabLabel: {
    fontSize: 10,
    fontWeight: "500",
  },
});
