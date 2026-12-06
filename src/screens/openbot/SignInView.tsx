/**
 * The logged-out landing screen: signing in (through OpenBot, which is never
 * named to the person) is the only way in. GitHub is connected later, from inside the app.
 */

import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@principal-ade/industry-theme';

import { FileCityLogo } from '../../components/FileCityLogo';
import { LoadingSpinner } from '../../components/LoadingSpinner';

interface SignInViewProps {
  onSignIn: () => void;
  /** Defaults to `onSignIn`: one browser flow covers new and returning people. */
  onSignUp?: () => void;
  /**
   * Email and password sign-in, for App Store review and demo accounts. The
   * link is only shown when this is given.
   */
  onEmailSignIn?: (email: string, password: string) => void;
  onLearnTrails?: () => void;
  /** Say that GitHub can be connected later. Off where the app is chat only. */
  mentionGitHub?: boolean;
  /** The browser sheet is open, or the code is being exchanged. */
  isSigningIn?: boolean;
  error?: string | null;
}

export function SignInView({
  onSignIn,
  onSignUp,
  onEmailSignIn,
  onLearnTrails,
  mentionGitHub = true,
  isSigningIn,
  error,
}: SignInViewProps) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const [emailMode, setEmailMode] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const canSubmit = email.trim().length > 0 && password.length > 0 && !isSigningIn;
  const input = {
    color: theme.colors.text,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.backgroundSecondary,
  };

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
        {error ? <Text style={[styles.error, { color: theme.colors.error }]}>{error}</Text> : null}

        {emailMode && onEmailSignIn ? (
          <>
            <TextInput
              style={[styles.textInput, input]}
              placeholder="Email"
              placeholderTextColor={theme.colors.textMuted}
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              autoCorrect={false}
              keyboardType="email-address"
              textContentType="username"
              editable={!isSigningIn}
            />
            <TextInput
              style={[styles.textInput, input]}
              placeholder="Password"
              placeholderTextColor={theme.colors.textMuted}
              value={password}
              onChangeText={setPassword}
              secureTextEntry
              autoCapitalize="none"
              autoCorrect={false}
              textContentType="password"
              editable={!isSigningIn}
              onSubmitEditing={() => canSubmit && onEmailSignIn(email.trim(), password)}
            />
            <TouchableOpacity
              style={[
                styles.primaryButton,
                { backgroundColor: theme.colors.primary, opacity: canSubmit ? 1 : 0.5 },
              ]}
              onPress={() => onEmailSignIn(email.trim(), password)}
              disabled={!canSubmit}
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
              onPress={() => {
                setEmailMode(false);
                setPassword('');
              }}
              disabled={isSigningIn}
            >
              <Text style={[styles.signUpText, { color: theme.colors.textSecondary }]}>Back</Text>
            </TouchableOpacity>
          </>
        ) : (
          <>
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
              You choose which Bots this app can talk to.
              {mentionGitHub ? ' GitHub is optional and can be connected later.' : ''}
            </Text>

            {onEmailSignIn ? (
              <TouchableOpacity
                style={styles.linkButton}
                onPress={() => setEmailMode(true)}
                disabled={isSigningIn}
              >
                <Text style={[styles.emailLink, { color: theme.colors.textSecondary }]}>
                  Sign in with email
                </Text>
              </TouchableOpacity>
            ) : null}
          </>
        )}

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
  emailLink: {
    fontSize: 14,
    fontWeight: '500',
  },
  textInput: {
    height: 48,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 14,
    fontSize: 16,
    marginBottom: 4,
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
