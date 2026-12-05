/**
 * The logged-out landing screen: signing in (through OpenBot, which is never
 * named to the person) is the only way in. GitHub is connected later, from inside the app.
 */

import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@principal-ade/industry-theme';

import { FileCityLogo } from '../../components/FileCityLogo';
import { LoadingSpinner } from '../../components/LoadingSpinner';

interface SignInViewProps {
  onSignIn: () => void;
  /** Defaults to `onSignIn`: one browser flow covers new and returning people. */
  onSignUp?: () => void;
  onLearnTrails?: () => void;
  /** The browser sheet is open, or the code is being exchanged. */
  isSigningIn?: boolean;
  error?: string | null;
}

export function SignInView({ onSignIn, onSignUp, onLearnTrails, isSigningIn, error }: SignInViewProps) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: theme.colors.background,
          paddingTop: insets.top,
          paddingBottom: insets.bottom + 24,
        },
      ]}
    >
      <View style={styles.hero}>
        <FileCityLogo
          width={120}
          height={120}
          mark="P"
          primary={theme.colors.primary}
          accent={theme.colors.accent}
        />
        <Text style={[styles.appName, { color: theme.colors.text }]}>
          Principal <Text style={{ color: theme.colors.primary }}>AI</Text>
        </Text>
        <Text style={[styles.tagline, { color: theme.colors.textSecondary }]}>
          Codebase comprehension in the palm of your hand.
        </Text>
      </View>

      <View style={styles.actions}>
        {error ? (
          <Text style={[styles.error, { color: theme.colors.error }]}>{error}</Text>
        ) : null}

        <TouchableOpacity
          style={[
            styles.primaryButton,
            { backgroundColor: theme.colors.primary, opacity: isSigningIn ? 0.6 : 1 },
          ]}
          onPress={onSignIn}
          disabled={isSigningIn}
        >
          {isSigningIn ? (
            <LoadingSpinner size="small" color={theme.colors.background} />
          ) : (
            <Text style={[styles.primaryButtonText, { color: theme.colors.background }]}>
              Sign in
            </Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.linkButton}
          onPress={onSignUp ?? onSignIn}
          disabled={isSigningIn}
        >
          <Text style={[styles.signUpText, { color: theme.colors.text }]}>Sign up</Text>
        </TouchableOpacity>

        <Text style={[styles.hint, { color: theme.colors.textMuted }]}>
          You choose which Bots this app can talk to. GitHub is optional and
          can be connected later.
        </Text>

        {onLearnTrails ? (
          <>
            <View style={[styles.separator, { backgroundColor: theme.colors.border }]} />
            <TouchableOpacity style={styles.linkButton} onPress={onLearnTrails}>
              <Text style={[styles.learnText, { color: theme.colors.primary }]}>
                New here? Learn about trails ›
              </Text>
            </TouchableOpacity>
          </>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 28,
    justifyContent: 'space-between',
  },
  hero: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
  },
  appName: {
    fontSize: 30,
    fontWeight: '700',
  },
  tagline: {
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
    paddingHorizontal: 8,
  },
  actions: {
    gap: 8,
  },
  error: {
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 4,
  },
  primaryButton: {
    height: 52,
    borderRadius: 12,
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryButtonText: {
    fontSize: 17,
    fontWeight: '600',
  },
  hint: {
    fontSize: 13,
    lineHeight: 18,
    textAlign: 'center',
    paddingHorizontal: 12,
    marginTop: 4,
  },
  linkButton: {
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  signUpText: {
    fontSize: 16,
    fontWeight: '500',
  },
  learnText: {
    fontSize: 16,
    fontWeight: '500',
  },
  separator: {
    height: StyleSheet.hairlineWidth,
    marginVertical: 12,
  },
});
