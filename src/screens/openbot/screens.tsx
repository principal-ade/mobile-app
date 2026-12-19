/**
 * The OpenBot views connected to real data and navigation. Each view in this
 * folder is presentational and shown in Storybook on mock data; these are the
 * thin containers the navigator mounts in sign-in-first mode.
 */

import React, { useCallback, useState } from 'react';
import { Linking } from 'react-native';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import type { NavigationProp, RouteProp } from '@react-navigation/native';

import type { LucideIconName } from '../../components/LucideIcon';
import { useOpenBot } from '../../context/OpenBotContext';
import { useAuth } from '../../hooks/useAuth';
import { useOpenBotChats } from '../../hooks/useOpenBotChats';
import { useOpenBotConversation } from '../../hooks/useOpenBotConversation';
import type { RootStackParamList } from '../../navigation/types';
import { listBots, listConversations } from '../../services/OpenBotApiService';
import { chatOnly, openBotConfig, trailsEnabled } from '../../utils/config';
import { AccountView } from './AccountView';
import { ChatView } from './ChatView';
import { ConnectGitHubGate } from './ConnectGitHubGate';
import { ConversationsView } from './ConversationsView';
import { SignInView } from './SignInView';
import type { OpenBotBot, OpenBotConversation } from './types';

type RootNavigation = NavigationProp<RootStackParamList>;

export function SignInScreen() {
  const navigation = useNavigation<RootNavigation>();
  const { signIn, signInWithEmail, isSigningIn, error } = useOpenBot();
  return (
    <SignInView
      onSignIn={signIn}
      onEmailSignIn={signInWithEmail}
      onLearnTrails={trailsEnabled ? () => navigation.navigate('LearnTrails') : undefined}
      isSigningIn={isSigningIn}
      error={error}
    />
  );
}

export function ChatListScreen() {
  const navigation = useNavigation<RootNavigation>();
  const { bots, conversations, isLoading, error, reload } = useOpenBotChats();

  // Coming back from a thread, the list should show its latest message.
  useFocusEffect(
    useCallback(() => {
      void reload();
    }, [reload]),
  );

  const open = (agentId: string, conversationId?: string) => {
    const bot = bots.find((candidate) => candidate.id === agentId);
    navigation.navigate('ChatThread', {
      agentId,
      botName: bot?.name ?? 'Bot',
      botDescription: bot?.description,
      conversationId,
    });
  };

  // With a principal Bot, Chat is that one conversation: there is nothing to pick.
  const principal = bots.find((bot) => bot.principal);
  if (principal && !isLoading) {
    return (
      <PrincipalChat
        bot={principal}
        conversations={conversations.filter((item) => item.agentIds.includes(principal.id))}
        experts={bots.filter((bot) => bot.id !== principal.id)}
        onReload={reload}
      />
    );
  }

  return (
    <ConversationsView
      bots={bots}
      conversations={conversations}
      isLoading={isLoading}
      error={error}
      onRetry={reload}
      onOpenConversation={(conversation) => {
        // A conversation can hold several Bots; open it with one this app may talk to.
        const agentId =
          conversation.agentIds.find((id) => bots.some((bot) => bot.id === id)) ??
          conversation.agentIds[0];
        if (agentId) open(agentId, conversation.id);
      }}
      onStartChat={(bot) =>
        // Tapping a Bot continues the latest conversation with it, if there is one.
        open(bot.id, conversations.find((item) => item.agentIds.includes(bot.id))?.id)
      }
      {...(chatOnly ? { onAccount: () => navigation.navigate('Account') } : null)}
    />
  );
}

interface PrincipalChatProps {
  bot: OpenBotBot;
  /** Every conversation with the principal Bot, newest first. */
  conversations: OpenBotConversation[];
  experts: OpenBotBot[];
  onReload: () => void;
}

/**
 * The Chat tab for someone with a principal Bot: a conversation, opened straight
 * away, with the others one panel away.
 */
/** What a new conversation with the principal Bot offers to ask first. */
const STARTERS = [
  'Which open source repos can I ask you about?',
  'What has changed most recently?',
  'Where should I start reading in a repo?',
];

function PrincipalChat(props: PrincipalChatProps) {
  // The latest conversation is continued; with none, the first message starts one.
  // Held from the first look, so the list reloading behind a reply does not restart the thread.
  // `turn` remounts the thread, so picking New twice gives a fresh one both times.
  const [session, setSession] = useState<{ turn: number; id?: string }>(() => ({
    turn: 0,
    id: props.conversations[0]?.id,
  }));
  return (
    <PrincipalSession
      key={session.turn}
      {...props}
      conversationId={session.id}
      onPick={(id) => setSession((current) => ({ turn: current.turn + 1, id }))}
    />
  );
}

function PrincipalSession({
  bot,
  conversations,
  experts,
  onReload,
  conversationId: opened,
  onPick,
}: PrincipalChatProps & {
  conversationId?: string;
  /** Open another conversation, or a new one with no id. */
  onPick: (conversationId?: string) => void;
}) {
  const navigation = useNavigation<RootNavigation>();
  const { messages, isLoading, send, retry, stop, conversationId } = useOpenBotConversation(
    bot.id,
    opened,
  );
  const current = conversations.find((item) => item.id === conversationId);
  // A name the person or the server gave the conversation; otherwise the view
  // names it by its first message.
  const named = current && current.name.trim() !== bot.name ? current.name.trim() : '';
  return (
    <ChatView
      bot={bot}
      messages={messages}
      isLoading={isLoading}
      experts={experts}
      onSend={send}
      onRetry={retry}
      onStop={stop}
      suggestions={STARTERS}
      onReviewApproval={() => void Linking.openURL(openBotConfig.baseUrl)}
      aboveTabBar={!chatOnly}
      {...(named ? { title: named } : null)}
      sessions={{
        conversations,
        currentId: conversationId,
        bots: [bot],
        onOpen: (conversation) => onPick(conversation.id),
        onNew: () => onPick(undefined),
        onShow: onReload,
        // With no tabs, the panel is the way to the account screen.
        ...(chatOnly ? { onAccount: () => navigation.navigate('Account') } : null),
      }}
    />
  );
}

export function ChatThreadScreen() {
  const navigation = useNavigation<RootNavigation>();
  const { params } = useRoute<RouteProp<RootStackParamList, 'ChatThread'>>();
  const { messages, isLoading, send, retry } = useOpenBotConversation(
    params.agentId,
    params.conversationId,
  );
  return (
    <ChatView
      bot={{ id: params.agentId, name: params.botName, description: params.botDescription }}
      messages={messages}
      isLoading={isLoading}
      onSend={send}
      onRetry={retry}
      // Approvals can only be answered on the web for now.
      onReviewApproval={() => void Linking.openURL(openBotConfig.baseUrl)}
      onBack={() => navigation.goBack()}
    />
  );
}

/** A screen for a GitHub-backed tab while GitHub isn't connected. */
function gate(title: string, icon: LucideIconName, body: string) {
  return function GitHubGateScreen() {
    const { signIn } = useAuth();
    const [isConnecting, setIsConnecting] = useState(false);
    return (
      <ConnectGitHubGate
        title={title}
        icon={icon}
        body={body}
        isConnecting={isConnecting}
        onConnect={async () => {
          setIsConnecting(true);
          try {
            await signIn();
          } finally {
            setIsConnecting(false);
          }
        }}
      />
    );
  };
}

export const InboxGateScreen = gate(
  'Inbox',
  'Inbox',
  'Trails people send you live in repositories, so the app needs your GitHub account to find them.',
);
export const BookmarksGateScreen = gate(
  'Bookmarks',
  'Bookmark',
  'Save trails and topics from your repositories to come back to.',
);
export const RecentGateScreen = gate(
  'Recent',
  'Clock',
  'Pick up the trails and repositories you opened last.',
);

export function AccountScreen() {
  const navigation = useNavigation<RootNavigation>();
  const { signOut: signOutOfApp } = useOpenBot();
  const { user, signIn, signOut: disconnectGitHub } = useAuth();
  const [bots, setBots] = useState<OpenBotBot[]>([]);
  const [conversations, setConversations] = useState<OpenBotConversation[]>([]);

  // Read each time the screen comes forward, so a conversation just had is the one continued.
  useFocusEffect(
    useCallback(() => {
      let alive = true;
      listBots()
        .then((granted) => alive && setBots(granted))
        .catch(() => undefined);
      listConversations()
        .then((had) => alive && setConversations(had))
        .catch(() => undefined);
      return () => {
        alive = false;
      };
    }, []),
  );

  return (
    <AccountView
      {...(chatOnly ? { onBack: () => navigation.goBack() } : null)}
      // The principal Bot is the Chat tab. What is listed here are the Bots it can turn to.
      bots={bots.some((bot) => bot.principal) ? bots.filter((bot) => !bot.principal) : bots}
      {...(bots.some((bot) => bot.principal) ? { botsHeading: 'YOUR EXPERTS' } : null)}
      onOpenBot={(bot) =>
        navigation.navigate('ChatThread', {
          agentId: bot.id,
          botName: bot.name,
          botDescription: bot.description,
          // Tapping a Bot continues the latest conversation with it, if there is one.
          conversationId: conversations.find((item) => item.agentIds.includes(bot.id))?.id,
        })
      }
      {...(trailsEnabled
        ? {
            github: user ? { login: user.login, avatarUrl: user.avatar_url } : null,
            onConnectGitHub: () => void signIn(),
            onDisconnectGitHub: () => void disconnectGitHub(),
          }
        : null)}
      onSignOut={async () => {
        // Signing out of the app also drops the GitHub connection on this device.
        if (user) await disconnectGitHub();
        await signOutOfApp();
      }}
    />
  );
}
