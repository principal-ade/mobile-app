import { deleteSecureItem, getSecureItem, setSecureItem } from './authStorage';

const SESSION_KEY = 'openbot_session';

/** What the app holds after signing in through OpenBot. */
export interface OpenBotSession {
  /** The app's registration with OpenBot. Refreshing needs it. */
  clientId: string;
  accessToken: string;
  /** Replaced on every refresh. Only the newest one works. */
  refreshToken: string;
  /** Epoch milliseconds. */
  accessExpiresAt: number;
}

export async function loadOpenBotSession(): Promise<OpenBotSession | null> {
  const raw = await getSecureItem(SESSION_KEY);
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<OpenBotSession>;
    if (
      typeof parsed.clientId === 'string' &&
      typeof parsed.accessToken === 'string' &&
      typeof parsed.refreshToken === 'string' &&
      typeof parsed.accessExpiresAt === 'number'
    ) {
      return parsed as OpenBotSession;
    }
  } catch {
    // Fall through: an unreadable session is the same as none.
  }
  return null;
}

export async function saveOpenBotSession(session: OpenBotSession): Promise<void> {
  await setSecureItem(SESSION_KEY, JSON.stringify(session));
}

export async function clearOpenBotSession(): Promise<void> {
  await deleteSecureItem(SESSION_KEY);
}
