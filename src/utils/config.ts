import Constants from 'expo-constants';
import { Platform } from 'react-native';

interface AuthConfig {
  authServerUrl: string;
  appScheme: string;
}

interface ApiConfig {
  baseUrl: string;
}

const extra = (Constants.expoConfig?.extra ?? {}) as Partial<{
  authServerUrl: string;
  apiBaseUrl: string;
  webBaseUrl: string;
  openBotUrl: string;
  signInFirst: boolean;
  trails: boolean;
}>;

const scheme = Constants.expoConfig?.scheme ?? 'principal-ai';

export const authConfig: AuthConfig = {
  authServerUrl: extra.authServerUrl ?? 'https://auth.principal-ade.com',
  appScheme: typeof scheme === 'string' ? scheme : scheme[0] ?? 'principal-ai',
};

// API configuration - uses localhost in dev, production in release
// Can be overridden via app.json extra.apiBaseUrl
export const apiConfig: ApiConfig = {
  baseUrl: extra.apiBaseUrl ?? (__DEV__ ? 'http://localhost:3000/api' : 'https://app.principal-ade.com/api'),
};

// Public web origin for shareable links (QR codes, copy-link, native share).
// Unlike `apiConfig.baseUrl`, this must ALWAYS be a publicly reachable URL —
// a shared link is opened on someone else's device, so it can never point at
// the dev machine's localhost, even in a dev build. Override via
// app.json extra.webBaseUrl if needed.
export const WEB_ORIGIN: string =
  extra.webBaseUrl ?? 'https://app.principal-ade.com';

export function isAuthConfigValid(): boolean {
  return Boolean(authConfig.authServerUrl);
}

export function getAuthCallbackUrl(): string {
  return `${authConfig.appScheme}://auth/callback`;
}

// OpenBot is where people sign in and where their Bots live. Its name is
// internal: nothing the person sees should say "OpenBot".
// Override via app.json extra.openBotUrl.
const appId =
  Platform.OS === 'android'
    ? Constants.expoConfig?.android?.package
    : Constants.expoConfig?.ios?.bundleIdentifier;

export const openBotConfig = {
  // This has to be the address the server calls itself: sign-in checks the
  // `iss` it sends back against this, and refuses a reply from any other name.
  baseUrl: (extra.openBotUrl ?? 'https://team.principalai.app').replace(/\/+$/, ''),
  // OpenBot only sends an installed app back through a reversed-domain scheme
  // (RFC 8252), so this uses the app id rather than the `principal-ai` scheme.
  redirectUri: `${appId ?? 'com.noetic-labs.principal-ai-mobile'}:/oauth/callback`,
  clientName: 'Principal AI',
};

/**
 * Sign-in-first mode: signing in through OpenBot is required and GitHub
 * becomes an optional connection that unlocks the trail tabs. Off until the
 * OpenBot deployment supports the app; turn on with app.json extra.signInFirst.
 */
export const signInFirst: boolean = extra.signInFirst === true;

/**
 * Whether the GitHub-backed side of the app is shown: the Inbox, Bookmarks and
 * Recent tabs, and the GitHub connection on the You tab. In sign-in-first mode
 * it is hidden so the app is chat only; bring it back with app.json
 * extra.trails. Outside that mode it is the whole app, so it is always on.
 */
export const trailsEnabled: boolean = !signInFirst || extra.trails === true;

/**
 * Chat is the whole app: there are no tabs, and the account screen is opened
 * from the conversations panel.
 */
export const chatOnly: boolean = signInFirst && !trailsEnabled;
