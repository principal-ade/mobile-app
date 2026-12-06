/**
 * The "You" tab in the OpenBot-first app: the OpenBot account the person is
 * signed in with, and the optional GitHub connection that unlocks trails.
 */

import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@principal-ade/industry-theme';

import { LucideIcon } from '../../components/LucideIcon';
import type { LucideIconName } from '../../components/LucideIcon';
import type { GitHubConnection, OpenBotAccount } from './types';

interface AccountViewProps {
  /** Who is signed in, where that is known. OpenBot does not tell a signed-in app yet. */
  account?: OpenBotAccount;
  /** How many Bots this app was granted at sign-in. */
  botCount: number;
  /** The GitHub connection, or null when there is none. Leave out to hide the row. */
  github?: GitHubConnection | null;
  onConnectGitHub?: () => void;
  onDisconnectGitHub?: () => void;
  onSignOut: () => void;
}

export function AccountView({
  account,
  botCount,
  github,
  onConnectGitHub,
  onDisconnectGitHub,
  onSignOut,
}: AccountViewProps) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();

  const row = (
    icon: LucideIconName,
    title: string,
    subtitle: string,
    action?: { label: string; onPress: () => void; primary?: boolean },
    first?: boolean,
  ) => (
    <View
      style={[
        styles.row,
        !first && {
          borderTopWidth: StyleSheet.hairlineWidth,
          borderTopColor: theme.colors.border,
        },
      ]}
    >
      <View style={[styles.rowIcon, { backgroundColor: theme.colors.background }]}>
        <LucideIcon name={icon} size={20} color={theme.colors.text} />
      </View>
      <View style={styles.rowText}>
        <Text style={[styles.rowTitle, { color: theme.colors.text }]}>{title}</Text>
        <Text style={[styles.rowSub, { color: theme.colors.textSecondary }]} numberOfLines={1}>
          {subtitle}
        </Text>
      </View>
      {action ? (
        <TouchableOpacity
          style={[
            styles.action,
            action.primary
              ? { backgroundColor: theme.colors.primary }
              : { borderWidth: 1, borderColor: theme.colors.border },
          ]}
          onPress={action.onPress}
        >
          <Text
            style={[
              styles.actionText,
              { color: action.primary ? theme.colors.background : theme.colors.text },
            ]}
          >
            {action.label}
          </Text>
        </TouchableOpacity>
      ) : (
        <LucideIcon name="Check" size={18} color={theme.colors.success} />
      )}
    </View>
  );

  return (
    <ScrollView
      style={{ backgroundColor: theme.colors.background }}
      contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: 32 }}
    >
      <Text style={[styles.title, { color: theme.colors.text }]}>You</Text>

      {account ? (
        <View style={styles.identity}>
          <View style={[styles.avatar, { backgroundColor: theme.colors.surface }]}>
            <Text style={[styles.avatarText, { color: theme.colors.text }]}>
              {account.name.charAt(0).toUpperCase()}
            </Text>
          </View>
          <View>
            <Text style={[styles.name, { color: theme.colors.text }]}>{account.name}</Text>
            <Text style={[styles.email, { color: theme.colors.textSecondary }]}>
              {account.email}
            </Text>
          </View>
        </View>
      ) : null}

      <Text style={[styles.sectionTitle, { color: theme.colors.textSecondary }]}>CONNECTIONS</Text>
      <View style={[styles.section, { backgroundColor: theme.colors.surface }]}>
        {row(
          'Bot',
          'Principal AI',
          `Signed in · ${botCount} ${botCount === 1 ? 'Bot' : 'Bots'}`,
          undefined,
          true,
        )}
        {github === undefined
          ? null
          : github
            ? row('Github', 'GitHub', `@${github.login}`, {
                label: 'Disconnect',
                onPress: () => onDisconnectGitHub?.(),
              })
            : row('Github', 'GitHub', 'Unlocks trails', {
                label: 'Connect',
                onPress: () => onConnectGitHub?.(),
                primary: true,
              })}
      </View>

      <TouchableOpacity
        style={[styles.signOut, { backgroundColor: theme.colors.surface }]}
        onPress={onSignOut}
      >
        <Text style={[styles.signOutText, { color: theme.colors.error }]}>Sign out</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  title: {
    fontSize: 30,
    fontWeight: '700',
    paddingHorizontal: 20,
  },
  identity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 20,
    marginTop: 16,
  },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 22,
    fontWeight: '700',
  },
  name: {
    fontSize: 18,
    fontWeight: '600',
  },
  email: { fontSize: 14 },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.6,
    paddingHorizontal: 20,
    marginTop: 28,
    marginBottom: 8,
  },
  section: {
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
  rowIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowText: { flex: 1, gap: 2 },
  rowTitle: {
    fontSize: 16,
    fontWeight: '600',
  },
  rowSub: { fontSize: 13 },
  action: {
    height: 34,
    paddingHorizontal: 14,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionText: {
    fontSize: 14,
    fontWeight: '600',
  },
  signOut: {
    marginHorizontal: 16,
    marginTop: 28,
    height: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  signOutText: {
    fontSize: 16,
    fontWeight: '600',
  },
});
