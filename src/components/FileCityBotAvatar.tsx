import React, { useEffect, useId, useState } from 'react';
import Svg, { ClipPath, Defs, G, Polygon, Rect } from 'react-native-svg';
import { useTheme } from '@principal-ade/industry-theme';

import { computeBotAvatarLayout } from './botAvatarLayout';
import type { BotAvatarBrow, BotAvatarLayoutOptions, BotLook } from './botAvatarLayout';

/**
 * React Native port of `FileCityBotAvatar` from the `logo-component`
 * workspace: a Bot's avatar in the brand's file-city grid, where the lit
 * files form a face that can change expression. `botAvatarLayout.ts` beside
 * this file is that package's layout module, copied verbatim; only the
 * renderer differs.
 *
 * The web original animates with CSS keyframes and transitions. Here the
 * face is re-rendered on a slow timer instead: a blink every few seconds,
 * and a step every 200ms while `thinking` or `talking`. Thinking also moves
 * the eyes, which the web original does not. Brow gradients and
 * the slide between expressions are not ported.
 */
export interface FileCityBotAvatarProps extends BotAvatarLayoutOptions {
  /** Rendered width and height. Default 44. */
  size?: number;
  /** Blink, pulse the `thinking` dots and move the `talking` mouth. Default false. */
  animated?: boolean;
}

const BLINK_EVERY_MS = 4600;
const BLINK_FOR_MS = 140;
const STEP_MS = 200;
/** Where the eyes go while thinking, each held for `STEPS_PER_LOOK` steps. */
const THINKING_LOOKS: BotLook[] = ['up-right', 'up', 'up-left', 'left', 'up-left', 'up', 'up-right', 'right'];
const STEPS_PER_LOOK = 3;

/** Whether the eyes are shut right now. Each Bot blinks on its own beat, set by its seed. */
function useBlink(active: boolean, seed: string): boolean {
  const [shut, setShut] = useState(false);
  useEffect(() => {
    if (!active) return;
    const offset = (Array.from(seed).reduce((sum, ch) => sum + ch.charCodeAt(0), 0) * 370) % 4000;
    let close: ReturnType<typeof setTimeout>;
    let open: ReturnType<typeof setTimeout>;
    const blink = (after: number) => {
      close = setTimeout(() => {
        setShut(true);
        open = setTimeout(() => {
          setShut(false);
          blink(BLINK_EVERY_MS);
        }, BLINK_FOR_MS);
      }, after);
    };
    blink(600 + offset);
    return () => {
      clearTimeout(close);
      clearTimeout(open);
      setShut(false);
    };
  }, [active, seed]);
  return shut;
}

/** A counter that advances every 200ms while `active`, driving the mouth. */
function useStep(active: boolean): number {
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (!active) return;
    const timer = setInterval(() => setStep((current) => current + 1), STEP_MS);
    return () => clearInterval(timer);
  }, [active]);
  return step;
}

/** A brow centred on the origin; rounded by stroking an inset outline back out. */
function Brow({ brow }: { brow: BotAvatarBrow }) {
  const [hLeft, hRight] =
    brow.side === 'left'
      ? [brow.heightOuter, brow.heightInner]
      : [brow.heightInner, brow.heightOuter];
  const r = Math.min(brow.rx, hLeft / 2, hRight / 2);
  const x = brow.width / 2 - r;
  const yL = hLeft / 2 - r;
  const yR = hRight / 2 - r;
  return (
    <Polygon
      points={`${-x},${-yL} ${x},${-yR} ${x},${yR} ${-x},${yL}`}
      fill={brow.fill}
      stroke={brow.fill}
      strokeWidth={r * 2}
      strokeLinejoin="round"
    />
  );
}

export function FileCityBotAvatar({ size = 44, animated = false, ...options }: FileCityBotAvatarProps) {
  const { theme } = useTheme();
  const clipId = `fcba-${useId().replace(/:/g, '')}`;
  const face = (options.variant ?? 'face') === 'face';
  const expression = options.expression ?? 'neutral';
  const moving = animated && face;
  const shut = useBlink(moving, options.seed ?? '');
  const step = useStep(moving && (expression === 'thinking' || expression === 'talking'));

  // While thinking, the eyes drift across the ceiling and back, so the face is
  // plainly busy even at header size where the mouth's dots are tiny.
  const wander =
    moving && expression === 'thinking' && options.look === undefined
      ? THINKING_LOOKS[Math.floor(step / STEPS_PER_LOOK) % THINKING_LOOKS.length]
      : undefined;

  const layout = computeBotAvatarLayout({
    ...options,
    ...(wander ? { look: wander } : {}),
    blink: options.blink ?? shut,
    color: options.color ?? theme.colors.text,
    background: options.background ?? theme.colors.backgroundSecondary,
  });
  const { view, radius } = layout;
  const shown = layout.mouth.filter((file) => file.visible);

  return (
    <Svg
      width={size}
      height={size}
      viewBox={`0 0 ${view} ${view}`}
      accessibilityRole="image"
      accessibilityLabel={layout.label}
    >
      <Defs>
        <ClipPath id={clipId}>
          <Rect x={0} y={0} width={view} height={view} rx={radius} />
        </ClipPath>
      </Defs>
      <G clipPath={`url(#${clipId})`}>
        <Rect x={0} y={0} width={view} height={view} fill={layout.bgColor} />
        {layout.cells.map((cell) => (
          <Rect
            key={cell.key}
            x={cell.x}
            y={cell.y}
            width={cell.sq}
            height={cell.sq}
            rx={cell.rx}
            fill={cell.fill}
            stroke={cell.stroke}
            strokeWidth={cell.strokeWidth}
          />
        ))}
        {layout.eyes.map((eye) => (
          <Rect
            key={eye.side}
            x={eye.x}
            y={eye.y}
            width={eye.width}
            height={eye.height}
            rx={eye.rx}
            fill={eye.fill}
          />
        ))}
        {layout.brows
          .filter((brow) => brow.visible)
          .map((brow) => (
            <G key={brow.side} transform={`translate(${brow.cx} ${brow.cy}) rotate(${brow.rotate})`}>
              <Brow brow={brow} />
            </G>
          ))}
        {shown.map((file, position) => {
          // Thinking: one dot at a time lights up, left to right.
          // Talking: neighbouring files take turns dropping, anchored at the bottom.
          const lit = moving && expression === 'thinking' ? step % shown.length === position : true;
          const squash =
            moving && expression === 'talking' && (step + position) % 2 === 0 ? 0.45 : 1;
          const height = file.height * squash;
          return (
            <Rect
              key={file.index}
              x={file.x}
              y={file.y + file.height - height}
              width={file.width}
              height={height}
              rx={Math.min(file.rx, height / 2)}
              fill={file.fill}
              opacity={lit ? 1 : 0.3}
            />
          );
        })}
      </G>
    </Svg>
  );
}
