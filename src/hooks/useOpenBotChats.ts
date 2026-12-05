import { useCallback, useEffect, useState } from 'react';

import { listBots, listConversations } from '../services/OpenBotApiService';
import type { OpenBotBot, OpenBotConversation } from '../screens/openbot/types';

/** The Bots the app was granted and the conversations with them, for the Chat tab. */
export function useOpenBotChats() {
  const [bots, setBots] = useState<OpenBotBot[]>([]);
  const [conversations, setConversations] = useState<OpenBotConversation[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    try {
      const [nextBots, nextConversations] = await Promise.all([listBots(), listConversations()]);
      setBots(nextBots);
      setConversations(nextConversations);
      setError(null);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Something went wrong.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { bots, conversations, isLoading, error, reload };
}
