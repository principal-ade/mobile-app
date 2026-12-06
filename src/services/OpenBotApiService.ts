/**
 * The chat routes OpenBot offers a signed-in app: the Bots it was granted,
 * conversations with them, and messages. Every call goes through the session
 * manager, which adds the token and refreshes it when needed.
 *
 * There is no streaming for apps. A message is sent, its delivery state is
 * polled, and the reply is read from the conversation's history once the turn
 * has finished.
 */

import type {
  OpenBotBot,
  OpenBotConversation,
  OpenBotMessage,
  OpenBotMessageState,
  OpenBotToolCall,
} from '../screens/openbot/types';
import { openBotSession } from './OpenBotSessionManager';

export class OpenBotApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = 'OpenBotApiError';
  }
}

const BASE = '/api/delivery';

async function request<T>(path: string, init?: { method?: string; body?: unknown }): Promise<T> {
  const response = await openBotSession.fetch(`${BASE}${path}`, {
    method: init?.method ?? (init?.body ? 'POST' : 'GET'),
    ...(init?.body
      ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(init.body) }
      : {}),
  });
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as { error?: string } | null;
    throw new OpenBotApiError(body?.error ?? 'Something went wrong. Try again.', response.status);
  }
  return (await response.json()) as T;
}

export async function listBots(): Promise<OpenBotBot[]> {
  const { bots } = await request<{ bots: { id: string; name: string; title?: string }[] }>(
    '/bots',
  );
  return bots.map((bot) => ({ id: bot.id, name: bot.name, description: bot.title }));
}

interface RawConversation {
  id: string;
  name?: string | null;
  agentIds?: string[];
  /** True while the conversation exists (not deleted). Says nothing about a reply in progress. */
  active?: boolean;
  lastMessage?: unknown;
  lastMessageAt?: string | null;
}

/** A message's text, whether it arrives as a string or as a list of parts. */
function textOf(content: unknown): string {
  if (typeof content === 'string') return content;
  if (Array.isArray(content)) {
    return content
      .map((part) =>
        typeof part === 'string'
          ? part
          : part && typeof part === 'object' && typeof (part as { text?: unknown }).text === 'string'
            ? (part as { text: string }).text
            : '',
      )
      .join('');
  }
  if (content && typeof content === 'object') {
    const inner = content as { text?: unknown; content?: unknown };
    return textOf(inner.text ?? inner.content ?? '');
  }
  return '';
}

export async function listConversations(): Promise<OpenBotConversation[]> {
  const all: RawConversation[] = [];
  let cursor: string | null | undefined;
  // A page holds 100; a handful of pages covers anything a phone should list.
  for (let page = 0; page < 5; page++) {
    const result = await request<{ conversations: RawConversation[]; nextCursor?: string | null }>(
      `/conversations${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ''}`,
    );
    all.push(...result.conversations);
    cursor = result.nextCursor;
    if (!cursor) break;
  }
  return all
    .map((raw) => ({
      id: raw.id,
      name: raw.name ?? '',
      agentIds: raw.agentIds ?? [],
      lastMessage: textOf(raw.lastMessage) || undefined,
      lastMessageAt: raw.lastMessageAt ?? undefined,
    }))
    .sort((a, b) => (b.lastMessageAt ?? '').localeCompare(a.lastMessageAt ?? ''));
}

export async function startConversation(agentId: string): Promise<{ id: string }> {
  const { conversation } = await request<{ conversation: { id: string } }>('/conversations', {
    body: { agentId },
  });
  return conversation;
}

interface RawMessage {
  id?: string;
  role?: string;
  content?: unknown;
  createdAt?: string;
  toolCalls?: unknown;
}

/** The tool calls on a history row, skipping any entry that is not one. */
function toolCallsOf(raw: unknown, messageIndex: number): OpenBotToolCall[] {
  if (!Array.isArray(raw)) return [];
  const calls: OpenBotToolCall[] = [];
  raw.forEach((entry, index) => {
    if (!entry || typeof entry !== 'object') return;
    const { id, name, args } = entry as { id?: unknown; name?: unknown; args?: unknown };
    if (typeof name !== 'string') return;
    calls.push({ id: typeof id === 'string' ? id : `call-${messageIndex}-${index}`, name, args });
  });
  return calls;
}

export async function getHistory(conversationId: string, agentId: string): Promise<OpenBotMessage[]> {
  const { history } = await request<{ history: RawMessage[] | { messages?: RawMessage[] } }>(
    `/conversations/${encodeURIComponent(conversationId)}/history?agentId=${encodeURIComponent(agentId)}`,
  );
  const raw = Array.isArray(history) ? history : (history?.messages ?? []);
  const messages: OpenBotMessage[] = [];
  // A turn is often several rows: the Bot calls tools, reads their results, then
  // writes. The calls are held until the row with the words and shown with it.
  let pendingCalls: OpenBotToolCall[] = [];
  raw.forEach((message, index) => {
    if (message.role !== 'user' && message.role !== 'assistant') return;
    if (message.role === 'user') pendingCalls = [];
    else pendingCalls.push(...toolCallsOf(message.toolCalls, index));
    const content = textOf(message.content);
    // Rows with no text are not shown in the thread.
    if (!content.trim()) return;
    messages.push({
      id: message.id ?? `history-${index}`,
      role: message.role,
      content,
      createdAt: typeof message.createdAt === 'string' ? message.createdAt : undefined,
      ...(message.role === 'user' ? { state: 'delivered' as const } : {}),
      ...(message.role === 'assistant' && pendingCalls.length > 0
        ? { toolCalls: pendingCalls }
        : {}),
    });
    pendingCalls = [];
  });
  return messages;
}

/**
 * Sends a message. `externalId` makes a retry of the same message safe: the
 * server keeps one copy however many times it arrives.
 */
export async function sendMessage(input: {
  conversationId: string;
  agentId: string;
  text: string;
  externalId: string;
}): Promise<{ id?: string }> {
  return request<{ queued: boolean; id?: string }>(
    `/conversations/${encodeURIComponent(input.conversationId)}/messages`,
    { body: { agentId: input.agentId, text: input.text, externalId: input.externalId } },
  );
}

const KNOWN_STATES: OpenBotMessageState[] = [
  'queued',
  'running',
  'accepted',
  'sent',
  'delivered',
  'failed',
];

/** Where a sent message is in delivery. Anything unrecognised counts as failed. */
export async function getMessageState(
  conversationId: string,
  messageId: string,
): Promise<{ state: OpenBotMessageState; error?: string }> {
  const result = await request<{ state: string; error?: string | null }>(
    `/conversations/${encodeURIComponent(conversationId)}/messages/${encodeURIComponent(messageId)}`,
  );
  const state = KNOWN_STATES.find((known) => known === result.state) ?? 'failed';
  return { state, error: result.error ?? undefined };
}
