import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing } from 'react-native';
import { G, Rect } from 'react-native-svg';
import { useTheme } from '@principal-ade/industry-theme';

import { computeFileCityLayout, fileCityLabel, FileCityPanel } from './FileCityLogo';
import type { FileCityLogoProps } from './FileCityLogo';

/**
 * The brand mark that wakes up: every so often the P's files slide into a
 * face that smiles, blinks and winks, then slide back into the P.
 *
 * A React Native take on the `face="wake"` mode of the web
 * `FileCityLogoAnimated` in the `logo-component` workspace. The file moves
 * and the timing of the performance are that component's; the build-up that
 * precedes it on the web is left out, and the performance repeats.
 *
 * Only the plain centred `mark="P"` has a face. Any other mark, and a device
 * set to reduce motion, shows the still logo.
 */
export interface FileCityLogoWakeProps extends FileCityLogoProps {
  /** Milliseconds before the first performance. Default 1200. */
  firstAfterMs?: number;
  /** Milliseconds the P rests between performances. Default 7000. */
  restMs?: number;
}

type Part = 'eyeL' | 'eyeR' | 'mouth';

// Each lit file of the P and the face square it slides to, as [col, row] on
// the 7×7 grid. The P has ten files and the face needs eleven (two 2×2 eyes
// and a three-file mouth), so the last one starts stacked on the P's foot.
const MOVES: { home: [number, number]; face: [number, number]; part: Part }[] = [
  { home: [2, 1], face: [1, 1], part: 'eyeL' },
  { home: [3, 1], face: [2, 1], part: 'eyeL' },
  { home: [2, 2], face: [1, 2], part: 'eyeL' },
  { home: [2, 3], face: [2, 2], part: 'eyeL' },
  { home: [4, 1], face: [5, 1], part: 'eyeR' },
  { home: [4, 2], face: [5, 2], part: 'eyeR' },
  { home: [3, 3], face: [4, 1], part: 'eyeR' },
  { home: [4, 3], face: [4, 2], part: 'eyeR' },
  { home: [2, 4], face: [2, 5], part: 'mouth' },
  { home: [2, 5], face: [3, 5], part: 'mouth' },
  { home: [2, 5], face: [4, 5], part: 'mouth' },
];
// The smile's upturned corners, which appear beside the mouth.
const SMILE_CORNERS: [number, number][] = [
  [1, 4],
  [5, 4],
];

function lighten(color: string, t: number): string {
  if (!/^#[0-9a-f]{6}$/i.test(color)) return color;
  const channel = (i: number) => {
    const v = parseInt(color.slice(1 + i * 2, 3 + i * 2), 16);
    return Math.round(v + (255 - v) * t)
      .toString(16)
      .padStart(2, '0');
  };
  return `#${channel(0)}${channel(1)}${channel(2)}`;
}

interface Pose {
  /** The face's files have taken over from the P's own. */
  onStage: boolean;
  /** Files are arranged as the face rather than parked on the P. */
  asFace: boolean;
  /** Each eye's four files are covered by one solid block. */
  blocks: boolean;
  smile: boolean;
  blink: boolean;
  wink: boolean;
}

const REST: Pose = {
  onStage: false,
  asFace: false,
  blocks: false,
  smile: false,
  blink: false,
  wink: false,
};

const AnimatedRect = Animated.createAnimatedComponent(Rect);

export function FileCityLogoWake({
  firstAfterMs = 1200,
  restMs = 7000,
  ...props
}: FileCityLogoWakeProps) {
  const { theme } = useTheme();
  const { width = 150, height = 150 } = props;
  const layout = useMemo(
    () => computeFileCityLayout({ theme, ...props, mark: 'P' }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [theme, props.primary, props.accent, props.color, props.background, props.margin, props.cells],
  );
  const { cells } = layout;

  // Where the face's squares fall on this logo's grid, or null if it has no room for one.
  const geo = useMemo(() => {
    const letters = cells.filter((cell) => cell.isLetter);
    if (letters.length !== 10 || cells.length < 2) return null;
    const side = Math.max(...cells.map((cell) => cell.c)) + 1;
    // The face is authored with the P at column 2, row 1; shift it to where the P sits.
    const dc = Math.min(...letters.map((cell) => cell.c)) - 2;
    const dr = Math.min(...letters.map((cell) => cell.r)) - 1;
    const fits = [...MOVES.map((move) => move.face), ...SMILE_CORNERS].every(
      ([c, r]) => c + dc >= 0 && c + dc < side && r + dr >= 0 && r + dr < side,
    );
    const letterAt = (c: number, r: number) =>
      letters.find((cell) => cell.c === c + dc && cell.r === r + dr);
    if (!fits || !MOVES.every((move) => letterAt(...move.home))) return null;

    const a = cells[0];
    const b = cells.find((cell) => cell.c !== a.c);
    if (!b) return null;
    const pitch = (b.x - a.x) / (b.c - a.c);
    const at = (c: number, r: number) => ({
      x: a.x + (c + dc - a.c) * pitch,
      y: a.y + (r + dr - a.r) * pitch,
    });
    const tiles = MOVES.map((move, index) => {
      const cell = letterAt(...move.home)!;
      return {
        key: `face-${index}`,
        part: move.part,
        home: at(...move.home),
        face: at(...move.face),
        fill: cell.fill,
        stroke: cell.stroke,
        strokeWidth: cell.strokeWidth,
      };
    });
    const primary = props.primary ?? theme.colors.primary;
    return {
      sq: a.sq,
      rx: a.rx,
      tiles,
      eyeColor: lighten(primary, 0.6),
      mouthColor: tiles[tiles.length - 1].fill,
      eyes: [
        { key: 'eyeL', ...at(1, 1), size: pitch + a.sq },
        { key: 'eyeR', ...at(4, 1), size: pitch + a.sq },
      ],
      corners: SMILE_CORNERS.map(([c, r]) => at(c, r)),
    };
  }, [cells, props.primary, theme.colors.primary]);

  const [reduceMotion, setReduceMotion] = useState(false);
  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled().then((value) => mounted && setReduceMotion(value));
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => {
      mounted = false;
      subscription?.remove?.();
    };
  }, []);

  const [pose, setPose] = useState<Pose>(REST);
  // 0 = files parked on the P, 1 = arranged as the face.
  const slide = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!geo || reduceMotion) {
      setPose(REST);
      return;
    }
    let timers: ReturnType<typeof setTimeout>[] = [];
    const slideTo = (toValue: number) =>
      Animated.timing(slide, {
        toValue,
        duration: 560,
        easing: Easing.out(Easing.back(1.25)),
        // react-native-svg position props can't run on the native driver.
        useNativeDriver: false,
      }).start();

    const perform = (after: number) => {
      let t = after;
      const at = (delay: number, run: () => void) => {
        t += delay;
        timers.push(setTimeout(run, t));
      };
      const patch = (change: Partial<Pose>) => setPose((current) => ({ ...current, ...change }));
      at(0, () => setPose({ ...REST, onStage: true }));
      at(60, () => {
        patch({ asFace: true });
        slideTo(1);
      });
      at(600, () => patch({ blocks: true, smile: true }));
      at(700, () => patch({ blink: true }));
      at(140, () => patch({ blink: false }));
      at(600, () => patch({ wink: true }));
      at(420, () => patch({ wink: false }));
      at(650, () => {
        patch({ blocks: false, smile: false, asFace: false });
        slideTo(0);
      });
      at(700, () => {
        setPose(REST);
        timers = [];
        perform(restMs);
      });
    };
    perform(firstAfterMs);
    return () => {
      timers.forEach(clearTimeout);
      slide.stopAnimation();
      slide.setValue(0);
    };
  }, [geo, reduceMotion, firstAfterMs, restMs, slide]);

  return (
    <FileCityPanel
      width={width}
      height={height}
      bgColor={layout.bgColor}
      baseColor={layout.baseColor}
      rounded={layout.rounded}
      opacity={layout.opacity}
      label={fileCityLabel(layout.mark)}
    >
      {cells.map((cell) =>
        // While the face is on stage its files are the P, so the real letter files step aside.
        cell.isLetter && pose.onStage ? null : (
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
        ),
      )}
      {layout.extras}
      {geo && pose.onStage ? (
        <G>
          {geo.tiles.map((tile) => {
            const isEye = tile.part !== 'mouth';
            return (
              <AnimatedRect
                key={tile.key}
                x={slide.interpolate({ inputRange: [0, 1], outputRange: [tile.home.x, tile.face.x] })}
                y={slide.interpolate({ inputRange: [0, 1], outputRange: [tile.home.y, tile.face.y] })}
                width={geo.sq}
                height={geo.sq}
                rx={geo.rx}
                fill={pose.asFace && isEye ? geo.eyeColor : tile.fill}
                stroke={tile.stroke}
                strokeWidth={tile.strokeWidth}
                opacity={isEye && pose.blocks ? 0 : 1}
              />
            );
          })}
          {pose.blocks
            ? geo.eyes.map((eye) => {
                const shut = pose.blink || (pose.wink && eye.key === 'eyeR');
                const eyeHeight = eye.size * (shut ? 0.16 : 1);
                return (
                  <Rect
                    key={eye.key}
                    x={eye.x}
                    // A shut eye closes down onto its lower edge.
                    y={eye.y + eye.size - eyeHeight}
                    width={eye.size}
                    height={eyeHeight}
                    rx={Math.min(Math.max(geo.rx, geo.sq * 0.14), eyeHeight / 2)}
                    fill={geo.eyeColor}
                  />
                );
              })
            : null}
          {pose.smile
            ? geo.corners.map((corner, index) => (
                <Rect
                  key={`corner-${index}`}
                  x={corner.x}
                  y={corner.y}
                  width={geo.sq}
                  height={geo.sq}
                  rx={geo.rx}
                  fill={geo.mouthColor}
                />
              ))
            : null}
        </G>
      ) : null}
    </FileCityPanel>
  );
}
