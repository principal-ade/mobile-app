/**
 * Layout for {@link FileCityBotAvatar} — a Bot's avatar drawn in the same
 * top-down "file city" grid as the brand mark, but on a denser 7×7 grid so
 * the lit files can spell a letter / initials *or* form a face (two eyes and
 * a mouth) that can change expression and look around.
 *
 * Pure and dependency-free (no React, no DOM) so the React Native port can
 * use this file verbatim and only swap the renderer.
 */

/** What the lit files draw. */
export type BotAvatarVariant = 'face' | 'letter';

/** Face presets — eye shape + mouth shape. */
export type BotExpression =
  | 'neutral'
  | 'happy'
  | 'wink'
  | 'thinking'
  | 'talking'
  | 'surprised'
  | 'sad'
  | 'sleeping';

/** Where the eyes point: both eyes slide one file in that direction. */
export type BotLook =
  | 'center'
  | 'left'
  | 'right'
  | 'up'
  | 'down'
  | 'up-left'
  | 'up-right';

/**
 * Eyebrows — a thin bar over each eye. `skeptical` raises just one;
 * `angry` tilts the inner ends down, `worried` tilts them up.
 */
export type BotBrows = 'none' | 'flat' | 'raised' | 'skeptical' | 'angry' | 'worried';

export type BotAvatarShape = 'squircle' | 'circle';

export interface BotAvatarLayoutOptions {
  /** `'face'` (default) draws eyes + mouth; `'letter'` spells `text`. */
  variant?: BotAvatarVariant;
  /** Letter variant: 1–2 characters (A–Z, 0–9). Extra characters are dropped. */
  text?: string;
  /** Face variant: the expression preset. Default `'neutral'`. */
  expression?: BotExpression;
  /** Face variant: eye direction. Defaults to the expression's own (`thinking` looks up-right). */
  look?: BotLook;
  /**
   * Face variant: eyebrows. Defaults to the expression's own — most have
   * none; `surprised` raises them, `sad` worries them, `thinking` cocks one.
   */
  brows?: BotBrows;
  /** Brow length as a fraction of the eye's width. Default 1 (as wide as the eye). */
  browLength?: number;
  /**
   * Brow thickness as a fraction of a square's side. Default 0.42 (a thin
   * bar); 1 is a full square tall.
   */
  browThickness?: number;
  /**
   * Nudges the brows up (positive) or down (negative), in squares, on top of
   * the style's own position. They're kept between the eye and the top of
   * the row of squares above it. Default 0.
   */
  browLift?: number;
  /**
   * Taper the brow so its thickness slopes along its length. 0 (default) is
   * an even bar; towards 1 it stays full thickness by the nose and thins to
   * a point at the outer end; negative values thin the inner end instead.
   */
  browTaper?: number;
  /**
   * Extra tilt in degrees, on top of the brow style's own. Positive drops
   * the inner ends (sterner), negative raises them (softer).
   */
  browSlope?: number;
  /**
   * Shade the brow along its length. 0 (default) is one flat colour; towards
   * 1 the inner end (by the nose) deepens to the Bot's colour while the
   * outer end lightens to the eye colour. Negative values reverse it.
   */
  browGradient?: number;
  /** Brow end rounding: 0 = square ends, 1 = fully rounded (a pill). Default 0.7. */
  browRound?: number;
  /**
   * Face variant: force both eyes shut for this frame. For renderers that
   * animate a blink by re-rendering (React Native) rather than with CSS.
   */
  blink?: boolean;
  /** The Bot's id — picks its colour when `primary` isn't passed. */
  seed?: string;
  /** The Bot's colour — letter / mouth files and the city tint. */
  primary?: string;
  /** Neutral base the city tints and the eyes derive from (theme text colour). */
  color?: string;
  /** Panel background. */
  background?: string;
  /**
   * Grid side in files. Default 7 — the smallest that fits a face or two
   * initials. Raise it (e.g. 9) to put a ring of city around the features.
   */
  cells?: number;
  /** Corner radius of each file, as a fraction of its side. Default 0.15. */
  squareRadius?: number;
  /** Panel shape. Default `'squircle'` (matches the app icon). */
  shape?: BotAvatarShape;
  /**
   * How present the backdrop city is, relative to FileCityLogo's (1 = the
   * same as the logo, 0 = no visible city). Default 0.3.
   */
  cityStrength?: number;
  /**
   * Draw a thin outline on every file, as FileCityLogo does. Off by default:
   * at avatar sizes the strokes are sub-pixel and only soften the squares.
   */
  tileOutline?: boolean;
  /**
   * Face variant: how much of the Bot's colour the eyes take on. 0 = the
   * plain neutral (stark white on dark themes), 1 = the Bot's colour.
   * Default 0.4.
   */
  eyeTint?: number;
}

export type BotAvatarCellRole = 'city' | 'letter';

export interface BotAvatarCell {
  key: string;
  c: number;
  r: number;
  x: number;
  y: number;
  sq: number;
  rx: number;
  fill: string;
  stroke: string;
  strokeWidth: number;
  role: BotAvatarCellRole;
}

/**
 * One eye: a single solid block laid over the files it covers, so it reads
 * and moves as one thing rather than as a cluster of squares.
 */
export interface BotAvatarEye {
  side: 'left' | 'right';
  x: number;
  y: number;
  width: number;
  height: number;
  rx: number;
  fill: string;
  /** Shut (one file tall) — a wink or sleeping; shut eyes don't blink. */
  closed: boolean;
}

/**
 * One of the mouth's five files. All five are always present so a renderer
 * can keep them mounted and slide them between expressions; the ones an
 * expression doesn't use are `visible: false`.
 */
export interface BotAvatarMouthFile {
  /** 0–4, left to right. Stable across expressions — use it as the key. */
  index: number;
  x: number;
  y: number;
  width: number;
  height: number;
  rx: number;
  fill: string;
  visible: boolean;
}

/**
 * One eyebrow. Both are always present (like the mouth's files) so a
 * renderer can keep them mounted and move them; `visible: false` when the
 * face has none. `cx` / `cy` is the bar's centre, `rotate` is in degrees
 * about that centre.
 */
export interface BotAvatarBrow {
  side: 'left' | 'right';
  cx: number;
  cy: number;
  width: number;
  /** Thickness at its thickest. */
  height: number;
  /** Thickness at the end nearest the other eye. */
  heightInner: number;
  /** Thickness at the outer end. */
  heightOuter: number;
  rx: number;
  rotate: number;
  /** Flat colour — also the midpoint of the gradient. */
  fill: string;
  /** Colour at the end nearest the other eye. Equals `fill` when there's no gradient. */
  fillInner: string;
  /** Colour at the outer end. Equals `fill` when there's no gradient. */
  fillOuter: string;
  visible: boolean;
}

export interface BotAvatarLayout {
  /** Files in render order. The files under the eyes and mouth are plain city files. */
  cells: BotAvatarCell[];
  /** Face variant: the two eyes, drawn over the grid. Empty for letters. */
  eyes: BotAvatarEye[];
  /** Face variant: the two eyebrows, drawn over the grid. Empty for letters. */
  brows: BotAvatarBrow[];
  /** Face variant: the mouth's five files, drawn over the grid. Empty for letters. */
  mouth: BotAvatarMouthFile[];
  /** viewBox side. */
  view: number;
  /** Panel corner radius in viewBox units (half the side for a circle). */
  radius: number;
  bgColor: string;
  baseColor: string;
  primaryColor: string;
  variant: BotAvatarVariant;
  expression: BotExpression;
  /** Accessible description of what's drawn. */
  label: string;
}

export const BOT_AVATAR_VIEW = 100;
const SQUIRCLE_RADIUS = BOT_AVATAR_VIEW * 0.2237;

/** Default per-Bot colours; {@link botAvatarColor} picks one from a seed. */
export const BOT_AVATAR_COLORS = [
  '#2ec5e8',
  '#E05D2B',
  '#2dd4a7',
  '#f5a623',
  '#a78bfa',
  '#f472b6',
];

function hashString(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i++) hash = (hash * 31 + input.charCodeAt(i)) | 0;
  return Math.abs(hash);
}

/** Stable colour for a Bot, picked from its id. */
export function botAvatarColor(seed: string): string {
  return BOT_AVATAR_COLORS[hashString(seed) % BOT_AVATAR_COLORS.length];
}

// 3×5 pixel font — same proportions as the brand mark's P.
//   `1` = lit file, `0` = city file. Every square of the grid is always
//   drawn — counters and the backdrop are city files, never gaps.
const FONT: Record<string, string[]> = {
  A: ['111', '101', '111', '101', '101'],
  B: ['110', '101', '110', '101', '110'],
  C: ['111', '100', '100', '100', '111'],
  D: ['110', '101', '101', '101', '110'],
  E: ['111', '100', '110', '100', '111'],
  F: ['111', '100', '110', '100', '100'],
  G: ['111', '100', '101', '101', '111'],
  H: ['101', '101', '111', '101', '101'],
  I: ['111', '010', '010', '010', '111'],
  J: ['001', '001', '001', '101', '111'],
  K: ['101', '101', '110', '101', '101'],
  L: ['100', '100', '100', '100', '111'],
  M: ['101', '111', '111', '101', '101'],
  N: ['111', '101', '101', '101', '101'],
  O: ['111', '101', '101', '101', '111'],
  P: ['111', '101', '111', '100', '100'],
  Q: ['111', '101', '101', '111', '001'],
  R: ['111', '101', '110', '101', '101'],
  S: ['111', '100', '111', '001', '111'],
  T: ['111', '010', '010', '010', '010'],
  U: ['101', '101', '101', '101', '111'],
  V: ['101', '101', '101', '101', '010'],
  W: ['101', '101', '111', '111', '101'],
  X: ['101', '101', '010', '101', '101'],
  Y: ['101', '101', '010', '010', '010'],
  Z: ['111', '001', '010', '100', '111'],
  '0': ['111', '101', '101', '101', '111'],
  '1': ['010', '110', '010', '010', '111'],
  '2': ['111', '001', '111', '100', '111'],
  '3': ['111', '001', '111', '001', '111'],
  '4': ['101', '101', '111', '001', '001'],
  '5': ['111', '100', '111', '001', '111'],
  '6': ['111', '100', '111', '101', '111'],
  '7': ['111', '001', '001', '001', '001'],
  '8': ['111', '101', '111', '101', '111'],
  '9': ['111', '101', '111', '001', '111'],
  '?': ['111', '001', '010', '000', '010'],
};

type Feature = 'city' | 'letter' | 'eyeL' | 'eyeR';

// Faces are authored on a 7×7 grid: eyes are 2 files wide at columns 1–2 and
// 4–5 (mirrored about the centre column), the mouth lives in rows 4–5.
const FACE_SIDE = 7;
type EyeShape = 'open' | 'closed' | 'wide';

const EYE_ROWS: Record<EyeShape, number[]> = {
  open: [1, 2],
  closed: [2],
  wide: [1, 2, 3],
};

/** A mouth file in one column: the row it sits in and how many rows tall. */
type MouthSpec = [row: number, span: number] | null;

// The mouth is five files, one per column 1–5. An expression says where each
// one sits (or that it's hidden), so changing expression slides the same
// five files into a new shape instead of swapping one drawing for another.
const MOUTH_COL0 = 1;
const _ = null;
const FACES: Record<
  BotExpression,
  { left: EyeShape; right: EyeShape; mouth: MouthSpec[]; look?: BotLook; brows?: BotBrows }
> = {
  neutral: { left: 'open', right: 'open', mouth: [_, [5, 1], [5, 1], [5, 1], _] },
  happy: { left: 'open', right: 'open', mouth: [[4, 1], [5, 1], [5, 1], [5, 1], [4, 1]] },
  wink: { left: 'open', right: 'closed', mouth: [[4, 1], [5, 1], [5, 1], [5, 1], [4, 1]] },
  thinking: {
    left: 'open',
    right: 'open',
    mouth: [[5, 1], _, [5, 1], _, [5, 1]],
    look: 'up-right',
    brows: 'skeptical',
  },
  talking: { left: 'open', right: 'open', mouth: [_, [4, 2], [4, 2], [4, 2], _] },
  surprised: { left: 'wide', right: 'wide', mouth: [_, _, [5, 1], _, _], brows: 'raised' },
  sad: {
    left: 'open',
    right: 'open',
    mouth: [[5, 1], [4, 1], [4, 1], [4, 1], [5, 1]],
    brows: 'worried',
  },
  sleeping: { left: 'closed', right: 'closed', mouth: [_, _, [5, 1], _, _] },
};

const LOOKS: Record<BotLook, [number, number]> = {
  center: [0, 0],
  left: [-1, 0],
  right: [1, 0],
  up: [0, -1],
  down: [0, 1],
  'up-left': [-1, -1],
  'up-right': [1, -1],
};

function faceBitmap(
  expression: BotExpression,
  look: BotLook | undefined,
  blink: boolean,
  hasBrows: boolean,
): Feature[][] {
  const face = FACES[expression];
  const grid: Feature[][] = Array.from({ length: FACE_SIDE }, () =>
    new Array<Feature>(FACE_SIDE).fill('city'),
  );
  const [dx, rawDy] = LOOKS[look ?? face.look ?? 'center'];
  const eye = (shape: EyeShape, col0: number, feature: Feature) => {
    const rows = EYE_ROWS[shape];
    // Keep the eyes clear of the mouth rows when looking down.
    // Brows need the row above the eye: with brows on, the eyes don't climb
    // into the top row, so nothing ever leaves the grid of squares.
    const dy = Math.max(Math.min(rawDy, 3 - rows[rows.length - 1]), hasBrows ? 0 : -1);
    for (const r of rows) {
      for (const c of [col0, col0 + 1]) grid[r + dy][c + dx] = feature;
    }
  };
  eye(blink ? 'closed' : face.left, 1, 'eyeL');
  eye(blink ? 'closed' : face.right, 4, 'eyeR');
  return grid;
}

function letterBitmap(text: string): { grid: Feature[][]; chars: string } {
  const chars =
    Array.from(text.toUpperCase())
      .filter((ch) => FONT[ch])
      .slice(0, 2)
      .join('') || '?';
  const grid: Feature[][] = Array.from({ length: 5 }, () => [] as Feature[]);
  Array.from(chars).forEach((ch, i) => {
    for (let r = 0; r < 5; r++) {
      if (i > 0) grid[r].push('city');
      for (const bit of FONT[ch][r]) {
        grid[r].push(bit === '1' ? 'letter' : 'city');
      }
    }
  });
  return { grid, chars };
}

function toRgb(color: string): [number, number, number] | null {
  if (!/^#([0-9a-f]{3}){1,2}$/i.test(color)) return null;
  let hex = color.slice(1);
  if (hex.length === 3) hex = hex.split('').map((c) => c + c).join('');
  return [
    parseInt(hex.slice(0, 2), 16),
    parseInt(hex.slice(2, 4), 16),
    parseInt(hex.slice(4, 6), 16),
  ];
}

function withAlpha(color: string, alpha: number): string {
  const rgb = toRgb(color);
  if (!rgb) return color;
  const a = Math.round(Math.max(0, Math.min(1, alpha)) * 255)
    .toString(16)
    .padStart(2, '0');
  return `#${rgb.map((v) => v.toString(16).padStart(2, '0')).join('')}${a}`;
}

/** Blend two hex colours. `t` = 0 returns `a`, `t` = 1 returns `b`. */
function mix(a: string, b: string, t: number): string {
  const ca = toRgb(a);
  const cb = toRgb(b);
  if (!ca || !cb) return a;
  const k = Math.max(0, Math.min(1, t));
  return `#${[0, 1, 2]
    .map((i) => Math.round(ca[i] + (cb[i] - ca[i]) * k).toString(16).padStart(2, '0'))
    .join('')}`;
}

export function computeBotAvatarLayout({
  variant = 'face',
  text = '',
  expression = 'neutral',
  look,
  brows,
  browLength = 1,
  browRound = 0.7,
  browThickness = 0.42,
  browLift = 0,
  browGradient = 0,
  browTaper = 0,
  browSlope = 0,
  blink = false,
  seed = '',
  primary,
  color = '#f8fafc',
  background = '#0a0f14',
  cells,
  squareRadius = 0.15,
  shape = 'squircle',
  cityStrength = 0.3,
  tileOutline = false,
  eyeTint = 0.4,
}: BotAvatarLayoutOptions): BotAvatarLayout {
  const primaryColor = primary ?? botAvatarColor(seed);
  const baseColor = color;
  const bgColor = background;

  const browStyle: BotBrows =
    variant === 'face' ? (brows ?? FACES[expression].brows ?? 'none') : 'none';

  let bitmap: Feature[][];
  let label: string;
  if (variant === 'letter') {
    const letters = letterBitmap(text);
    bitmap = letters.grid;
    label = `Bot avatar: file city spelling ${letters.chars}`;
  } else {
    bitmap = faceBitmap(expression, look, blink, browStyle !== 'none');
    label = `Bot avatar: file city face, ${expression}`;
  }
  const bw = bitmap[0].length;
  const bh = bitmap.length;
  const side = Math.max(cells ?? FACE_SIDE, bw, bh);
  const offX = Math.floor((side - bw) / 2);
  const offY = Math.floor((side - bh) / 2);
  const featureAt = (c: number, r: number): Feature =>
    bitmap[r - offY]?.[c - offX] ?? 'city';

  // Every backdrop file is the same faint neutral, so the grid reads as one
  // even field and only the letter / face carries colour. `cityStrength`
  // scales how present it is (1 ≈ FileCityLogo's city).
  const cityFill = withAlpha(baseColor, 0.2 * cityStrength);
  // Lit files run a dark→light diagonal gradient, like the brand mark.
  const shade = (c: number, r: number) =>
    mix(
      mix(primaryColor, '#000000', 0.12),
      mix(primaryColor, '#ffffff', 0.4),
      side > 1 ? (c + r) / (2 * (side - 1)) : 0,
    );
  // Eyes sit between the neutral base (near-white on dark, near-black on
  // light) and the Bot's colour: tinted enough not to glare, still the
  // brightest thing on the panel.
  const eyeFill = mix(baseColor, primaryColor, eyeTint);

  // A circle clips the grid's corners, so pull the grid in a little.
  const pad = shape === 'circle' ? 15 : 12;
  const cell = (BOT_AVATAR_VIEW - pad * 2) / side;
  const sq = cell * 0.78;
  const inset = (cell - sq) / 2;
  const rx = squareRadius > 0 ? sq * squareRadius : 0;

  const out: BotAvatarCell[] = [];
  const emptyBox = () => ({ c0: Infinity, c1: -Infinity, r0: Infinity, r1: -Infinity });
  const eyeBoxes = { eyeL: emptyBox(), eyeR: emptyBox() };
  for (let r = 0; r < side; r++) {
    for (let c = 0; c < side; c++) {
      const feature = featureAt(c, r);

      const base = {
        key: `${c}-${r}`,
        c,
        r,
        x: pad + c * cell + inset,
        y: pad + r * cell + inset,
        sq,
        rx,
      };
      if (feature === 'eyeL' || feature === 'eyeR') {
        const box = eyeBoxes[feature];
        box.c0 = Math.min(box.c0, c);
        box.c1 = Math.max(box.c1, c);
        box.r0 = Math.min(box.r0, r);
        box.r1 = Math.max(box.r1, r);
      }
      if (feature === 'letter') {
        out.push({
          ...base,
          fill: shade(c, r),
          stroke: withAlpha(primaryColor, 0.55),
          strokeWidth: tileOutline ? 0.6 : 0,
          role: 'letter',
        });
      } else {
        out.push({
          ...base,
          fill: cityFill,
          stroke: withAlpha(baseColor, 0.08 * cityStrength),
          strokeWidth: tileOutline ? 0.4 : 0,
          role: 'city',
        });
      }
    }
  }

  // Each eye is one block spanning the outer edges of the files it covers.
  const eyes: BotAvatarEye[] = (['eyeL', 'eyeR'] as const)
    .filter((key) => eyeBoxes[key].c1 >= eyeBoxes[key].c0)
    .map((key) => {
      const { c0, c1, r0, r1 } = eyeBoxes[key];
      return {
        side: key === 'eyeL' ? 'left' : 'right',
        x: pad + c0 * cell + inset,
        y: pad + r0 * cell + inset,
        width: (c1 - c0) * cell + sq,
        height: (r1 - r0) * cell + sq,
        rx: rx * 1.6,
        fill: eyeFill,
        closed: r1 === r0,
      };
    });

  // Brows ride just above their eye, so they follow it when it looks around.
  // Lifts and tilts are sized to stay inside the row of squares above the eye.
  // [lift in cells, tilt in degrees] for the left and right brow; a positive
  // tilt drops the right-hand end.
  const BROWS: Record<BotBrows, { left: [number, number]; right: [number, number] }> = {
    none: { left: [0, 0], right: [0, 0] },
    flat: { left: [0, 0], right: [0, 0] },
    raised: { left: [0.4, 0], right: [0.4, 0] },
    skeptical: { left: [0.3, -6], right: [0, 0] },
    angry: { left: [-0.05, 18], right: [-0.05, -18] },
    worried: { left: [0.1, -16], right: [0.1, 16] },
  };
  // A step deeper into the Bot's colour than the eyes, so the brows read as
  // their own feature instead of as part of the eye.
  const browFill = mix(eyeFill, primaryColor, 0.6);
  const browShift = Math.min(1, Math.abs(browGradient));
  const browDeep = mix(browFill, mix(primaryColor, '#000000', 0.1), browShift);
  const browPale = mix(browFill, mix(eyeFill, '#ffffff', 0.25), browShift);
  const browHeight = sq * Math.max(0.15, Math.min(1, browThickness));
  const taper = Math.max(-1, Math.min(1, browTaper));
  const browOut: BotAvatarBrow[] = eyes.map((eye) => {
    const [lift, tilt] = BROWS[browStyle][eye.side];
    // `browSlope` leans both brows the same way relative to the nose, so it
    // mirrors: positive drops the inner ends.
    const rotate = tilt + (eye.side === 'left' ? browSlope : -browSlope);
    const width = eye.width * browLength;
    // Half the height the bar takes up once tilted, so the clamp below keeps
    // its raised end inside the row of squares above the eye too.
    const rad = (Math.abs(rotate) * Math.PI) / 180;
    const half = (width / 2) * Math.sin(rad) + (browHeight / 2) * Math.cos(rad);
    return {
      side: eye.side,
      cx: eye.x + eye.width / 2,
      cy: Math.max(
        eye.y - cell + half,
        Math.min(
          eye.y - cell * 0.06 - browHeight / 2,
          eye.y - cell * 0.16 - browHeight / 2 - (lift + browLift) * cell,
        ),
      ),
      width,
      height: browHeight,
      heightInner: browHeight * (1 - 0.8 * Math.max(0, -taper)),
      heightOuter: browHeight * (1 - 0.8 * Math.max(0, taper)),
      rx: (browHeight / 2) * Math.max(0, Math.min(1, browRound)),
      rotate,
      fill: browFill,
      fillInner: browGradient >= 0 ? browDeep : browPale,
      fillOuter: browGradient >= 0 ? browPale : browDeep,
      visible: browStyle !== 'none',
    };
  });

  const mouth: BotAvatarMouthFile[] =
    variant === 'face'
      ? FACES[expression].mouth.map((spec, index) => {
          const c = offX + MOUTH_COL0 + index;
          // Hidden files wait on the mouth's bottom row.
          const [row, span] = spec ?? [5, 1];
          return {
            index,
            x: pad + c * cell + inset,
            y: pad + (offY + row) * cell + inset,
            width: sq,
            height: (span - 1) * cell + sq,
            rx,
            // Shaded by column only, so a file keeps its colour as it moves.
            fill: shade(c, offY + 5),
            visible: spec !== null,
          };
        })
      : [];

  return {
    cells: out,
    eyes,
    brows: browOut,
    mouth,
    view: BOT_AVATAR_VIEW,
    radius: shape === 'circle' ? BOT_AVATAR_VIEW / 2 : SQUIRCLE_RADIUS,
    bgColor,
    baseColor,
    primaryColor,
    variant,
    expression,
    label,
  };
}
