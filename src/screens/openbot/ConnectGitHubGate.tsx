/**
 * What a GitHub-backed tab shows until GitHub is connected. The tab stays in
 * the bar so people can see what connecting unlocks.
 */

import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@principal-ade/industry-theme';

import { LoadingSpinner } from '../../components/LoadingSpinner';
import { LucideIcon } from '../../components/LucideIcon';
import type { LucideIconName } from '../../components/LucideIcon';

interface ConnectGitHubGateProps {
  /** The tab's name, shown as the screen title. */
  title: string;
  icon: LucideIconName;
  /** What this tab does once GitHub is connected. */
  body: string;
  onConnect: () => void;
  isConnecting?: boolean;
}

export function ConnectGitHubGate({
  title,
  icon,
  body,
  onConnect,
  isConnecting,
}: ConnectGitHubGateProps) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.background }]}>
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <Text style={[styles.title, { color: theme.colors.text }]}>{title}</Text>
      </View>

      <View style={styles.body}>
        <View style={[styles.iconWrap, { backgroundColor: theme.colors.surface }]}>
          <LucideIcon name={icon} size={34} color={theme.colors.textSecondary} />
          <View
            style={[
              styles.lock,
              { backgroundColor: theme.colors.background, borderColor: theme.colors.border },
            ]}
          >
            <LucideIcon name="Lock" size={13} color={theme.colors.textSecondary} />
          </View>
        </View>

        <Text style={[styles.heading, { color: theme.colors.text }]}>
          Connect GitHub to use {title}
        </Text>
        <Text style={[styles.text, { color: theme.colors.textSecondary }]}>{body}</Text>

        <TouchableOpacity
          style={[
            styles.button,
            { backgroundColor: theme.colors.text, opacity: isConnecting ? 0.6 : 1 },
          ]}
          onPress={onConnect}
          disabled={isConnecting}
        >
          {isConnecting ? (
            <LoadingSpinner size="small" color={theme.colors.background} />
          ) : (
            <>
              <LucideIcon name="Github" size={20} color={theme.colors.background} />
              <Text style={[styles.buttonText, { color: theme.colors.background }]}>
                Connect GitHub
              </Text>
            </>
          )}
        </TouchableOpacity>

        <Text style={[styles.note, { color: theme.colors.textMuted }]}>
          Chat works without it.
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    paddingHorizontal: 20,
    paddingBottom: 8,
  },
  title: {
    fontSize: 30,
    fontWeight: '700',
  },
  body: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 36,
    paddingBottom: 48,
    gap: 12,
  },
  iconWrap: {
    width: 84,
    height: 84,
    borderRadius: 42,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  lock: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heading: {
    fontSize: 20,
    fontWeight: '700',
    textAlign: 'center',
  },
  text: {
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
  },
  button: {
    marginTop: 12,
    height: 50,
    alignSelf: 'stretch',
    borderRadius: 12,
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: {
    fontSize: 16,
    fontWeight: '600',
  },
  note: { fontSize: 13 },
});
