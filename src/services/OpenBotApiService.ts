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
  OpenBotProgress,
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
  const { bots } = await request<{
    bots: { id: string; name: string; title?: string; principal?: boolean }[];
  }>('/bots');
  return bots.map((bot) => ({
    id: bot.id,
    name: bot.name,
    description: bot.title,
    ...(bot.principal === true ? { principal: true } : {}),
  }));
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
  toolCallId?: string;
  name?: unknown;
}

/** The tool a Bot calls to hand a question to another Bot, and how its result starts when that worked. */
const HANDOFF_TOOL = 'message_bot';
const HANDED_OVER = 'Handed to ';
/** An answer from another Bot carries an id of `bot-answer:<botId>:<runId>`. */
const ANSWER_ID_PREFIX = 'bot-answer:';

function answeringBotId(messageId: string | undefined): string | null {
  if (!messageId?.startsWith(ANSWER_ID_PREFIX)) return null;
  const rest = messageId.slice(ANSWER_ID_PREFIX.length);
  const cut = rest.lastIndexOf(':');
  return cut > 0 ? rest.slice(0, cut) : null;
}

/** "Handed to Relay. It has not replied yet…" gives "Relay". */
function handedToName(result: string): string | null {
  if (!result.startsWith(HANDED_OVER)) return null;
  const name = result.slice(HANDED_OVER.length).split('. ')[0].replace(/\.$/, '').trim();
  return name || null;
}

/** The `bot` a hand-off call names, from arguments that are an object or JSON text. */
function botArgument(args: unknown): string | null {
  let input = args;
  if (typeof input === 'string') {
    try {
      input = JSON.parse(input);
    } catch {
      return null;
    }
  }
  const bot = (input as { bot?: unknown } | null)?.bot;
  return typeof bot === 'string' && bot ? bot : null;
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
  // Hand-offs the turn has made so far: who was asked, by the name the server gave.
  let handedTo: string[] = [];
  const handoffCalls = new Set<string>();
  /** What each asked Bot was called in the hand-off, to name its answer when it lands. */
  const askedAs = new Map<string, string>();
  raw.forEach((message, index) => {
    if (message.role === 'tool') {
      const name =
        message.toolCallId && handoffCalls.has(message.toolCallId)
          ? handedToName(textOf(message.content))
          : null;
      if (!name) return;
      // The words usually come before the hand-off, so the reply is already in the list.
      const asker = messages[messages.length - 1];
      if (asker?.role === 'assistant' && !asker.answeredBy && pendingCalls.length === 0) {
        asker.handedTo = [...(asker.handedTo ?? []), name];
      } else {
        handedTo.push(name);
      }
      return;
    }
    if (message.role !== 'user' && message.role !== 'assistant') return;
    if (message.role === 'user') {
      pendingCalls = [];
      handedTo = [];
    } else {
      const calls = toolCallsOf(message.toolCalls, index);
      for (const call of calls) {
        if (call.name !== HANDOFF_TOOL) continue;
        handoffCalls.add(call.id);
        const bot = botArgument(call.args);
        if (bot) askedAs.set(bot.toLowerCase(), bot);
      }
      pendingCalls.push(...calls);
    }
    const content = textOf(message.content);
    // Rows with no text are not shown in the thread.
    if (!content.trim()) return;
    const answeringId = message.role === 'assistant' ? answeringBotId(message.id) : null;
    const answeringName = typeof message.name === 'string' && message.name ? message.name : undefined;
    messages.push({
      id: message.id ?? `history-${index}`,
      role: message.role,
      content,
      createdAt: typeof message.createdAt === 'string' ? message.createdAt : undefined,
      ...(message.role === 'user' ? { state: 'delivered' as const } : {}),
      ...(answeringId
        ? { answeredBy: { id: answeringId, name: answeringName ?? askedAs.get(answeringId.toLowerCase()) } }
        : {}),
      ...(message.role === 'assistant' && !answeringId && pendingCalls.length > 0
        ? { toolCalls: pendingCalls }
        : {}),
      ...(message.role === 'assistant' && !answeringId && handedTo.length > 0 ? { handedTo } : {}),
    });
    if (!answeringId) {
      pendingCalls = [];
      handedTo = [];
    }
  });
  // A Bot often says what it is about to do and only then does it, ending its turn on the
  // call with no more words. What it did after its last words belongs with those words.
  if (pendingCalls.length > 0 || handedTo.length > 0) {
    for (let at = messages.length - 1; at >= 0; at -= 1) {
      const last = messages[at];
      if (!last || last.role === 'user') break;
      if (last.answeredBy) continue;
      if (pendingCalls.length > 0) last.toolCalls = [...(last.toolCalls ?? []), ...pendingCalls];
      if (handedTo.length > 0) last.handedTo = [...(last.handedTo ?? []), ...handedTo];
      break;
    }
  }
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

/** What the Bot is doing mid-turn, from a server new enough to say. */
function progressOf(raw: unknown): OpenBotProgress | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const { tools, text } = raw as { tools?: unknown; text?: unknown };
  const calls = toolCallsOf(tools, 0);
  const words = typeof text === 'string' && text.trim() ? text : undefined;
  if (calls.length === 0 && !words) return undefined;
  return { tools: calls, ...(words ? { text: words } : {}) };
}

/**
 * Where a sent message is in delivery, and while it is running what the Bot is
 * doing. Anything unrecognised counts as failed.
 */
export async function getMessageState(
  conversationId: string,
  messageId: string,
): Promise<{ state: OpenBotMessageState; error?: string; progress?: OpenBotProgress }> {
  const result = await request<{ state: string; error?: string | null; progress?: unknown }>(
    `/conversations/${encodeURIComponent(conversationId)}/messages/${encodeURIComponent(messageId)}`,
  );
  const state = KNOWN_STATES.find((known) => known === result.state) ?? 'failed';
  const progress = state === 'running' ? progressOf(result.progress) : undefined;
  return { state, error: result.error ?? undefined, ...(progress ? { progress } : {}) };
}
