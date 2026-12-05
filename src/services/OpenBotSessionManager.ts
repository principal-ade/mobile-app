/**
 * The one place the OpenBot session lives while the app runs.
 *
 * It exists outside React because refreshing has to be single-flight across
 * the whole app: OpenBot replaces the refresh token on every use and treats a
 * second use of the old one as theft, ending the sign-in. Two screens
 * refreshing at once would do exactly that, so every caller awaits the same
 * refresh.
 */

import {
  clearOpenBotSession,
  loadOpenBotSession,
  saveOpenBotSession,
} from '../utils/openBotStorage';
import type { OpenBotSession } from '../utils/openBotStorage';
import { openBotConfig } from '../utils/config';
import { OpenBotAuthError, refreshSession } from './OpenBotAuthService';

/** Refresh this long before the access token runs out, so a request never carries a dying one. */
const REFRESH_MARGIN_MS = 60_000;

type Listener = (session: OpenBotSession | null) => void;

let session: OpenBotSession | null = null;
let refreshing: Promise<OpenBotSession | null> | null = null;
const listeners = new Set<Listener>();

function publish() {
  for (const listener of listeners) listener(session);
}

export const openBotSession = {
  get current(): OpenBotSession | null {
    return session;
  },

  subscribe(listener: Listener): () => void {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },

  /** Reads the stored session at start-up. */
  async load(): Promise<OpenBotSession | null> {
    session = await loadOpenBotSession();
    publish();
    return session;
  },

  async set(next: OpenBotSession): Promise<void> {
    await saveOpenBotSession(next);
    session = next;
    publish();
  },

  async clear(): Promise<void> {
    await clearOpenBotSession();
    session = null;
    publish();
  },

  /**
   * Refreshes now, or joins the refresh already under way. Resolves to null
   * when the sign-in has ended, in which case the session has been cleared.
   */
  refresh(): Promise<OpenBotSession | null> {
    if (refreshing) return refreshing;
    const current = session;
    if (!current) return Promise.resolve(null);
    refreshing = (async () => {
      try {
        const next = await refreshSession(current);
        // Stored before anyone uses it: the old refresh token is already dead.
        await this.set(next);
        return next;
      } catch (error) {
        // The server said the sign-in is over. Anything else (offline, a 5xx)
        // leaves the session in place to try again later.
        if (
          error instanceof OpenBotAuthError &&
          (error.code === 'invalid_grant' || error.code === 'invalid_client')
        ) {
          await this.clear();
          return null;
        }
        throw error;
      } finally {
        refreshing = null;
      }
    })();
    return refreshing;
  },

  /** A usable access token, refreshed first if it is about to run out. Null when signed out. */
  async accessToken(): Promise<string | null> {
    if (!session) return null;
    if (session.accessExpiresAt - Date.now() > REFRESH_MARGIN_MS) return session.accessToken;
    return (await this.refresh())?.accessToken ?? null;
  },

  /**
   * `fetch` against OpenBot as the signed-in person. A 401 means the access
   * token was refused, so it is refreshed once and the request tried again.
   */
  async fetch(path: string, init: RequestInit = {}): Promise<Response> {
    const send = (token: string) =>
      fetch(`${openBotConfig.baseUrl}${path}`, {
        ...init,
        headers: { ...(init.headers as Record<string, string>), Authorization: `Bearer ${token}` },
      });
    const token = await this.accessToken();
    if (!token) throw new OpenBotAuthError('You are signed out.', 'signed_out', 401);
    const response = await send(token);
    if (response.status !== 401) return response;
    const refreshed = await this.refresh();
    if (!refreshed) throw new OpenBotAuthError('You are signed out.', 'signed_out', 401);
    return send(refreshed.accessToken);
  },
};
