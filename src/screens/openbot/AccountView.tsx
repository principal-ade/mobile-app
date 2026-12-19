/**
 * The "You" tab in the OpenBot-first app: the logo, awake, standing in for the
 * account; the Bots this app was granted, each with its face; and the optional
 * GitHub connection that unlocks trails.
 */

import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@principal-ade/industry-theme';

import { FileCityLogoWake } from '../../components/FileCityLogoWake';
import { LucideIcon } from '../../components/LucideIcon';
import type { LucideIconName } from '../../components/LucideIcon';
import { BotAvatar } from './BotAvatar';
import type { GitHubConnection, OpenBotAccount, OpenBotBot } from './types';

interface AccountViewProps {
  /** Who is signed in, where that is known. OpenBot does not tell a signed-in app yet. */
  account?: OpenBotAccount;
  /** The Bots this app was granted at sign-in. */
  bots: OpenBotBot[];
  /** Heading over the Bots. Default "YOUR BOTS". */
  botsHeading?: string;
  /** Start or continue a chat with one of them. Leave out to make the rows plain. */
  onOpenBot?: (bot: OpenBotBot) => void;
  /** The GitHub connection, or null when there is none. Leave out to hide the row. */
  github?: GitHubConnection | null;
  onConnectGitHub?: () => void;
  onDisconnectGitHub?: () => void;
  onSignOut: () => void;
  /** Leave the screen. Set where it is opened over the chat and not shown as a tab. */
  onBack?: () => void;
}

export function AccountView({
  account,
  bots,
  botsHeading,
  onOpenBot,
  github,
  onConnectGitHub,
  onDisconnectGitHub,
  onSignOut,
  onBack,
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
      contentContainerStyle={{
        paddingTop: insets.top + (onBack ? 4 : 12),
        paddingBottom: (onBack ? insets.bottom : 0) + 32,
      }}
    >
      {onBack ? (
        <TouchableOpacity
          onPress={onBack}
          style={styles.back}
          accessibilityRole="button"
          accessibilityLabel="Back"
        >
          <LucideIcon name="ChevronLeft" size={26} color={theme.colors.text} />
        </TouchableOpacity>
      ) : null}
      <Text style={[styles.title, { color: theme.colors.text }]}>You</Text>

      <View style={styles.identity}>
        <FileCityLogoWake
          width={148}
          height={148}
          primary={theme.colors.primary}
          accent={theme.colors.accent}
          firstAfterMs={600}
        />
        <View style={styles.identityText}>
          <Text style={[styles.name, { color: theme.colors.text }]} numberOfLines={1}>
            {account?.name ?? 'Principal AI'}
          </Text>
          <Text style={[styles.email, { color: theme.colors.textSecondary }]} numberOfLines={1}>
            {account?.email ?? 'Signed in'}
          </Text>
        </View>
      </View>

      {bots.length > 0 ? (
        <>
          <Text style={[styles.sectionTitle, { color: theme.colors.textSecondary }]}>
            {botsHeading ?? 'YOUR BOTS'}
          </Text>
          <View style={styles.botGrid}>
            {bots.map((bot) => (
              <Pressable
                key={bot.id}
                disabled={!onOpenBot}
                onPress={() => onOpenBot?.(bot)}
                accessibilityRole={onOpenBot ? 'button' : undefined}
                accessibilityLabel={onOpenBot ? `Chat with ${bot.name}` : undefined}
                style={[
                  styles.botCard,
                  bots.length === 1 && styles.botCardAlone,
                  { backgroundColor: theme.colors.surface },
                ]}
              >
                {({ pressed }) => (
                  <>
                    {/* The face lights up under the finger. */}
                    <BotAvatar
                      id={bot.id}
                      name={bot.name}
                      size={96}
                      expression={pressed ? 'happy' : 'neutral'}
                      animated
                      onCard
                    />
                    <Text
                      style={[styles.botName, { color: theme.colors.text }]}
                      numberOfLines={1}
                    >
                      {bot.name}
                    </Text>
                    {bot.description ? (
                      <Text
                        style={[styles.botSub, { color: theme.colors.textSecondary }]}
                        numberOfLines={2}
                      >
                        {bot.description}
                      </Text>
                    ) : null}
                  </>
                )}
              </Pressable>
            ))}
          </View>
        </>
      ) : null}

      {github === undefined ? null : (
        <>
          <Text style={[styles.sectionTitle, { color: theme.colors.textSecondary }]}>
            CONNECTIONS
          </Text>
          <View style={[styles.section, { backgroundColor: theme.colors.surface }]}>
            {github
              ? row(
                  'Github',
                  'GitHub',
                  `@${github.login}`,
                  { label: 'Disconnect', onPress: () => onDisconnectGitHub?.() },
                  true,
                )
              : row(
                  'Github',
                  'GitHub',
                  'Unlocks trails',
                  { label: 'Connect', onPress: () => onConnectGitHub?.(), primary: true },
                  true,
                )}
          </View>
        </>
      )}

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
  back: { width: 44, height: 44, marginLeft: 8, alignItems: 'center', justifyContent: 'center' },
  identity: {
    alignItems: 'center',
    gap: 16,
    paddingHorizontal: 20,
    marginTop: 24,
  },
  identityText: { alignItems: 'center', gap: 4 },
  botGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    paddingHorizontal: 16,
  },
  botCard: {
    flexBasis: '47%',
    flexGrow: 1,
    maxWidth: '48.5%',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 18,
    borderRadius: 16,
  },
  botCardAlone: { maxWidth: '100%' },
  botName: {
    fontSize: 17,
    fontWeight: '600',
    marginTop: 6,
  },
  botSub: {
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
  },
  name: {
    fontSize: 22,
    fontWeight: '600',
  },
  email: { fontSize: 15 },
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
