/**
 * Linked train: the hero headline and the poster below it share one track.
 *
 * Timeline of one phrase, in seconds local to its 5.4 s cycle:
 *   -1 + follow   rows start sliding in, each from just under the row above, at constant speed,
 *                 braking over a short ramp (follow = delay needed to stay clear of the last phrase)
 *   ..3.85        rest in the hero
 *   3.85 + queue  rows leave bottom-first, queued so they never touch on the shared bridge,
 *                 at one speed chosen so every row clears the hero within 1.49 s and the whole
 *                 phrase parks in the poster within 2.55 s
 *   CYCLE + 1.7 + m   parked rows leave downward; m holds them until just before the next phrase
 *                     reaches the poster (0.12 s margin)
 * The poster planes re-form over 0.65 s, starting 0.65 s before the old phrase is fully gone.
 */
import { CYCLE, smoother as Z, trackPoint, type Glyph, type Row, type Track } from "./train";

export type Pos = { x: number; y: number };
export type Point = { x: number; y: number; angle: number };
type Bounds = { left: number; right: number; top: number; bottom: number };

const HOLD = 3.85; // hero rest ends
const MORPH_AT = 3.2; // poster-local time the planes start to re-form
const MORPH_FOR = 0.65;
const LOWER_DEPART = 1.7; // base: parked rows leave this long into the next cycle
const STEP = 0.0125;

export type FitRow = Row & { track: Track; glyphs: Glyph[] };

// ---------------------------------------------------------------------------
// Geometry helpers
// ---------------------------------------------------------------------------

/** Ink box of a glyph placed at a track point (rotated), in the same space as the point. */
function inkBounds(row: FitRow, g: Glyph, p: Point): Bounds {
  const c = Math.cos(p.angle), s = Math.sin(p.angle), k = row.size;
  const xs = [-g.advance / 2 - g.ink.left * k, -g.advance / 2 + g.ink.right * k];
  const ys = [row.baseline - g.ink.ascent * k, row.baseline + g.ink.descent * k];
  const px = xs.flatMap((x) => ys.map((y) => p.x + c * x - s * y));
  const py = xs.flatMap((x) => ys.map((y) => p.y + s * x + c * y));
  return { left: Math.min(...px), right: Math.max(...px), top: Math.min(...py), bottom: Math.max(...py) };
}

const overlaps = (a: Bounds, b: Bounds, m = 18) =>
  a.left < b.right + m && a.right > b.left - m && a.top < b.bottom + m && a.bottom > b.top - m;

/** Position on a row's own track (box-local) with the fade at the box edges (16 px bleed). */
function onTrack(row: FitRow, g: Glyph, offset: number, W: number, H: number) {
  const p = trackPoint(g.s + offset, row.track);
  const b = inkBounds(row, g, p);
  const d = Math.min(b.left + 16, W + 16 - b.right, b.top + 16, H + 16 - b.bottom);
  return { ...p, opacity: Z(d / 8), bounds: b };
}

const placeOn = (s: number, row: FitRow, at: Pos): Point => {
  const p = trackPoint(s, row.track);
  return { x: at.x + p.x, y: at.y + p.y, angle: p.angle };
};

/** Smooth S-bend from point a (heading a.angle) to point b: arc, straight, arc back. */
function bridge(a: Point, b: Point, radius: number) {
  const c = Math.cos(a.angle), s = Math.sin(a.angle);
  const dx = b.x - a.x, dy = b.y - a.y;
  const fwd = dx * c + dy * s;
  const lat = -dx * s + dy * c;
  const side = Math.sign(lat) || 1;
  const u = Math.abs(lat);
  if (u < 0.001) {
    return { length: Math.hypot(dx, dy), point: (t: number): Point => ({ x: a.x + c * t, y: a.y + s * t, angle: a.angle }) };
  }
  const r = Math.min(radius, u * 0.249);
  let lo = 0, hi = Math.PI;
  for (let i = 0; i < 60; i++) {
    const m = (lo + hi) / 2;
    if (fwd * Math.sin(m) - u * Math.cos(m) - 2 * r * (1 - Math.cos(m)) < 0) lo = m;
    else hi = m;
  }
  const m = (lo + hi) / 2, sm = Math.sin(m), cm = Math.cos(m);
  const straight = Math.max(0, (u - 2 * r * (1 - cm)) / sm);
  const arc = r * m;
  const point = (t: number): Point => {
    let f: number, l: number, ang: number;
    if (t < arc) {
      ang = t / r;
      f = r * Math.sin(ang);
      l = r * (1 - Math.cos(ang));
    } else if (t < arc + straight) {
      const e = t - arc;
      ang = m;
      f = r * sm + e * cm;
      l = r * (1 - cm) + e * sm;
    } else {
      ang = m - Math.min(m, (t - arc - straight) / r);
      f = r * sm + straight * cm + r * (sm - Math.sin(ang));
      l = r * (1 - cm) + straight * sm + r * (Math.cos(ang) - cm);
    }
    return { x: a.x + c * f - s * l * side, y: a.y + s * f + c * l * side, angle: a.angle + ang * side };
  };
  return { length: 2 * arc + straight, point };
}

// ---------------------------------------------------------------------------
// Fitting a phrase into both boxes
// ---------------------------------------------------------------------------

export type Layout = { upper: Pos & { w: number; h: number }; lower: Pos & { w: number; h: number }; ruleL: number; ruleR: number };

/** Same size in both boxes; tracks pulled in so drops and bends stay within the rule's span. */
export function fitPhrase(rows: Row[], L: Layout) {
  const lo = Math.max(L.ruleL, L.upper.x - 16);
  const hi = Math.min(L.ruleR, L.upper.x + L.upper.w + 16);
  const corner = rows.map((r) =>
    Math.max(...r.glyphs.filter((g) => g.char !== " ").map((g) => {
      const xs = [-g.advance / 2 - g.ink.left * r.size, -g.advance / 2 + g.ink.right * r.size];
      const ys = [r.baseline - g.ink.ascent * r.size, r.baseline + g.ink.descent * r.size];
      return Math.max(...xs.flatMap((x) => ys.map((y) => Math.hypot(x, y))));
    })),
  );
  const bendDrop = rows.map((r) =>
    Math.max(...r.glyphs.filter((g) => g.char !== " ").map((g) =>
      Math.hypot(r.track.radius + r.baseline + g.ink.descent * r.size, Math.max(0, -g.advance / 2 + g.ink.right * r.size)) - r.track.radius)),
  );
  const span = (r: Row) => r.glyphs[r.glyphs.length - 1].s - r.glyphs[0].s;
  const p = Math.min(
    1,
    ...rows.slice(1).map((r, i) => (r.track.y - rows[i].track.y - 8) / (bendDrop[i] + r.inkHeight / 2)),
    ...rows.map((r, i) => (Math.min(L.ruleR - L.ruleL, hi - lo) - 4) / (span(r) + 2 * (r.track.radius + corner[i]))),
  );
  const make = (r: Row, i: number, boxX: number, a: number, b: number, H: number): FitRow => {
    const size = r.size * p, radius = r.track.radius * p, c = corner[i] * p;
    const x1 = a - boxX + 2 + radius + c;
    const x2 = b - boxX - 2 - radius - c;
    const s0 = r.glyphs[0].s, w = span(r) * p;
    const h = Math.max(0, x2 - x1 - w) * r.align;
    const quarter = (radius * Math.PI) / 2;
    return {
      ...r,
      size,
      baseline: r.baseline * p,
      inkHeight: r.inkHeight * p,
      track: { x1, x2, y: r.track.y, radius },
      glyphs: r.glyphs.map((g) => ({ ...g, advance: g.advance * p, s: h + (g.s - s0) * p })),
      incoming: h + w + quarter + r.track.y + size * 2,
      outgoing: x2 - x1 + quarter + H - r.track.y + size * 2 - h,
    };
  };
  return {
    upper: rows.map((r, i) => make(r, i, L.upper.x, lo, hi, L.upper.h)),
    lower: rows.map((r, i) => make(r, i, L.lower.x, L.ruleL, L.ruleR, L.lower.h)),
  };
}

// ---------------------------------------------------------------------------
// Routes and timing
// ---------------------------------------------------------------------------

export type Route = {
  upperRow: FitRow;
  lowerRow: FitRow;
  point: (s: number) => Point;
  offset: number; // travel from hero rest to poster rest
  clear: number; // travel for the tail to leave the hero box
  entrance: { ramp: number; incoming: number; top: number; opacityTop: number; delay: number; followDelay: number; speed: number };
  transfer: { delay: number; ramp: number; speed: number };
  departure: { delay: number; speed: number };
  lowerDeparture: number;
};

function buildRoute(U: FitRow, Lr: FitRow, L: Layout): Omit<Route, "entrance" | "transfer" | "departure" | "lowerDeparture"> {
  const H = L.upper.h;
  const quarter = (U.track.radius * Math.PI) / 2;
  const exit = U.track.x2 - U.track.x1 + quarter + Math.max(0, H + 16 - U.track.y - U.track.radius);
  const entry = -quarter - Math.max(0, Lr.track.y - Lr.track.radius + 16);
  const shift = Lr.glyphs[0].s - U.glyphs[0].s;
  const b = bridge(placeOn(exit, U, L.upper), placeOn(entry, Lr, L.lower), U.track.radius);
  const offset = exit + b.length - entry + shift;
  const point = (s: number) =>
    s <= exit ? placeOn(s, U, L.upper) : s >= exit + b.length ? placeOn(s - offset + shift, Lr, L.lower) : b.point(s - exit);
  return { upperRow: U, lowerRow: Lr, point, offset, clear: Math.max(0, exit - Math.min(...U.glyphs.map((g) => g.s)) + 1) };
}

/** Travel along the route at scene-local time t. `first` = the very first phrase of the visit. */
export function travel(t: number, r: Route, first = false) {
  if (t < HOLD) {
    const { incoming, ramp, speed, delay, followDelay } = r.entrance;
    const left = incoming - Math.max(0, (t + (first ? 0 : 1)) * speed - (first ? delay : followDelay));
    return left > ramp / 2 ? -left : left > -ramp / 2 ? -((left + ramp / 2) ** 2) / (2 * ramp) : 0;
  }
  const tr = r.transfer;
  const go = HOLD + tr.delay / tr.speed;
  const parked = go + (r.offset + tr.ramp) / tr.speed;
  if (t <= go) return 0;
  if (t >= parked) {
    const a = Math.max(0, t - CYCLE - r.lowerDeparture - r.departure.delay);
    const e = 0.18;
    return r.offset + r.departure.speed * (a < e ? (a * a) / (2 * e) : a - e / 2);
  }
  const u = (t - go) * tr.speed, k = tr.ramp;
  return u < k ? (u * u) / (2 * k) : u < r.offset ? u - k / 2 : r.offset - (r.offset + k - u) ** 2 / (2 * k);
}

/** World position and opacity of glyph g at scene-local time t, given its travel. */
export function glyphAt(t: number, r: Route, g: Glyph, L: Layout, along: number) {
  const row = r.upperRow;
  if (t < HOLD) {
    const p = onTrack(row, g, along, L.upper.w, L.upper.h);
    return { x: L.upper.x + p.x, y: L.upper.y + p.y, angle: p.angle, opacity: p.opacity * Z((p.bounds.top - r.entrance.opacityTop) / 8) };
  }
  const p = r.point(g.s + along);
  const opacity = t <= HOLD + row.departDelay ? onTrack(row, g, along, L.upper.w, L.upper.h).opacity : 1;
  return { ...p, opacity };
}

/** Each row enters from just beneath the row above it (the first from just above the box). */
function planEntrance(rows: FitRow[], routes: Route[]) {
  const ramp = Math.max(...rows.map((r) => r.size)) * 0.7;
  let ceiling = -16;
  rows.forEach((row, i) => {
    const quarter = (row.track.radius * Math.PI) / 2;
    let lo = -row.incoming * 2, hi = 0;
    for (let k = 0; k < 40; k++) {
      const m = (lo + hi) / 2;
      if (row.glyphs.some((g) => g.char !== " " && inkBounds(row, g, trackPoint(g.s + m, row.track)).top >= ceiling)) hi = m;
      else lo = m;
    }
    const incoming = -lo + 8;
    const restTop = Math.min(...row.glyphs.filter((g) => g.char !== " ").map((g) => inkBounds(row, g, trackPoint(g.s, row.track)).top));
    routes[i].entrance = {
      ramp, incoming, top: ceiling, opacityTop: Math.min(ceiling, restTop - 8),
      delay: 0, followDelay: 0, speed: (incoming + ramp / 2) / 1.05,
    };
    let floor = row.track.y + row.inkHeight / 2;
    for (let s = -quarter; s <= 0; s += Math.max(1, row.size * 0.05))
      for (const g of row.glyphs) floor = Math.max(floor, inkBounds(row, g, trackPoint(s, row.track)).bottom);
    ceiling = floor + 4;
  });
}

/** Queue rows on the way out of the hero and pick one shared speed. */
function planTransfer(rows: FitRow[], routes: Route[]) {
  const ramp = Math.max(...rows.map((r) => r.size)) * 0.7;
  const gap = Math.max(16, ...rows.map((r) => r.size * 0.5));
  const level = Math.max(...rows.map((r) => r.track.y + r.track.radius));
  const timeFor = (d: number) => (d < ramp / 2 ? Math.sqrt(2 * ramp * Math.max(0, d)) : d + ramp / 2);
  const order = rows.map((row, i) => ({ row, i })).sort((a, b) => a.row.departDelay - b.row.departDelay);
  let busy = 0;
  for (const { row, i } of order) {
    const lead = Math.max(...row.glyphs.map((g) => g.s + g.advance / 2));
    const tail = Math.min(...row.glyphs.map((g) => g.s - g.advance / 2));
    const drop = row.track.x2 - row.track.x1 + (row.track.radius * Math.PI) / 2 + level - row.track.y - row.track.radius;
    const reach = Math.max(0, drop - lead - row.size * 1.25);
    const pass = Math.max(0, drop - tail + gap);
    const delay = Math.max(0, busy - timeFor(reach));
    routes[i].transfer = { delay, ramp, speed: 1 };
    busy = delay + timeFor(pass);
  }
  const speed = Math.max(
    ...routes.map((r) => (r.transfer.delay + r.offset + ramp) / 2.55),
    ...routes.map((r) => (r.transfer.delay + timeFor(r.clear + gap)) / (CYCLE - HOLD - 0.06)),
  );
  for (const r of routes) r.transfer.speed = speed;
}

/** Speeds and stagger for the parked rows leaving the poster. */
function planDeparture(routes: Route[]) {
  const rows = routes.map((r) => r.lowerRow);
  const ramp = 0.18;
  const gap = Math.max(12, ...rows.map((r) => r.size * 0.35));
  const level = Math.max(...rows.map((r) => r.track.y + r.track.radius));
  const legs = rows
    .map((row, i) => {
      const drop = row.track.x2 - row.track.x1 + (row.track.radius * Math.PI) / 2 + level - row.track.y - row.track.radius;
      const lead = Math.max(...row.glyphs.map((g) => g.s + g.advance / 2));
      const tail = Math.min(...row.glyphs.map((g) => g.s - g.advance / 2));
      return { i, row, enter: Math.max(0, drop - lead - row.size * 1.25), clear: Math.max(0, drop - tail + gap) };
    })
    .sort((a, b) => a.row.departDelay - b.row.departDelay);
  const speed = Math.max(...rows.map((r) => r.outgoing / 0.75), legs.reduce((s, l) => s + l.clear - l.enter, 0) / 1.25);
  const timeFor = (d: number) => (d < (speed * ramp) / 2 ? Math.sqrt((2 * ramp * d) / speed) : d / speed + ramp / 2);
  let busy = 0, n = 0;
  for (const leg of legs) {
    const delay = Math.max(n++ * 0.08, busy - timeFor(leg.enter));
    routes[leg.i].departure = { delay, speed };
    busy = delay + timeFor(leg.clear);
  }
}

export type Scene = { routes: Route[]; changeStart: number };

/** Plan every phrase, then link neighbours: entrance follow delays and poster hand-over. */
export function planScenes(phrases: Row[][], L: Layout): Scene[] {
  const all = phrases.map((rows) => {
    const { upper, lower } = fitPhrase(rows, L);
    const routes = upper.map((u, i) => ({
      ...buildRoute(u, lower[i], L),
      entrance: { ramp: 0, incoming: 0, top: 0, opacityTop: 0, delay: 0, followDelay: 0, speed: 1 },
      transfer: { delay: 0, ramp: 0, speed: 1 },
      departure: { delay: 0, speed: 1 },
      lowerDeparture: LOWER_DEPART,
    })) as Route[];
    planTransfer(upper, routes);
    planDeparture(routes);
    planEntrance(upper, routes);
    return routes;
  });

  const ink = (r: Route, t: number, first = false) =>
    r.upperRow.glyphs.filter((g) => g.char !== " ").map((g) => inkBounds(r.upperRow, g, r.point(g.s + travel(t, r, first))));

  // Where each phrase is while leaving the hero (sampled), to keep the next one clear of it.
  const leaving = all.map((routes) => {
    const out: { t: number; bounds: Bounds[] }[] = [];
    for (let t = HOLD; t <= CYCLE + 1.4; t += STEP) out.push({ t, bounds: routes.flatMap((r) => ink(r, t)) });
    return out;
  });

  all.forEach((routes, k) => {
    const prev = leaving[(k + all.length - 1) % all.length];
    const entering: Bounds[][] = [];
    for (let i = 0; i <= Math.ceil(1.05 / STEP); i++) {
      const t = i * STEP;
      entering.push(routes.flatMap((r) => r.upperRow.glyphs.filter((g) => g.char !== " ").flatMap((g) => {
        const p = glyphAt(t, r, g, L, travel(t, r, true));
        return p.opacity > 0.01 ? [inkBounds(r.upperRow, g, p)] : [];
      })));
    }
    let wait = 0;
    for (let e = 0; e < 160; e++) {
      let hit = false;
      for (const s of prev) {
        const t = s.t - (CYCLE - 1) - e * STEP;
        if (t >= 0 && entering[Math.min(entering.length - 1, Math.round(t / STEP))].some((a) => s.bounds.some((b) => overlaps(a, b)))) {
          hit = true;
          break;
        }
      }
      wait = e * STEP;
      if (!hit) break;
    }
    for (const r of routes) r.entrance.followDelay = wait * r.entrance.speed;
  });

  return all.map((routes, k) => {
    const next = all[(k + 1) % all.length];
    const boxTop = L.lower.y;
    const boxBottom = boxTop + L.upper.h + 16;
    let gone = CYCLE + LOWER_DEPART;
    for (let t = CYCLE + LOWER_DEPART; t < CYCLE * 2; t += 0.025)
      if (routes.some((r) => ink(r, t).some((b) => b.top < boxBottom))) gone = t + 0.025;
    let arrives = CYCLE * 2;
    for (let t = HOLD; t < CYCLE + 1.4; t += 0.025)
      if (next.some((r) => ink(r, t).some((b) => b.bottom > boxTop - 16))) { arrives = CYCLE + t; break; }
    const hold = Math.max(0, arrives - gone - 0.12);
    for (const r of routes) r.lowerDeparture = LOWER_DEPART + hold;
    return { routes, changeStart: Math.max(0, gone + hold - CYCLE - MORPH_FOR) };
  });
}

/** Poster clock: which phrase is shown and how far the planes have re-formed. */
export function posterAt(T: number, scenes: Scene[]) {
  const N = scenes.length;
  const r = Math.max(0, T - CYCLE);
  const a = Math.floor(r / CYCLE);
  const o = r % CYCLE;
  const c = scenes[a % N].changeStart;
  const local = Math.min(CYCLE - 0.001, o < c ? Math.min(o, MORPH_AT - 0.001) : MORPH_AT + o - c);
  return { from: a % N, to: (a + 1) % N, m: Z((local - MORPH_AT) / MORPH_FOR) };
}

export type Plane = [number, number, number, number];

/** Grey planes around a parked phrase, in poster-title-box coordinates. Always 8 entries. */
export function planesFor(lower: FitRow[], W: number, H: number): Plane[] {
  const bounds = lower
    .map((row) => {
      const bs = row.glyphs.filter((g) => g.char !== " ").map((g) => onTrack(row, g, 0, W, H).bounds);
      return {
        left: Math.min(...bs.map((b) => b.left)), right: Math.max(...bs.map((b) => b.right)),
        top: Math.min(...bs.map((b) => b.top)), bottom: Math.max(...bs.map((b) => b.bottom)),
      };
    })
    .sort((a, b) => a.top - b.top);
  const out: Plane[] = [];
  for (const b of bounds) {
    const h = (b.bottom - b.top) * 0.65;
    const y = (b.top + b.bottom - h) / 2;
    const lw = Math.max(0, Math.min(W * 0.3, b.left - 22));
    const rw = Math.max(0, Math.min(W * 0.3, W - 8 - b.right - 14));
    out.push([8, y, lw, h], [W - 8 - rw, y, rw, h]);
  }
  const rule = (a: number, b: number, split: boolean) => {
    const th = Math.max(0, Math.min(8, (b - a - 28) * 0.16));
    const y = (a + b - th) / 2;
    if (split) {
      const half = (W - 16) * 0.44;
      out.push([8, y, half, th], [W - 8 - half, y, half, th]);
    } else out.push([8, y, W - 16, th]);
  };
  for (let i = 1; i < bounds.length; i++) rule(bounds[i - 1].bottom, bounds[i].top, bounds.length === 2);
  if (bounds.length === 2) {
    rule(0, bounds[0].top, false);
    rule(bounds[1].bottom, H, false);
  }
  while (out.length < 8) out.push([0, 0, 0, 0]);
  return out.slice(0, 8);
}

export const HOLD_UNTIL = HOLD;
export const LOWER_DEPART_BASE = LOWER_DEPART;
