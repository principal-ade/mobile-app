/**
 * Whether the person is signed in through OpenBot, and the actions that
 * change it. The session itself lives in `openBotSession`; this mirrors it
 * into React and owns the sign-in UI state.
 */

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { PropsWithChildren } from 'react';

import {
  OpenBotAuthError,
  revokeSession,
  signInWithBrowser,
  signInWithPassword,
} from '../services/OpenBotAuthService';
import { openBotSession } from '../services/OpenBotSessionManager';

interface OpenBotContextValue {
  /** False until the stored session has been read at start-up. */
  isReady: boolean;
  isSignedIn: boolean;
  isSigningIn: boolean;
  error: string | null;
  signIn: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const OpenBotContext = createContext<OpenBotContextValue | undefined>(undefined);

export function OpenBotProvider({ children }: PropsWithChildren) {
  const [isReady, setIsReady] = useState(false);
  const [isSignedIn, setIsSignedIn] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Also fires when a refresh finds the sign-in has ended, which is what
    // sends the person back to the sign-in screen.
    const unsubscribe = openBotSession.subscribe((session) => setIsSignedIn(session !== null));
    openBotSession
      .load()
      .catch(() => null)
      .finally(() => setIsReady(true));
    return unsubscribe;
  }, []);

  const run = useCallback(async (attempt: () => Promise<void>) => {
    setIsSigningIn(true);
    setError(null);
    try {
      await attempt();
    } catch (caught) {
      setError(
        caught instanceof OpenBotAuthError
          ? caught.message
          : "Couldn't sign in. Check your connection and try again.",
      );
    } finally {
      setIsSigningIn(false);
    }
  }, []);

  const signIn = useCallback(
    () =>
      run(async () => {
        const session = await signInWithBrowser();
        // Null: they closed the browser or said no. Not an error.
        if (session) await openBotSession.set(session);
      }),
    [run],
  );

  const signInWithEmail = useCallback(
    (email: string, password: string) =>
      run(async () => {
        await openBotSession.set(await signInWithPassword(email, password));
      }),
    [run],
  );

  const signOut = useCallback(async () => {
    const session = openBotSession.current;
    await openBotSession.clear();
    if (session) void revokeSession(session);
  }, []);

  const value = useMemo(
    () => ({ isReady, isSignedIn, isSigningIn, error, signIn, signInWithEmail, signOut }),
    [isReady, isSignedIn, isSigningIn, error, signIn, signInWithEmail, signOut],
  );

  return <OpenBotContext.Provider value={value}>{children}</OpenBotContext.Provider>;
}

export function useOpenBot(): OpenBotContextValue {
  const context = useContext(OpenBotContext);
  if (!context) throw new Error('useOpenBot must be used within an OpenBotProvider');
  return context;
}
