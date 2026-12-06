import React from 'react';
import { useTheme } from '@principal-ade/industry-theme';

import { FileCityBotAvatar } from '../../components/FileCityBotAvatar';
import type { BotExpression } from '../../components/botAvatarLayout';

/**
 * A Bot has no picture in OpenBot's API, so it gets a face in the brand's
 * file-city grid, in a colour picked from its id. `expression` lets the face
 * follow what the Bot is doing; `animated` makes it blink and move its mouth.
 */
export function BotAvatar({
  id,
  name,
  size = 44,
  expression = 'neutral',
  animated = false,
  onCard = false,
}: {
  id: string;
  /** Kept for callers; the face doesn't use it. */
  name?: string;
  size?: number;
  expression?: BotExpression;
  animated?: boolean;
  /** Sits on a card, whose colour is the avatar's usual panel: use the page colour instead. */
  onCard?: boolean;
}) {
  const { theme } = useTheme();
  void name;
  return (
    <FileCityBotAvatar
      seed={id}
      size={size}
      expression={expression}
      animated={animated}
      background={onCard ? theme.colors.background : undefined}
    />
  );
}
