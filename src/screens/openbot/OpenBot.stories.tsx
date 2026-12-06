import type { Meta, StoryObj } from '@storybook/react-native-web-vite';
import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaFrameContext, SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { useTheme } from '@principal-ade/industry-theme';

import { LucideIcon } from '../../components/LucideIcon';
import type { LucideIconName } from '../../components/LucideIcon';
import { AccountView } from './AccountView';
import { ChatView } from './ChatView';
import { ConnectGitHubGate } from './ConnectGitHubGate';
import { ConversationsView } from './ConversationsView';
import { SignInView } from './SignInView';
import type {
  GitHubConnection,
  OpenBotBot,
  OpenBotConversation,
  OpenBotMessage,
} from './types';

const ago = (minutes: number) => new Date(Date.now() - minutes * 60000).toISOString();

const BOTS: OpenBotBot[] = [
  { id: 'bot-atlas', name: 'Atlas', description: 'Knows the codebase and its trails' },
  { id: 'bot-relay', name: 'Relay', description: 'Release notes and deploy status' },
  { id: 'bot-scout', name: 'Scout', description: 'Triage for incoming issues' },
];

const CONVERSATIONS: OpenBotConversation[] = [
  {
    id: 'c1',
    name: 'Atlas',
    agentIds: ['bot-atlas'],
    lastMessage: 'The token refresh lives in AuthService, but nothing calls it yet.',
    lastMessageAt: ago(4),
  },
  {
    id: 'c2',
    name: 'Relay',
    agentIds: ['bot-relay'],
    working: true,
    lastMessageAt: ago(1),
  },
  {
    id: 'c3',
    name: 'Scout',
    agentIds: ['bot-scout'],
    lastMessage: 'Three new issues since yesterday, one looks like a duplicate.',
    lastMessageAt: ago(60 * 26),
  },
];

const THREAD: OpenBotMessage[] = [
  {
    id: 'm1',
    role: 'user',
    content: 'Where does the app refresh its tokens?',
    createdAt: ago(9),
    state: 'delivered',
  },
  {
    id: 'm2',
    role: 'assistant',
    createdAt: ago(8),
    content: [
      'It doesn\'t yet. The refresh call is written but **nothing calls it**.',
      '',
      '- `AuthService.refreshTokens` posts to `/api/auth/refresh`',
      '- `AuthContext.updateTokens` would store the result',
      '- No screen or service triggers either one',
      '',
      'So a session lasts until the access token expires, then every request fails with a 401.',
    ].join('\n'),
  },
  {
    id: 'm3',
    role: 'user',
    content: 'What would the fix look like?',
    createdAt: ago(6),
    state: 'delivered',
  },
  {
    id: 'm4',
    role: 'assistant',
    createdAt: ago(5),
    content: [
      'Retry once on a 401, behind a single shared refresh so two requests can\'t race:',
      '',
      '```ts',
      'let refreshing: Promise<Tokens> | null = null;',
      '',
      'function refreshOnce() {',
      '  refreshing ??= refresh().finally(() => {',
      '    refreshing = null;',
      '  });',
      '  return refreshing;',
      '}',
      '```',
      '',
      'There is a trail for the sign-in flow if you want to walk it first: *Mobile sign-in, end to end*, six stops.',
    ].join('\n'),
  },
];

const withLast = (content: string, state: OpenBotMessage['state']): OpenBotMessage[] => [
  ...THREAD,
  { id: 'm5', role: 'user', content, state, createdAt: ago(0.2) },
];

const ACCOUNT = { name: 'Sam Rivera', email: 'sam@example.com' };
const GITHUB: GitHubConnection = { login: 'samrivera' };

const GATED: { key: string; title: string; icon: LucideIconName; body: string }[] = [
  {
    key: 'Inbox',
    title: 'Inbox',
    icon: 'Inbox',
    body: 'Trails people send you live in repositories, so the app needs your GitHub account to find them.',
  },
  {
    key: 'Bookmarks',
    title: 'Bookmarks',
    icon: 'Bookmark',
    body: 'Save trails and topics from your repositories to come back to.',
  },
  {
    key: 'Recent',
    title: 'Recent',
    icon: 'Clock',
    body: 'Pick up the trails and repositories you opened last.',
  },
];

const noop = () => {};

/**
 * A phone-sized frame with fixed notch and home-bar insets. The contexts are
 * set directly because SafeAreaProvider measures the real window on web.
 */
function Phone({ children }: { children: React.ReactNode }) {
  return (
    <SafeAreaFrameContext.Provider value={{ x: 0, y: 0, width: 390, height: 844 }}>
      <SafeAreaInsetsContext.Provider value={{ top: 47, left: 0, right: 0, bottom: 34 }}>
        <View style={styles.phone}>{children}</View>
      </SafeAreaInsetsContext.Provider>
    </SafeAreaFrameContext.Provider>
  );
}

const TABS: { key: string; label: string; icon: LucideIconName }[] = [
  { key: 'Chat', label: 'Chat', icon: 'MessageCircle' },
  { key: 'Inbox', label: 'Inbox', icon: 'Inbox' },
  { key: 'Bookmarks', label: 'Bookmarks', icon: 'Bookmark' },
  { key: 'Recent', label: 'Recent', icon: 'Clock' },
  { key: 'You', label: 'You', icon: 'User' },
];

/** Stand-in for the real bottom tab bar, so the stories show screens in place. */
function TabBar({ active, onChange }: { active: string; onChange: (key: string) => void }) {
  const { theme } = useTheme();
  return (
    <View
      style={[
        styles.tabBar,
        { backgroundColor: theme.colors.background, borderTopColor: theme.colors.border },
      ]}
    >
      {TABS.map((tab) => {
        const color = tab.key === active ? theme.colors.primary : theme.colors.textMuted;
        return (
          <TouchableOpacity key={tab.key} style={styles.tab} onPress={() => onChange(tab.key)}>
            <LucideIcon name={tab.icon} size={24} color={color} />
            <Text style={[styles.tabLabel, { color }]}>{tab.label}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

function WithTabs({ active, children }: { active: string; children: React.ReactNode }) {
  return (
    <Phone>
      <View style={styles.fill}>{children}</View>
      <TabBar active={active} onChange={noop} />
    </Phone>
  );
}

function Unlocked({ title }: { title: string }) {
  const { theme } = useTheme();
  return (
    <View style={[styles.fill, styles.unlocked, { backgroundColor: theme.colors.background }]}>
      <Text style={{ color: theme.colors.text, fontSize: 20, fontWeight: '700' }}>{title}</Text>
      <Text style={{ color: theme.colors.textSecondary, textAlign: 'center' }}>
        GitHub is connected, so the existing {title} screen shows here unchanged.
      </Text>
    </View>
  );
}

/** Click-through of the whole flow, with fake data and a Bot that answers after a moment. */
function Prototype() {
  const [signedIn, setSignedIn] = useState(false);
  const [github, setGithub] = useState<GitHubConnection | null>(null);
  const [tab, setTab] = useState('Chat');
  const [openBotId, setOpenBotId] = useState<string | null>(null);
  const [threads, setThreads] = useState<Record<string, OpenBotMessage[]>>({
    'bot-atlas': THREAD,
  });

  const signIn = () => setSignedIn(true);

  const send = (botId: string, text: string) => {
    const id = `local-${Date.now()}`;
    const patch = (state: OpenBotMessage['state'], reply?: string) =>
      setThreads((current) => {
        const thread = (current[botId] ?? []).map((message) =>
          message.id === id ? { ...message, state } : message,
        );
        return {
          ...current,
          [botId]: reply
            ? [
                ...thread,
                {
                  id: `${id}-reply`,
                  role: 'assistant' as const,
                  content: reply,
                  createdAt: new Date().toISOString(),
                },
              ]
            : thread,
        };
      });
    setThreads((current) => ({
      ...current,
      [botId]: [
        ...(current[botId] ?? []),
        { id, role: 'user', content: text, state: 'queued', createdAt: new Date().toISOString() },
      ],
    }));
    setTimeout(() => patch('running'), 700);
    setTimeout(
      () => patch('delivered', 'This is a **placeholder reply** from the prototype.'),
      4600,
    );
  };

  if (!signedIn) {
    return (
      <Phone>
        <SignInView onSignIn={signIn} onEmailSignIn={signIn} onLearnTrails={noop} />
      </Phone>
    );
  }

  const openBot = BOTS.find((bot) => bot.id === openBotId);
  if (openBot) {
    return (
      <Phone>
        <ChatView
          bot={openBot}
          messages={threads[openBot.id] ?? []}
          onSend={(text) => send(openBot.id, text)}
          onBack={() => setOpenBotId(null)}
        />
      </Phone>
    );
  }

  const gate = GATED.find((entry) => entry.key === tab);
  return (
    <Phone>
      <View style={styles.fill}>
        {tab === 'Chat' ? (
          <ConversationsView
            bots={BOTS}
            conversations={CONVERSATIONS}
            onOpenConversation={(conversation) => setOpenBotId(conversation.agentIds[0])}
            onStartChat={(bot) => setOpenBotId(bot.id)}
          />
        ) : tab === 'You' ? (
          <AccountView
            account={ACCOUNT}
            bots={BOTS}
            onOpenBot={(bot) => setOpenBotId(bot.id)}
            github={github}
            onConnectGitHub={() => setGithub(GITHUB)}
            onDisconnectGitHub={() => setGithub(null)}
            onSignOut={() => {
              setSignedIn(false);
              setGithub(null);
              setTab('Chat');
            }}
          />
        ) : gate && !github ? (
          <ConnectGitHubGate
            title={gate.title}
            icon={gate.icon}
            body={gate.body}
            onConnect={() => setGithub(GITHUB)}
          />
        ) : (
          <Unlocked title={tab} />
        )}
      </View>
      <TabBar active={tab} onChange={setTab} />
    </Phone>
  );
}

const meta: Meta = {
  title: 'OpenBot/Screens',
  parameters: { layout: 'centered' },
};

export default meta;

type Story = StoryObj;

export const ClickThrough: Story = { render: () => <Prototype /> };

export const SignIn: Story = {
  render: () => (
    <Phone>
      <SignInView onSignIn={noop} onEmailSignIn={noop} onLearnTrails={noop} />
    </Phone>
  ),
};

export const ChatList: Story = {
  render: () => (
    <WithTabs active="Chat">
      <ConversationsView
        bots={BOTS}
        conversations={CONVERSATIONS}
        onOpenConversation={noop}
        onStartChat={noop}
      />
    </WithTabs>
  ),
};

export const ChatListEmpty: Story = {
  render: () => (
    <WithTabs active="Chat">
      <ConversationsView
        bots={BOTS}
        conversations={[]}
        onOpenConversation={noop}
        onStartChat={noop}
      />
    </WithTabs>
  ),
};

export const Conversation: Story = {
  render: () => (
    <Phone>
      <ChatView bot={BOTS[0]} messages={THREAD} onSend={noop} onBack={noop} />
    </Phone>
  ),
};

export const ConversationBotWorking: Story = {
  render: () => (
    <Phone>
      <ChatView
        bot={BOTS[0]}
        messages={withLast('Can you also summarise what changed this week?', 'running')}
        onSend={noop}
        onBack={noop}
      />
    </Phone>
  ),
};

export const ConversationNeedsApproval: Story = {
  render: () => (
    <Phone>
      <ChatView
        bot={BOTS[0]}
        messages={withLast('Open a pull request with that fix.', 'accepted')}
        onSend={noop}
        onReviewApproval={noop}
        onBack={noop}
      />
    </Phone>
  ),
};

export const ConversationFailed: Story = {
  render: () => (
    <Phone>
      <ChatView
        bot={BOTS[0]}
        messages={withLast('Can you also summarise what changed this week?', 'failed')}
        onSend={noop}
        onRetry={noop}
        onBack={noop}
      />
    </Phone>
  ),
};

export const ConversationNew: Story = {
  render: () => (
    <Phone>
      <ChatView bot={BOTS[1]} messages={[]} onSend={noop} onBack={noop} />
    </Phone>
  ),
};

export const InboxLocked: Story = {
  render: () => (
    <WithTabs active="Inbox">
      <ConnectGitHubGate
        title={GATED[0].title}
        icon={GATED[0].icon}
        body={GATED[0].body}
        onConnect={noop}
      />
    </WithTabs>
  ),
};

/** What the app shows today: no account details from the server, GitHub hidden. */
export const You: Story = {
  render: () => (
    <WithTabs active="You">
      <AccountView bots={BOTS} onOpenBot={noop} onSignOut={noop} />
    </WithTabs>
  ),
};

export const YouGitHubNotConnected: Story = {
  render: () => (
    <WithTabs active="You">
      <AccountView
        account={ACCOUNT}
        bots={BOTS}
        onOpenBot={noop}
        github={null}
        onConnectGitHub={noop}
        onDisconnectGitHub={noop}
        onSignOut={noop}
      />
    </WithTabs>
  ),
};

export const YouGitHubConnected: Story = {
  render: () => (
    <WithTabs active="You">
      <AccountView
        account={ACCOUNT}
        bots={BOTS}
        onOpenBot={noop}
        github={GITHUB}
        onConnectGitHub={noop}
        onDisconnectGitHub={noop}
        onSignOut={noop}
      />
    </WithTabs>
  ),
};

const styles = StyleSheet.create({
  phone: {
    width: 390,
    height: 844,
    overflow: 'hidden',
  },
  fill: { flex: 1 },
  tabBar: {
    flexDirection: 'row',
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: 8,
    paddingBottom: 30,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    gap: 3,
  },
  tabLabel: {
    fontSize: 10,
    fontWeight: '500',
  },
  unlocked: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 40,
    gap: 8,
  },
});
