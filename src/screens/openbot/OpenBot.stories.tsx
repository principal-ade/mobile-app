import type { Meta, StoryObj } from '@storybook/react-native-web-vite';
import React, { useEffect, useState } from 'react';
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
    toolCalls: [
      { id: 't1', name: 'mcp__trails__search_trails', args: { query: 'token refresh' } },
      { id: 't2', name: 'mcp__trails__get_trail', args: { id: 'mobile-sign-in' } },
      { id: 't3', name: 'computer_read_file', args: { path: 'src/services/AuthService.ts' } },
    ],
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

/** One Bot, several conversations: what the principal Bot's Chat tab looks like. */
const SESSIONS: OpenBotConversation[] = [
  {
    id: 's1',
    name: 'Atlas',
    agentIds: ['bot-atlas'],
    lastMessage: 'There is a trail for the sign-in flow if you want to walk it first.',
    lastMessageAt: ago(4),
  },
  {
    id: 's2',
    name: 'Release notes for 2.4',
    agentIds: ['bot-atlas'],
    working: true,
    lastMessageAt: ago(1),
  },
  {
    id: 's3',
    name: 'Atlas',
    agentIds: ['bot-atlas'],
    lastMessage: 'Three new issues since yesterday, one looks like a duplicate.',
    lastMessageAt: ago(60 * 26),
  },
  {
    id: 's4',
    name: 'Atlas',
    agentIds: ['bot-atlas'],
    lastMessage: 'The dock lays the graph out left to right on a wide screen.',
    lastMessageAt: ago(60 * 24 * 5),
  },
];

/** The principal Bot's chat: the header's button slides the other conversations in. */
function WithSessions() {
  const [currentId, setCurrentId] = useState<string | undefined>('s1');
  return (
    <WithTabs active="Chat">
      <ChatView
        bot={BOTS[0]}
        messages={currentId === 's1' ? THREAD : []}
        onSend={noop}
        aboveTabBar
        sessions={{
          conversations: SESSIONS,
          currentId,
          bots: [BOTS[0]],
          onOpen: (conversation) => setCurrentId(conversation.id),
          onNew: () => setCurrentId(undefined),
        }}
      />
    </WithTabs>
  );
}

export const ConversationWithSessions: Story = { render: () => <WithSessions /> };

/** With chat as the whole app there are no tabs, and the panel ends in the way to the account. */
function WithSessionsAndAccount() {
  const [currentId, setCurrentId] = useState<string | undefined>('s1');
  return (
    <Phone>
      <ChatView
        bot={BOTS[0]}
        messages={currentId === 's1' ? THREAD : []}
        onSend={noop}
        sessions={{
          conversations: SESSIONS,
          currentId,
          bots: [BOTS[0]],
          onOpen: (conversation) => setCurrentId(conversation.id),
          onNew: () => setCurrentId(undefined),
          onAccount: noop,
        }}
      />
    </Phone>
  );
}

export const ConversationWithoutTabs: Story = { render: () => <WithSessionsAndAccount /> };

/** A reply that offers things to pick from: tapping one sends it as the next message. */
const OFFERS: OpenBotMessage[] = [
  {
    id: 'o1',
    role: 'user',
    content: 'Which open source repos can I ask you about?',
    createdAt: ago(2),
    state: 'delivered',
  },
  {
    id: 'o2',
    role: 'assistant',
    createdAt: ago(1),
    content: 'These are the public repos I follow. Pick one and I\'ll show you a recent change.',
    toolCalls: [
      {
        id: 'call-options',
        name: 'showOptions',
        args: {
          title: 'Repositories',
          caption: 'With the people who changed each one most recently',
          options: [
            {
              title: 'next.js',
              image: 'https://github.com/vercel.png',
              detail: 'The React framework',
              faces: [
                'https://github.com/timneutkens.png',
                'https://github.com/ijjk.png',
                'https://github.com/sokra.png',
                'https://github.com/huozhi.png',
              ],
              message: 'Show me a recent change in vercel/next.js',
            },
            {
              title: 'opencode',
              image: 'https://github.com/anomalyco.png',
              detail: 'An open source coding agent for the terminal',
              faces: [
                'https://github.com/thdxr.png',
                'https://github.com/adamdotdevin.png',
                'https://github.com/rekram1-node.png',
              ],
              message: 'Show me a recent change in anomalyco/opencode',
            },
            {
              title: 'core',
              image: 'https://github.com/home-assistant.png',
              detail: 'Home automation that puts local control and privacy first',
              faces: [
                'https://github.com/balloob.png',
                'https://github.com/frenck.png',
                'https://github.com/bdraco.png',
                'https://github.com/emontnemery.png',
                'https://github.com/joostlek.png',
              ],
              message: 'Show me a recent change in home-assistant/core',
            },
            {
              title: 'sentry',
              image: 'https://github.com/getsentry.png',
              detail: 'Error tracking and performance monitoring',
              faces: [
                'https://github.com/mitsuhiko.png',
                'https://github.com/dcramer.png',
              ],
              message: 'Show me a recent change in getsentry/sentry',
            },
          ],
        },
      },
    ],
  },
];

function OffersOptions() {
  const [messages, setMessages] = useState(OFFERS);
  return (
    <Phone>
      <ChatView
        bot={BOTS[0]}
        messages={messages}
        onSend={(content) =>
          setMessages((all) => [
            ...all,
            { id: `sent-${all.length}`, role: 'user', content, createdAt: ago(0), state: 'delivered' },
          ])
        }
        onBack={noop}
      />
    </Phone>
  );
}

export const ConversationOffersOptions: Story = { render: () => <OffersOptions /> };

/** Eleven projects: three at a time, with arrows and a box to narrow them. */
const COVERED: Array<[string, number]> = [
  ['anomalyco/opencode', 268],
  ['CopilotKit/openbot', 239],
  ['backnotprop/plannotator', 161],
  ['home-assistant/core', 105],
  ['open-pencil/open-pencil', 94],
  ['vercel/next.js', 77],
  ['earendil-works/pi', 69],
  ['getsentry/sentry', 59],
  ['rails/rails', 58],
  ['pingdotgg/t3code', 34],
  ['django/django', 25],
];
const MANY: OpenBotMessage[] = [
  { id: 'm1', role: 'user', content: 'Which projects do you cover?', createdAt: ago(2), state: 'delivered' },
  {
    id: 'm2',
    role: 'assistant',
    createdAt: ago(1),
    content: 'Eleven projects so far. Pick one to see what changed recently.',
    toolCalls: [
      {
        id: 'call-many',
        name: 'showOptions',
        args: {
          title: 'Projects',
          caption: 'Pick one to see what changed recently.',
          options: COVERED.map(([repo, trails]) => ({
            title: repo,
            image: `https://github.com/${repo.split('/')[0]}.png?size=64`,
            detail: `${trails} trails`,
            message: `What changed recently in ${repo}?`,
          })),
        },
      },
    ],
  },
];

export const ConversationALongListOfOptions: Story = {
  render: () => (
    <Phone>
      <ChatView bot={BOTS[0]} messages={MANY} onSend={noop} onBack={noop} />
    </Phone>
  ),
};

const FIGURES: OpenBotMessage[] = [
  { id: 'm1', role: 'user', content: 'What did we spend this month?', createdAt: ago(2), state: 'delivered' },
  {
    id: 'm2',
    role: 'assistant',
    createdAt: ago(1),
    content: 'So far this month, from each provider\u2019s own figures. Inference is most of it.',
    toolCalls: [
      {
        id: 'call-figures',
        name: 'showMetrics',
        args: {
          title: 'Spend this month',
          caption: 'Month to date, read a minute ago.',
          metrics: [
            { label: 'Inference', value: '$412.80', change: '+18% on last month', changeTone: 'caution' },
            { label: 'Cloudflare', value: '$31.07', change: 'Level with last month' },
            { label: 'Neon', value: '$19.44', change: '-6% on last month', changeTone: 'positive' },
            { label: 'Site visits', value: '8,214', change: '+1,102 this week', changeTone: 'positive', link: 'https://example.com/visits' },
            { label: 'App downloads', value: '63', change: 'Sales reports failed twice', changeTone: 'negative' },
          ],
        },
      },
    ],
  },
];

export const ConversationShowsFigures: Story = {
  render: () => (
    <Phone>
      <ChatView bot={BOTS[1]} messages={FIGURES} onSend={noop} onBack={noop} />
    </Phone>
  ),
};

const ASKED: Array<[string, string, number, string]> = [
  ['ada-l', 'acme/compiler', 14, '12 Dec'],
  ['grace-h', 'navy/cobol-tools', 9, '12 Dec'],
  ['linus-t', 'kernel/sched', 31, '13 Dec'],
  ['margaret-h', 'apollo/guidance', 4, '13 Dec'],
  ['dennis-r', 'bell/unix', 22, '14 Dec'],
  ['barbara-l', 'mit/clu', 7, '14 Dec'],
  ['ken-t', 'bell/plan9', 18, '15 Dec'],
  ['radia-p', 'dec/spanning-tree', 3, '15 Dec'],
  ['edsger-d', 'thu/shortest-path', 11, '16 Dec'],
  ['frances-a', 'ibm/optimizer', 6, '16 Dec'],
];
const ROWS: OpenBotMessage[] = [
  { id: 'm1', role: 'user', content: 'Who asked for early access this week?', createdAt: ago(2), state: 'delivered' },
  {
    id: 'm2',
    role: 'assistant',
    createdAt: ago(1),
    content: 'Ten people since Saturday. Tap a column to sort by it.',
    toolCalls: [
      {
        id: 'call-rows',
        name: 'showTable',
        // As JSON text, the other way the server stores a call's arguments.
        args: JSON.stringify({
          title: 'Sign-ups this week',
          caption: 'Trails counts the trails already made for their repository.',
          columns: ['Who', 'Repository', 'Trails', 'Asked'],
          rows: ASKED.map((cells) => ({ cells })),
        }),
      },
    ],
  },
];

export const ConversationShowsATable: Story = {
  render: () => (
    <Phone>
      <ChatView bot={BOTS[1]} messages={ROWS} onSend={noop} onBack={noop} />
    </Phone>
  ),
};

/** A new conversation that takes the first question: it waits, marked sent, then rises into the thread. */
function AsksFirstQuestion() {
  const [messages, setMessages] = useState<OpenBotMessage[]>([]);
  return (
    <Phone>
      <ChatView
        bot={BOTS[1]}
        messages={messages}
        onSend={(content) =>
          setMessages((all) => [
            ...all,
            { id: `sent-${all.length}`, role: 'user', content, createdAt: ago(0), state: 'running' },
          ])
        }
        onBack={noop}
        suggestions={['Which open source repos can I ask you about?', 'What has changed most recently?']}
      />
    </Phone>
  );
}

export const ConversationFirstQuestion: Story = { render: () => <AsksFirstQuestion /> };

export const ConversationBotWorking: Story = {
  render: () => (
    <Phone>
      <ChatView
        bot={BOTS[0]}
        messages={withLast('Can you also summarise what changed this week?', 'running')}
        onSend={noop}
        onStop={noop}
        onBack={noop}
      />
    </Phone>
  ),
};

/** Mid-turn: the tool the Bot is on, with its reply as far as it has got. */
export const ConversationBotWorkingOnATool: Story = {
  render: () => (
    <Phone>
      <ChatView
        bot={BOTS[0]}
        messages={[
          ...THREAD,
          {
            id: 'm5',
            role: 'user',
            content: 'Can you also summarise what changed this week?',
            state: 'running',
            createdAt: ago(0.2),
            progress: {
              tools: [
                { id: 'c1', name: 'mcp__trails__list_trails', args: { repo: 'principal-ai/mobile-app' } },
                { id: 'c2', name: 'mcp__trails__get_trail', args: { repo: 'principal-ai/mobile-app', trail: 'pr-412' } },
              ],
              text: 'I\'ll list this week\'s trails first.\n\nSeven merged. Opening the newest, pr-412.',
            },
          },
        ]}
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

/** A reply as the server returns it: the Bot's words, and the tool calls that put a model on screen. */
const BOOKING_REPLY: OpenBotMessage = {
  id: 'show-2',
  role: 'assistant',
  createdAt: ago(0),
  content:
    'Booking goes page → API → store, and the store is what triggers the confirmation email. ' +
    'Cancelling follows the same path but stops at the store: **nothing in the model sends a refund**.',
  toolCalls: [
    {
      id: 'call-1',
      name: 'open_subsystem_model',
      // The server stores arguments as JSON text.
      args: JSON.stringify({
        title: 'Booking model',
        model: {
          components: [
            { alias: 'ui', name: 'BookingPage', construct: 'function', symbol: 'BookingPage' },
            {
              alias: 'api',
              name: 'checkoutApi',
              construct: 'function',
              symbol: 'checkoutApi',
              process: 'booking-web/server',
            },
            {
              alias: 'store',
              name: 'BookingStore',
              construct: 'class',
              symbol: 'BookingStore',
              process: 'booking-web/server',
            },
            { alias: 'mailer', name: 'Mailer', construct: 'external', role: 'service' },
          ],
          trails: [
            {
              id: 'book',
              title: 'Book a slot',
              steps: [
                { from: 'ui', to: 'api', mechanism: 'calls' },
                { from: 'api', to: 'store', mechanism: 'writes' },
                { from: 'store', to: 'mailer', mechanism: 'produces' },
              ],
            },
            {
              id: 'cancel',
              title: 'Cancel a booking',
              steps: [
                { from: 'ui', to: 'api', mechanism: 'calls' },
                { from: 'api', to: 'store', mechanism: 'writes' },
              ],
            },
          ],
        },
      }),
    },
    {
      id: 'call-2',
      name: 'subsystem_model_guided_walkthrough',
      args: JSON.stringify({
        question: 'What happens when someone books, and when they cancel?',
        steps: [
          {
            id: 'submit',
            title: 'Submit the slot',
            trailId: 'book',
            stepIndex: 0,
            body: 'The page hands the picked slot to the API.',
          },
          {
            id: 'persist',
            title: 'Persist the booking',
            trailId: 'book',
            stepIndex: 1,
            body: 'The API writes the booking into the store.',
          },
          {
            id: 'confirm',
            title: 'Send the confirmation',
            trailId: 'book',
            stepIndex: 2,
            body: 'The stored booking triggers the email.',
          },
          {
            id: 'cancel',
            title: 'Compare with cancel',
            trailId: 'cancel',
            body: 'Cancelling stops at the store. Nothing sends a refund.',
          },
        ],
      }),
    },
    {
      id: 'call-3',
      name: 'subsystem_model_walkthrough_steps',
      args: JSON.stringify({ pauseMs: 1800, stepIds: ['submit', 'persist', 'confirm', 'cancel'] }),
    },
  ],
};

const BOOKING_QUESTION: OpenBotMessage = {
  id: 'show-1',
  role: 'user',
  content: 'What happens when someone books a slot, and when they cancel?',
  createdAt: ago(1),
  state: 'running',
};

/** The reply lands a moment after the story opens, as it would while the person waits. */
function ShowsModel() {
  const [messages, setMessages] = useState<OpenBotMessage[]>([BOOKING_QUESTION]);
  useEffect(() => {
    const timer = setTimeout(
      () => setMessages([{ ...BOOKING_QUESTION, state: 'delivered' }, BOOKING_REPLY]),
      1200,
    );
    return () => clearTimeout(timer);
  }, []);
  return (
    <Phone>
      <ChatView bot={BOTS[0]} messages={messages} onSend={noop} onBack={noop} />
    </Phone>
  );
}

/** The Bot answers with a subsystem model and walks the person through it. */
export const ConversationShowsModel: Story = { render: () => <ShowsModel /> };

/** The same reply read back from history: nothing opens until the person taps it. */
export const ConversationShowedModelEarlier: Story = {
  render: () => (
    <Phone>
      <ChatView
        bot={BOTS[0]}
        messages={[{ ...BOOKING_QUESTION, state: 'delivered' }, BOOKING_REPLY]}
        onSend={noop}
        onBack={noop}
      />
    </Phone>
  ),
};

/** The principal Bot hands a question to an expert, whose answer lands as its own message. */
const HANDED_OFF: OpenBotMessage[] = [
  {
    id: 'h1',
    role: 'user',
    content: 'Where are refunds recorded?',
    createdAt: ago(3),
    state: 'delivered',
  },
  {
    id: 'h2',
    role: 'assistant',
    createdAt: ago(3),
    content: 'That lives in the payments API. I have asked Relay, who knows it.',
    handedTo: ['Relay'],
  },
];

export const ConversationWaitingOnExpert: Story = {
  render: () => (
    <Phone>
      <ChatView bot={BOTS[0]} messages={HANDED_OFF} experts={BOTS} onSend={noop} onBack={noop} />
    </Phone>
  ),
};

export const ConversationExpertAnswered: Story = {
  render: () => (
    <Phone>
      <ChatView
        bot={BOTS[0]}
        messages={[
          ...HANDED_OFF,
          {
            id: 'bot-answer:bot-relay:run-1',
            role: 'assistant',
            createdAt: ago(2),
            content:
              'Two steps: `PaymentsService.refund` asks the processor, then `Ledger.record` writes the entry.',
            answeredBy: { id: 'bot-relay', name: 'Relay' },
          },
        ]}
        experts={BOTS}
        onSend={noop}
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
      <ChatView
        bot={BOTS[1]}
        messages={[]}
        onSend={noop}
        onBack={noop}
        suggestions={[
          'Which open source repos can I ask you about?',
          'What has changed most recently?',
          'Where should I start reading in a repo?',
        ]}
      />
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
