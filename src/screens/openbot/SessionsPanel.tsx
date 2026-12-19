/**
 * The other conversations, in a panel that slides in from the left over the
 * one that is open. Rows are named by what was said, not by a face: the panel
 * is for finding a conversation, and the Bot is the same in most of them.
 */

import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@principal-ade/industry-theme';

import { LucideIcon } from '../../components/LucideIcon';
import { dayGroup, relativeTime, sessionTitle } from './types';
import type { OpenBotBot, OpenBotConversation } from './types';

const PANEL_WIDTH = 320;

export interface ChatSessions {
  conversations: OpenBotConversation[];
  /** The conversation on screen. Unset while it is new and nothing has been sent. */
  currentId?: string;
  /** Every Bot a conversation may be with, to name the Bot when there is more than one. */
  bots?: OpenBotBot[];
  onOpen: (conversation: OpenBotConversation) => void;
  onNew: () => void;
  /** The panel is about to show: the moment to refresh the list. */
  onShow?: () => void;
  /** Open the account screen. Leave out where the screen has another way there, such as a tab. */
  onAccount?: () => void;
}

interface SessionsPanelProps extends ChatSessions {
  open: boolean;
  onClose: () => void;
  /** The screen sits above a tab bar, which already clears the bottom of the device. */
  aboveTabBar?: boolean;
}

export function SessionsPanel({
  open,
  onClose,
  conversations,
  currentId,
  bots = [],
  onOpen,
  onNew,
  onAccount,
  aboveTabBar,
}: SessionsPanelProps) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const slide = useRef(new Animated.Value(open ? 1 : 0)).current;
  // Stays mounted while it slides away.
  const [mounted, setMounted] = useState(open);

  useEffect(() => {
    if (open) setMounted(true);
    Animated.timing(slide, {
      toValue: open ? 1 : 0,
      duration: open ? 240 : 200,
      easing: open ? Easing.out(Easing.cubic) : Easing.in(Easing.cubic),
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished && !open) setMounted(false);
    });
  }, [open, slide]);

  if (!mounted) return null;

  const botNames = bots.map((bot) => bot.name);
  const severalBots = new Set(conversations.flatMap((item) => item.agentIds.slice(0, 1))).size > 1;
  const botOf = (conversation: OpenBotConversation) =>
    bots.find((bot) => bot.id === conversation.agentIds[0])?.name;
  const groups = (['Today', 'Yesterday', 'Older'] as const)
    .map((label) => ({
      label,
      items: conversations.filter((item) => dayGroup(item.lastMessageAt) === label),
    }))
    .filter((group) => group.items.length > 0);
  const bottom = aboveTabBar ? 0 : insets.bottom;

  return (
    <View style={StyleSheet.absoluteFill} pointerEvents={open ? 'auto' : 'none'}>
      <Animated.View
        style={[
          StyleSheet.absoluteFill,
          styles.scrim,
          { opacity: slide.interpolate({ inputRange: [0, 1], outputRange: [0, 0.5] }) },
        ]}
      >
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={onClose}
          accessibilityLabel="Close conversations"
        />
      </Animated.View>
      <Animated.View
        style={[
          styles.panel,
          {
            backgroundColor: theme.colors.backgroundSecondary,
            borderRightColor: theme.colors.border,
            paddingTop: insets.top + 8,
            transform: [
              {
                translateX: slide.interpolate({
                  inputRange: [0, 1],
                  outputRange: [-PANEL_WIDTH, 0],
                }),
              },
            ],
          },
        ]}
      >
        <View style={styles.head}>
          <Text style={[styles.title, { color: theme.colors.text }]}>Conversations</Text>
          <TouchableOpacity
            style={styles.headButton}
            onPress={onClose}
            accessibilityLabel="Close conversations"
          >
            <LucideIcon name="X" size={22} color={theme.colors.textSecondary} />
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={[styles.new, { borderColor: theme.colors.border }]}
          onPress={() => {
            onNew();
            onClose();
          }}
          accessibilityRole="button"
        >
          <LucideIcon name="Plus" size={18} color={theme.colors.text} />
          <Text style={[styles.newText, { color: theme.colors.text }]}>New conversation</Text>
        </TouchableOpacity>

        <ScrollView
          style={styles.list}
          contentContainerStyle={{ paddingBottom: (onAccount ? 0 : bottom) + 16 }}
        >
          {groups.length === 0 ? (
            <Text style={[styles.empty, { color: theme.colors.textMuted }]}>
              No conversations yet
            </Text>
          ) : null}
          {groups.map((group) => (
            <View key={group.label}>
              <Text style={[styles.group, { color: theme.colors.textMuted }]}>{group.label}</Text>
              {group.items.map((conversation) => {
                const current = conversation.id === currentId;
                const bot = severalBots ? botOf(conversation) : undefined;
                return (
                  <TouchableOpacity
                    key={conversation.id}
                    // The panel is the raised tone, so the open conversation takes the screen's own.
                    style={[styles.row, current && { backgroundColor: theme.colors.background }]}
                    onPress={() => {
                      if (!current) onOpen(conversation);
                      onClose();
                    }}
                    accessibilityRole="button"
                    accessibilityState={{ selected: current }}
                  >
                    <Text
                      style={[
                        styles.rowTitle,
                        { color: theme.colors.text },
                        current && styles.rowTitleCurrent,
                      ]}
                      numberOfLines={1}
                    >
                      {sessionTitle(conversation, botNames)}
                    </Text>
                    <Text
                      style={[
                        styles.rowSub,
                        {
                          color: conversation.working
                            ? theme.colors.accent
                            : theme.colors.textMuted,
                        },
                      ]}
                      numberOfLines={1}
                    >
                      {[
                        bot,
                        conversation.working
                          ? 'Working on a reply'
                          : relativeTime(conversation.lastMessageAt),
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          ))}
        </ScrollView>

        {onAccount ? (
          <View
            style={[
              styles.foot,
              { borderTopColor: theme.colors.border, paddingBottom: Math.max(bottom, 8) },
            ]}
          >
            <TouchableOpacity
              style={styles.account}
              onPress={() => {
                onClose();
                onAccount();
              }}
              accessibilityRole="button"
            >
              <LucideIcon name="User" size={20} color={theme.colors.text} />
              <Text style={[styles.accountText, { color: theme.colors.text }]}>Account</Text>
              <LucideIcon name="ChevronRight" size={18} color={theme.colors.textMuted} />
            </TouchableOpacity>
          </View>
        ) : null}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  scrim: { backgroundColor: '#000' },
  panel: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    left: 0,
    width: PANEL_WIDTH,
    maxWidth: '86%',
    borderRightWidth: StyleSheet.hairlineWidth,
  },
  head: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: 16,
    paddingRight: 4,
  },
  title: { fontSize: 20, fontWeight: '700' },
  headButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  new: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    height: 44,
    marginHorizontal: 12,
    marginTop: 8,
    marginBottom: 4,
    paddingHorizontal: 12,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
  },
  newText: { fontSize: 15, fontWeight: '600' },
  group: {
    fontSize: 12,
    fontWeight: '600',
    paddingHorizontal: 16,
    marginTop: 16,
    marginBottom: 4,
  },
  row: {
    minHeight: 52,
    justifyContent: 'center',
    marginHorizontal: 8,
    paddingHorizontal: 8,
    paddingVertical: 8,
    borderRadius: 10,
    gap: 2,
  },
  rowTitle: { fontSize: 15 },
  rowTitleCurrent: { fontWeight: '600' },
  rowSub: { fontSize: 12 },
  empty: { fontSize: 14, paddingHorizontal: 16, paddingTop: 24 },
  list: { flex: 1 },
  foot: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 8, paddingHorizontal: 8 },
  account: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    minHeight: 48,
    paddingHorizontal: 8,
    borderRadius: 10,
  },
  accountText: { flex: 1, fontSize: 15, fontWeight: '600' },
});
