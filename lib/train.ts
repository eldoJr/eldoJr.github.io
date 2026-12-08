/**
 * "Train title" motion model.
 *
 * Each headline row rides a track: it drops in from above the left edge, turns a quarter
 * circle onto a horizontal rail, rests, then turns down off the right edge and leaves.
 * Glyphs are positioned by arc length along that track, so they rotate through the bends.
 */

export type FontKey = "mono" | "sans" | "serif" | "italic";

type RowSpec = { text: string; font: FontKey; align: number; scale?: number };
type SceneSpec = RowSpec[];

const row = (text: string, font: FontKey, align: number, scale = 1): RowSpec => ({ text, font, align, scale });

/** Desktop phrases. Rows are aligned 0 (left) to 1 (right) and scaled relative to each other. */
export const SCENES: SceneSpec[] = [
  [row("Let’s", "mono", 0), row("build it", "mono", 0.34), row("well.", "mono", 1)],
  [row("Make it work.", "sans", 0), row("Make it right.", "sans", 1)],
  [row("Less,", "mono", 0), row("but", "italic", 1, 1.1), row("better.", "italic", 0, 1.15)],
  [row("Serious", "sans", 0), row("about", "sans", 0.34, 0.8), row("craft.", "italic", 1, 1.2)],
  [row("Write a line.", "mono", 0), row("Then", "mono", 1, 0.85), row("ship it.", "mono", 0.08)],
  [row("Good ideas", "serif", 1), row("need care.", "italic", 0, 1.04)],
];

/** Narrow screens get tighter rows so each line can be larger. */
export const MOBILE_SCENES: SceneSpec[] = [
  SCENES[0],
  [row("Make it", "sans", 0, 0.9), row("work.", "sans", 1, 1.3)],
  [row("Less,", "mono", 0, 0.8), row("but", "italic", 1, 1.08), row("better.", "italic", 0.12, 1.4)],
  [row("Serious", "sans", 0, 0.9), row("about", "sans", 1, 0.64), row("craft.", "italic", 0.1, 1.6)],
  [row("Write a line.", "mono", 0.05, 0.76), row("Then", "mono", 1, 1.5), row("ship it.", "mono", 0.05, 0.98)],
  [row("Good ideas", "serif", 1, 0.88), row("need", "italic", 0.08, 1.5), row("care.", "italic", 0.9, 1.12)],
];

export const CYCLE = 5.4; // seconds per phrase
const ARRIVE = 1.05; // seconds to slide in
const HOLD_UNTIL = 3.85; // local time when departure starts
const LEAVE = 1.05; // seconds to slide out
export const TRAIL = { offsets: [0.015, 0.01, 0.005, 0], alphas: [0.1, 0.14, 0.2, 0.56] };

export const smoother = (x: number) => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * t * (t * (t * 6 - 15) + 10);
};

type Metrics = { width: number; left: number; right: number; ascent: number; descent: number };
export type Measure = (char: string, font: FontKey) => Metrics; // normalised to a 1px font size

export type Ink = { left: number; right: number; ascent: number; descent: number };
export type Glyph = { char: string; advance: number; s: number; ink: Ink };
export type Track = { x1: number; x2: number; y: number; radius: number };
export type Row = {
  font: FontKey;
  align: number;
  size: number;
  inkHeight: number;
  baseline: number;
  track: Track;
  glyphs: Glyph[];
  delay: number;
  departDelay: number;
  incoming: number;
  outgoing: number;
};

/** Fit one phrase into a W×H box and build its tracks. */
export function layoutScene(spec: SceneSpec, W: number, H: number, measure: Measure): Row[] {
  const pad = Math.max(9, W * 0.014);
  const rows = spec.map((r) => {
    const chars = Array.from(r.text);
    const m = chars.map((c) => measure(c, r.font));
    const total = m.reduce((a, g) => a + g.width, 0);
    let x = 0;
    let inkLeft = Infinity;
    let inkRight = -Infinity;
    m.forEach((g, i) => {
      if (chars[i] !== " ") {
        inkLeft = Math.min(inkLeft, x - g.left);
        inkRight = Math.max(inkRight, x + g.right);
      }
      x += g.width;
    });
    const ascent = Math.max(...m.map((g) => g.ascent));
    const descent = Math.max(...m.map((g) => g.descent));
    const halfInk = Math.max(...m.map((g) => Math.max(Math.abs(-g.width / 2 - g.left), Math.abs(-g.width / 2 + g.right))));
    // Room a glyph needs to swing around the right-hand bend without leaving the box.
    const turnClearance = Math.hypot(0.48 + (ascent + descent) / 2, halfInk);
    const finalCenter = total - m[m.length - 1].width / 2;
    return { ...r, scale: r.scale ?? 1, chars, m, total, inkLeft, inkRight, ascent, descent, turnClearance, finalCenter };
  });

  const ys = rows.length === 2 ? [0.3, 0.7] : [0.2, 0.5, 0.8];
  const gap = Math.max(8, H * 0.025);
  const heights = rows.map((r) => (r.ascent + r.descent) * r.scale);
  const base = Math.min(
    235,
    W * 0.27,
    H * (rows.length === 2 ? 0.36 : 0.3),
    ...rows.map((r) => (W - pad * 2) / ((r.inkRight - r.inkLeft) * r.scale)),
    ...rows.map((r) => (W + 16 - pad * 2) / ((r.finalCenter - r.inkLeft + r.turnClearance) * r.scale)),
    ...heights.map((h, i) => (2 * (Math.min(ys[i], 1 - ys[i]) * H - gap)) / h),
    ...heights.slice(1).map((h, i) => ((ys[i + 1] - ys[i]) * H - gap) / ((heights[i] + h) / 2)),
  );

  return rows.map((r, i) => {
    const size = base * r.scale;
    const radius = size * 0.48;
    const x1 = pad;
    const x2 = W + 16 - pad - r.turnClearance * size;
    const minStart = pad - r.inkLeft * size;
    const maxStart = Math.min(W - pad - r.inkRight * size, x2 - r.finalCenter * size);
    const start = minStart + Math.max(0, maxStart - minStart) * r.align;
    const y = H * ys[i];
    const quarter = (radius * Math.PI) / 2;
    let run = 0;
    const glyphs = r.chars.map((char, j) => {
      const advance = r.m[j].width * size;
      const { left, right, ascent, descent } = r.m[j];
      const g = { char, advance, s: start - x1 + run + advance / 2, ink: { left, right, ascent, descent } };
      run += advance;
      return g;
    });
    return {
      font: r.font,
      align: r.align,
      size,
      inkHeight: (r.ascent + r.descent) * size,
      baseline: ((r.ascent - r.descent) * size) / 2,
      track: { x1, x2, y, radius },
      glyphs,
      delay: i * 0.2,
      departDelay: (rows.length - 1 - i) * 0.18,
      incoming: start - x1 + r.total * size + quarter + y + size * 2,
      outgoing: x2 - x1 + quarter + H - y + size * 2 - (start - x1),
    };
  });
}

/** Point and tangent angle at arc length s along a track. */
export function trackPoint(s: number, { x1, x2, y, radius: r }: Track) {
  const q = (r * Math.PI) / 2;
  const len = x2 - x1;
  if (s < -q) return { x: x1 - r, y: y - r + s + q, angle: Math.PI / 2 };
  if (s < 0) {
    const a = Math.PI - (s + q) / r;
    return { x: x1 + Math.cos(a) * r, y: y - r + Math.sin(a) * r, angle: a - Math.PI / 2 };
  }
  if (s <= len) return { x: x1 + s, y, angle: 0 };
  if (s < len + q) {
    const a = -Math.PI / 2 + (s - len) / r;
    return { x: x2 + Math.cos(a) * r, y: y + r + Math.sin(a) * r, angle: a + Math.PI / 2 };
  }
  return { x: x2 + r, y: y + r + s - len - q, angle: Math.PI / 2 };
}

/** How far along its track a row has travelled at local time t (0 = at rest). */
export function rowOffset(t: number, row: Row) {
  const local = t - row.delay;
  if (local < ARRIVE) return -row.incoming * (1 - smoother(local / ARRIVE));
  if (t <= HOLD_UNTIL + row.departDelay) return 0;
  return row.outgoing * smoother((t - HOLD_UNTIL - row.departDelay) / LEAVE);
}

export const REST_TIME = 2; // a local time when every row is parked
