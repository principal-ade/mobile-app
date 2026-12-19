/**
 * The Chat tab's home: the Bots this app was granted at sign-in, and the
 * conversations with them.
 */

import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@principal-ade/industry-theme';

import { LoadingSpinner } from '../../components/LoadingSpinner';
import { LucideIcon } from '../../components/LucideIcon';
import { BotAvatar } from './BotAvatar';
import { dayGroup, relativeTime } from './types';
import type { OpenBotBot, OpenBotConversation } from './types';

interface ConversationsViewProps {
  bots: OpenBotBot[];
  conversations: OpenBotConversation[];
  isLoading?: boolean;
  error?: string | null;
  onOpenConversation: (conversation: OpenBotConversation) => void;
  /** Start a new conversation with a Bot. */
  onStartChat: (bot: OpenBotBot) => void;
  onRetry?: () => void;
  /** Open the account screen. Leave out where the screen has another way there, such as a tab. */
  onAccount?: () => void;
}

/** A Bot dozes off once its conversation has been quiet this long. */
const ASLEEP_AFTER_MS = 24 * 60 * 60 * 1000;
/** A Bot looks pleased for this long after its conversation last moved. */
const FRESH_FOR_MS = 15 * 60 * 1000;

/**
 * The face a Bot wears in the list, from its latest conversation: thinking
 * while it works on a reply, pleased just after a conversation has moved,
 * asleep when nothing has happened for a day, otherwise awake and blinking. A Bot never talked to is awake.
 */
function faceFor(conversation: OpenBotConversation | undefined): {
  expression: 'thinking' | 'happy' | 'sleeping' | 'neutral';
  animated: boolean;
} {
  if (conversation?.working) return { expression: 'thinking', animated: true };
  const last = conversation?.lastMessageAt ? new Date(conversation.lastMessageAt).getTime() : NaN;
  const quietFor = Date.now() - last;
  if (quietFor > ASLEEP_AFTER_MS) return { expression: 'sleeping', animated: false };
  if (quietFor < FRESH_FOR_MS) return { expression: 'happy', animated: true };
  return { expression: 'neutral', animated: true };
}

export function ConversationsView({
  bots,
  conversations,
  isLoading,
  error,
  onOpenConversation,
  onStartChat,
  onRetry,
  onAccount,
}: ConversationsViewProps) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const botName = (conversation: OpenBotConversation) =>
    bots.find((bot) => bot.id === conversation.agentIds[0])?.name ?? conversation.name;
  const groups = (['Today', 'Yesterday', 'Older'] as const)
    .map((label) => ({
      label,
      items: conversations.filter((item) => dayGroup(item.lastMessageAt) === label),
    }))
    .filter((group) => group.items.length > 0);

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <Text style={[styles.title, { color: theme.colors.text }]}>Chat</Text>
        {onAccount ? (
          <TouchableOpacity
            onPress={onAccount}
            style={styles.account}
            accessibilityRole="button"
            accessibilityLabel="Account"
          >
            <LucideIcon name="User" size={22} color={theme.colors.text} />
          </TouchableOpacity>
        ) : null}
      </View>

      {isLoading ? (
        <View style={styles.centered}>
          <LoadingSpinner size="large" color={theme.colors.primary} />
        </View>
      ) : error ? (
        <View style={styles.centered}>
          <Text style={[styles.emptyTitle, { color: theme.colors.text }]}>
            Couldn&apos;t load your chats
          </Text>
          <Text style={[styles.emptyBody, { color: theme.colors.textSecondary }]}>{error}</Text>
          {onRetry ? (
            <TouchableOpacity
              style={[styles.retry, { borderColor: theme.colors.border }]}
              onPress={onRetry}
            >
              <Text style={{ color: theme.colors.text, fontWeight: '600' }}>Try again</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ paddingBottom: 24 }}>
          {bots.length > 0 ? (
            <>
              <Text style={[styles.sectionTitle, { color: theme.colors.textSecondary }]}>
                YOUR BOTS
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.botStrip}
              >
                {bots.map((bot) => (
                  <TouchableOpacity
                    key={bot.id}
                    style={styles.botChip}
                    onPress={() => onStartChat(bot)}
                  >
                    <BotAvatar
                      id={bot.id}
                      name={bot.name}
                      size={56}
                      {...faceFor(conversations.find((item) => item.agentIds.includes(bot.id)))}
                    />
                    <Text
                      style={[styles.botChipName, { color: theme.colors.text }]}
                      numberOfLines={1}
                    >
                      {bot.name}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </>
          ) : null}

          {conversations.length === 0 ? (
            <Text style={[styles.sectionTitle, { color: theme.colors.textSecondary }]}>
              CONVERSATIONS
            </Text>
          ) : null}

          {conversations.length === 0 ? (
            <View style={styles.empty}>
              <LucideIcon name="MessageCircle" size={32} color={theme.colors.textMuted} />
              <Text style={[styles.emptyTitle, { color: theme.colors.text }]}>
                No conversations yet
              </Text>
              <Text style={[styles.emptyBody, { color: theme.colors.textSecondary }]}>
                {bots.length > 0
                  ? 'Pick a Bot above to start one.'
                  : 'This app has no Bots yet. Sign in again to choose some.'}
              </Text>
            </View>
          ) : (
            groups.map((group) => (
              <View key={group.label}>
                <Text style={[styles.groupTitle, { color: theme.colors.textMuted }]}>
                  {group.label}
                </Text>
                <View style={[styles.list, { backgroundColor: theme.colors.surface }]}>
                  {group.items.map((conversation, index) => (
                    <TouchableOpacity
                      key={conversation.id}
                      style={[
                        styles.row,
                        index > 0 && {
                          borderTopWidth: StyleSheet.hairlineWidth,
                          borderTopColor: theme.colors.border,
                        },
                      ]}
                      onPress={() => onOpenConversation(conversation)}
                    >
                      <BotAvatar
                        id={conversation.agentIds[0] ?? conversation.id}
                        name={botName(conversation)}
                        {...faceFor(conversation)}
                        onCard
                      />
                      <View style={styles.rowText}>
                        <View style={styles.rowTop}>
                          <Text
                            style={[styles.rowName, { color: theme.colors.text }]}
                            numberOfLines={1}
                          >
                            {botName(conversation)}
                          </Text>
                          <Text style={[styles.rowTime, { color: theme.colors.textMuted }]}>
                            {relativeTime(conversation.lastMessageAt)}
                          </Text>
                        </View>
                        <Text
                          style={[
                            styles.rowPreview,
                            {
                              color: conversation.working
                                ? theme.colors.accent
                                : theme.colors.textSecondary,
                            },
                          ]}
                          numberOfLines={1}
                        >
                          {conversation.working
                            ? 'Working on a reply…'
                            : (conversation.lastMessage ?? 'No messages yet')}
                        </Text>
                      </View>
                      <LucideIcon name="ChevronRight" size={18} color={theme.colors.textMuted} />
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            ))
          )}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: 20,
    paddingRight: 8,
    paddingBottom: 8,
  },
  account: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  title: {
    fontSize: 30,
    fontWeight: '700',
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.6,
    paddingHorizontal: 20,
    marginTop: 16,
    marginBottom: 8,
  },
  groupTitle: {
    fontSize: 13,
    fontWeight: '600',
    paddingHorizontal: 20,
    marginTop: 20,
    marginBottom: 8,
  },
  botStrip: {
    paddingHorizontal: 16,
    gap: 8,
  },
  botChip: {
    width: 76,
    alignItems: 'center',
    gap: 6,
  },
  botChipName: {
    fontSize: 12,
    fontWeight: '500',
  },
  list: {
    marginHorizontal: 16,
    borderRadius: 12,
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  rowText: { flex: 1, gap: 2 },
  rowTop: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: 8,
  },
  rowName: {
    flex: 1,
    fontSize: 16,
    fontWeight: '600',
  },
  rowTime: { fontSize: 12 },
  rowPreview: { fontSize: 14 },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    gap: 8,
  },
  empty: {
    alignItems: 'center',
    paddingHorizontal: 32,
    paddingTop: 40,
    gap: 8,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '600',
  },
  emptyBody: {
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
  },
  retry: {
    marginTop: 8,
    height: 40,
    paddingHorizontal: 20,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
