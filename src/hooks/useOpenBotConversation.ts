import { useCallback, useEffect, useRef, useState } from 'react';
import * as Crypto from 'expo-crypto';

import {
  getHistory,
  getMessageState,
  sendMessage,
  startConversation,
} from '../services/OpenBotApiService';
import type { OpenBotMessage, OpenBotMessageState } from '../screens/openbot/types';

/** How often a sent message's delivery state is checked. OpenBot's own client uses the same. */
const POLL_MS = 2000;
/** After this long with no answer the message is shown as failed and can be retried. */
const GIVE_UP_MS = 10 * 60_000;

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const settled = (state: OpenBotMessageState) =>
  state === 'sent' || state === 'delivered' || state === 'failed';

/**
 * One conversation with a Bot: its history, and sending with the polling that
 * follows. With no `conversationId` the conversation is created by the first
 * message, so opening a Bot and backing out leaves nothing behind.
 */
export function useOpenBotConversation(agentId: string, initialConversationId?: string) {
  const [messages, setMessages] = useState<OpenBotMessage[]>([]);
  const [isLoading, setIsLoading] = useState(Boolean(initialConversationId));
  const conversationRef = useRef(initialConversationId);
  const alive = useRef(true);

  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  useEffect(() => {
    if (!initialConversationId) return;
    getHistory(initialConversationId, agentId)
      .then((history) => alive.current && setMessages(history))
      .catch(() => undefined)
      .finally(() => alive.current && setIsLoading(false));
  }, [agentId, initialConversationId]);

  const patch = (id: string, change: Partial<OpenBotMessage>) =>
    setMessages((current) =>
      current.map((message) => (message.id === id ? { ...message, ...change } : message)),
    );

  /** Sends `local`, then follows it until the turn settles and the reply can be read. */
  const deliver = useCallback(
    async (local: OpenBotMessage) => {
      try {
        conversationRef.current ??= (await startConversation(agentId)).id;
        const conversationId = conversationRef.current;
        const sent = await sendMessage({
          conversationId,
          agentId,
          text: local.content,
          externalId: local.id,
        });
        if (!sent.id) {
          // Nothing to follow: fall back to reading the thread once.
          await wait(POLL_MS);
          if (alive.current) setMessages(await getHistory(conversationId, agentId));
          return;
        }
        const startedAt = Date.now();
        while (alive.current && Date.now() - startedAt < GIVE_UP_MS) {
          await wait(POLL_MS);
          const { state } = await getMessageState(conversationId, sent.id);
          if (!alive.current) return;
          if (state === 'failed') break;
          if (settled(state)) {
            setMessages(await getHistory(conversationId, agentId));
            return;
          }
          // `accepted` keeps polling: the turn resumes once the person approves it.
          patch(local.id, { state });
        }
        if (alive.current) patch(local.id, { state: 'failed' });
      } catch {
        if (alive.current) patch(local.id, { state: 'failed' });
      }
    },
    [agentId],
  );

  const send = useCallback(
    (text: string) => {
      const local: OpenBotMessage = {
        // Doubles as the server's idempotency key, so a retry is the same message.
        id: Crypto.randomUUID(),
        role: 'user',
        content: text,
        createdAt: new Date().toISOString(),
        state: 'queued',
      };
      setMessages((current) => [...current, local]);
      void deliver(local);
    },
    [deliver],
  );

  const retry = useCallback(
    (message: OpenBotMessage) => {
      const again = { ...message, state: 'queued' as const, createdAt: new Date().toISOString() };
      patch(message.id, again);
      void deliver(again);
    },
    [deliver],
  );

  return { messages, isLoading, send, retry };
}
