/**
 * Signing in through OpenBot's OAuth server.
 *
 * The app is a public client: it registers itself, sends the person to the
 * browser with a PKCE challenge, and trades the code that comes back for a
 * short-lived access token and a refresh token. There is no client secret.
 *
 * A fresh registration is made for every sign-in. OpenBot drops registrations
 * that go unused for a couple of days, and an authorize request for a dropped
 * one fails on a page in the browser where the app can't see it. Registering
 * each time costs one small request and can't hit that.
 */

import * as WebBrowser from 'expo-web-browser';

import { openBotConfig } from '../utils/config';
import type { OpenBotSession } from '../utils/openBotStorage';
import { generatePKCE, generateState } from '../utils/pkce';

export class OpenBotAuthError extends Error {
  constructor(
    message: string,
    /** OAuth error code when the server gave one, e.g. `invalid_grant`. */
    readonly code?: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = 'OpenBotAuthError';
  }
}

interface TokenResponse {
  access_token: string;
  refresh_token: string;
  expires_in: number;
}

function form(fields: Record<string, string>): RequestInit {
  return {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    // OpenBot's token endpoint reads form bodies only.
    body: Object.entries(fields)
      .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(value)}`)
      .join('&'),
  };
}

async function readError(response: Response, fallback: string): Promise<OpenBotAuthError> {
  const body = (await response.json().catch(() => null)) as {
    error?: string;
    error_description?: string;
  } | null;
  return new OpenBotAuthError(
    body?.error_description ?? fallback,
    body?.error,
    response.status,
  );
}

async function requestTokens(clientId: string, fields: Record<string, string>): Promise<OpenBotSession> {
  const response = await fetch(
    `${openBotConfig.baseUrl}/oauth/token`,
    form({ client_id: clientId, ...fields }),
  );
  if (!response.ok) throw await readError(response, 'Sign-in failed. Try again.');
  const tokens = (await response.json()) as TokenResponse;
  return {
    clientId,
    accessToken: tokens.access_token,
    refreshToken: tokens.refresh_token,
    accessExpiresAt: Date.now() + tokens.expires_in * 1000,
  };
}

async function registerClient(): Promise<string> {
  const response = await fetch(`${openBotConfig.baseUrl}/oauth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      client_name: openBotConfig.clientName,
      redirect_uris: [openBotConfig.redirectUri],
    }),
  });
  if (!response.ok) throw await readError(response, "Couldn't start sign-in. Try again.");
  return ((await response.json()) as { client_id: string }).client_id;
}

/**
 * Opens the browser for the person to sign in and choose their Bots.
 * Resolves to null when they close it or say no.
 */
export async function signInWithBrowser(): Promise<OpenBotSession | null> {
  const clientId = await registerClient();
  const { codeVerifier, codeChallenge } = await generatePKCE();
  const state = await generateState();

  const query = Object.entries({
    response_type: 'code',
    client_id: clientId,
    redirect_uri: openBotConfig.redirectUri,
    code_challenge: codeChallenge,
    code_challenge_method: 'S256',
    state,
  })
    .map(([key, value]) => `${key}=${encodeURIComponent(value)}`)
    .join('&');

  const result = await WebBrowser.openAuthSessionAsync(
    `${openBotConfig.baseUrl}/oauth/authorize?${query}`,
    openBotConfig.redirectUri,
  );
  if (result.type !== 'success') return null;

  // The redirect is `scheme:/path?query`, which URL parsing handles unevenly
  // across engines, so the query is read by hand.
  const params = new Map(
    ((result.url ?? '').split('?')[1] ?? '')
      .split('#')[0]
      .split('&')
      .filter(Boolean)
      .map((pair) => {
        const [key, value = ''] = pair.split('=');
        return [decodeURIComponent(key), decodeURIComponent(value.replace(/\+/g, ' '))] as const;
      }),
  );

  // A response that isn't for this attempt, or isn't from this server, is dropped.
  if (params.get('state') !== state || params.get('iss') !== openBotConfig.baseUrl) {
    throw new OpenBotAuthError('Sign-in could not be verified. Try again.');
  }
  const error = params.get('error');
  if (error === 'access_denied') return null;
  if (error) {
    throw new OpenBotAuthError(params.get('error_description') ?? 'Sign-in failed.', error);
  }
  const code = params.get('code');
  if (!code) throw new OpenBotAuthError('Sign-in failed. Try again.');

  return requestTokens(clientId, {
    grant_type: 'authorization_code',
    code,
    redirect_uri: openBotConfig.redirectUri,
    code_verifier: codeVerifier,
  });
}

/** Email and password sign-in, which OpenBot offers for one review account only. */
export async function signInWithPassword(email: string, password: string): Promise<OpenBotSession> {
  const clientId = await registerClient();
  try {
    return await requestTokens(clientId, {
      grant_type: 'password',
      username: email,
      password,
    });
  } catch (error) {
    // Where no review account is set up the server doesn't know this kind of
    // sign-in at all; to the person that is just a wrong email or password.
    if (error instanceof OpenBotAuthError && error.code === 'unsupported_grant_type') {
      throw new OpenBotAuthError('That email or password is not right.', error.code, error.status);
    }
    throw error;
  }
}

/** Trades the refresh token for a new pair. The old refresh token stops working. */
export function refreshSession(session: OpenBotSession): Promise<OpenBotSession> {
  return requestTokens(session.clientId, {
    grant_type: 'refresh_token',
    refresh_token: session.refreshToken,
  });
}

/** Ends the sign-in on the server. Best effort: signing out locally never waits on it. */
export async function revokeSession(session: OpenBotSession): Promise<void> {
  await fetch(`${openBotConfig.baseUrl}/oauth/revoke`, form({ token: session.refreshToken })).catch(
    () => undefined,
  );
}
