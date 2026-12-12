/**
 * View-model types for the OpenBot screens. They follow the shapes OpenBot's
 * `/api/delivery` routes return, so the real services can feed these views
 * without a mapping layer.
 */

export interface OpenBotBot {
  id: string;
  name: string;
  /** One line on what the Bot is for. */
  description?: string;
  /**
   * The person's main Bot: the one the app opens to, which hands a question to
   * the others when one of them knows the subject better.
   */
  principal?: boolean;
}

export interface OpenBotConversation {
  id: string;
  name: string;
  agentIds: string[];
  lastMessage?: string;
  /** ISO timestamp. */
  lastMessageAt?: string;
  /**
   * The Bot is working on a reply right now. The server's conversation list
   * does not report this (its `active` only means "not deleted"), so real data
   * leaves it unset.
   */
  working?: boolean;
}

/**
 * Where a sent message is in OpenBot's delivery pipeline. `accepted` means the
 * Bot's turn is waiting on the person's approval in OpenBot.
 */
export type OpenBotMessageState =
  | 'queued'
  | 'running'
  | 'accepted'
  | 'sent'
  | 'delivered'
  | 'failed';

/** A tool the Bot called during a reply. `args` is as the server stored it: an object or JSON text. */
export interface OpenBotToolCall {
  id: string;
  name: string;
  args: unknown;
}

/**
 * What the Bot is doing while a sent message is `running`, as OpenBot reports it
 * alongside the message's state. Gone once the reply lands.
 */
export interface OpenBotProgress {
  /** Tools called so far this turn, oldest first. The last is the one running or just run. */
  tools: OpenBotToolCall[];
  /** The Bot's words so far. */
  text?: string;
}

export interface OpenBotMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  /** ISO timestamp. */
  createdAt?: string;
  /** Only set on the person's own messages. */
  state?: OpenBotMessageState;
  /** Only on the person's own message while the Bot works on it. */
  progress?: OpenBotProgress;
  /** Only on the Bot's replies: every tool it called on the way to this reply, in order. */
  toolCalls?: OpenBotToolCall[];
  /** Names of the Bots this reply handed the question to. Their answers follow as their own messages. */
  handedTo?: string[];
  /** Only on the person's own message: they stopped waiting for the reply. The Bot may still finish it. */
  stopped?: boolean;
  /** Set when another Bot wrote this message, answering a hand-off. */
  answeredBy?: { id: string; name?: string };
}

/**
 * Names of the Bots a conversation is still waiting to hear from: the latest
 * reply handed the question on, and fewer answers have arrived than were asked for.
 */
export function awaitedBots(messages: OpenBotMessage[]): string[] {
  let asked: string[] = [];
  let answered = 0;
  for (const message of messages) {
    if (message.role === 'user') {
      asked = [];
      answered = 0;
    } else if (message.answeredBy) {
      answered += 1;
    } else if (message.handedTo?.length) {
      asked = [...asked, ...message.handedTo];
    } else if (asked.length > 0) {
      // The asking Bot spoke again, which it does when an answer never came.
      asked = [];
      answered = 0;
    }
  }
  return asked.slice(answered);
}

/** "mcp__trails__list_trails" gives "List trails": the tool's own name, in words. */
function toolWords(name: string): string {
  const own = name.split('__').pop() ?? name;
  const words = own.replace(/[_-]+/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').trim().toLowerCase();
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : name;
}

/** The short values among a call's arguments: which trail, which repository, which file. */
function toolSubject(args: unknown): string {
  let input = args;
  if (typeof input === 'string') {
    try {
      input = JSON.parse(input);
    } catch {
      return '';
    }
  }
  if (!input || typeof input !== 'object' || Array.isArray(input)) return '';
  return Object.values(input)
    .filter((value): value is string | number => typeof value === 'string' || typeof value === 'number')
    .map(String)
    .filter((value) => value.length > 0 && value.length <= 48 && !value.includes('\n'))
    .slice(0, 2)
    .join(' · ');
}

/** One thing the Bot did on the way to a reply, in words. */
export interface ReplyStep {
  id: string;
  label: string;
  /** What it was done to: a trail, a repository, a file. */
  detail?: string;
}

/**
 * What the Bot did on the way to a reply, oldest first. Calls that are drawn as
 * something of their own (a list to pick from, a model, a hand-off) are left out.
 */
export function replySteps(calls: OpenBotToolCall[] | undefined): ReplyStep[] {
  return (calls ?? [])
    .filter((call) => {
      const own = call.name.split('__').pop() ?? call.name;
      return !/^show[A-Z]/.test(own) && !own.includes('subsystem_model') && own !== 'message_bot';
    })
    .map((call) => {
      const detail = toolSubject(call.args);
      return { id: call.id, label: toolWords(call.name), ...(detail ? { detail } : {}) };
    });
}

/** One line on what the Bot is doing right now, or null when it has not called a tool yet. */
export function progressLabel(progress: OpenBotProgress | undefined): string | null {
  const tool = progress?.tools[progress.tools.length - 1];
  if (!tool) return null;
  const subject = toolSubject(tool.args);
  return subject ? `${toolWords(tool.name)} · ${subject}` : toolWords(tool.name);
}

export interface OpenBotAccount {
  name: string;
  email: string;
}

export interface GitHubConnection {
  login: string;
  avatarUrl?: string;
}

/** Stable colour for a Bot's avatar, picked from its id. */
const AVATAR_COLORS = ['#2ec5e8', '#E05D2B', '#2dd4a7', '#f5a623', '#a78bfa', '#f472b6'];

export function botColor(id: string): string {
  let hash = 0;
  for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) | 0;
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

export function relativeTime(iso: string | undefined, now: number = Date.now()): string {
  if (!iso) return '';
  const minutes = Math.max(0, Math.round((now - new Date(iso).getTime()) / 60000));
  if (minutes < 1) return 'now';
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.round(hours / 24);
  return days < 7 ? `${days}d` : `${Math.round(days / 7)}w`;
}

/**
 * What a conversation is called in a list of them. The server names most
 * conversations after their Bot, which tells several with one Bot apart no
 * better than a face does, so those go by the latest thing said in them.
 */
export function sessionTitle(
  conversation: Pick<OpenBotConversation, 'name' | 'lastMessage'>,
  botNames: string[] = [],
): string {
  const name = conversation.name.trim();
  if (name && !botNames.includes(name)) return name;
  const said = conversation.lastMessage?.trim().split('\n')[0];
  return said || name || 'New conversation';
}

/** Which heading a conversation sits under in the list. */
export type DayGroup = 'Today' | 'Yesterday' | 'Older';

export function dayGroup(iso: string | undefined, now: number = Date.now()): DayGroup {
  if (!iso) return 'Older';
  const startOfToday = new Date(now).setHours(0, 0, 0, 0);
  const time = new Date(iso).getTime();
  if (time >= startOfToday) return 'Today';
  return time >= startOfToday - 86400000 ? 'Yesterday' : 'Older';
}

export function clockTime(iso: string | undefined): string {
  if (!iso) return '';
  return new Date(iso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
}

/** "12s", then "3m 04s" once past a minute. */
export function elapsedLabel(sinceIso: string | undefined, now: number = Date.now()): string {
  if (!sinceIso) return '';
  const seconds = Math.max(0, Math.floor((now - new Date(sinceIso).getTime()) / 1000));
  if (seconds < 60) return `${seconds}s`;
  return `${Math.floor(seconds / 60)}m ${String(seconds % 60).padStart(2, '0')}s`;
}
