/**
 * Collection menu choreography, driven by a single progress value:
 *   -2  closed, sheet above the viewport
 *   -1  sheet down, labels still above their rails
 *    0  open, labels parked
 *    1  labels gone round the right-hand bend (sheet still down)
 *    2  closed again, sheet back up
 * Opening runs -2 → 0, closing 0 → 2, choosing a link 0 → 1 (then the page wipes away).
 */
import { smoother as Z, trackPoint, type Track } from "./train";

export type RailItem = { node: HTMLElement; x: number; y: number; halfHeight: number };
export type Rail = { track: Track; items: RailItem[]; incoming: number; outgoing: number; height: number };

/** Measure each nav link and lay a track through its glyphs. */
export function measureRails(links: HTMLElement[]): Rail[] {
  for (const a of links) for (const g of a.querySelectorAll<HTMLElement>(".menu-glyph")) {
    g.style.transform = "none";
    g.style.opacity = "1";
  }
  return links.map((a) => {
    const box = a.getBoundingClientRect();
    const fs = parseFloat(getComputedStyle(a).fontSize);
    const items = Array.from(a.querySelectorAll<HTMLElement>(".menu-glyph")).map((node) => {
      const r = node.getBoundingClientRect();
      return { node, x: r.left - box.left + r.width / 2, y: r.top - box.top + r.height / 2, halfHeight: r.height / 2 };
    });
    const inset = Math.max(16, fs * 0.9);
    const track = { x1: inset, x2: box.width - inset, y: items[0]?.y ?? box.height / 2, radius: fs * 0.5 };
    const quarter = (track.radius * Math.PI) / 2;
    return {
      track,
      items,
      incoming: Math.max(...items.map((i) => i.x)) - track.x1 + quarter + box.height,
      outgoing: track.x2 - track.x1 + quarter + box.height,
      height: box.height,
    };
  });
}

type Parts = { rails: Rail[]; sheet: HTMLElement; masthead: HTMLElement; headerRatio: number; details: HTMLElement[]; holdPaper: boolean };

const phases = (p: number, hold: boolean) => ({
  paper: hold ? 1 : p < -1 ? Z(p + 2) : p <= 1 ? 1 : 1 - Z(p - 1),
  details: p < -1 ? 0 : p < 0 ? Z((1 + p - 0.65) / 0.35) : 1 - Z(p / 0.3),
});

export function applyMenuProgress(p: number, parts: Parts) {
  const { paper, details } = phases(p, parts.holdPaper);
  parts.sheet.style.transform = `translate3d(0, ${(paper - 1) * 100}%, 0)`;
  parts.masthead.style.clipPath = `inset(0 0 ${Math.max(0, 1 - paper / Math.max(0.01, parts.headerRatio)) * 100}% 0)`;

  const r = p < -1 ? -1 : p < 0 ? -1 + Z(p + 1) : Math.min(1, p) ** 2;
  for (const rail of parts.rails) {
    const travel = r < 0 ? r * rail.incoming : r * rail.outgoing;
    for (const it of rail.items) {
      const pt = trackPoint(it.x - rail.track.x1 + travel, rail.track);
      it.node.style.transform = `translate3d(${pt.x - it.x}px, ${pt.y - it.y}px, 0) rotate(${pt.angle}rad)`;
      it.node.style.opacity = String(Z(Math.min(pt.y + it.halfHeight, rail.height - pt.y + it.halfHeight) / 6));
    }
  }
  for (const d of parts.details) {
    d.style.opacity = String(details);
    d.style.transform = `translate3d(0, ${(1 - details) * 3}px, 0)`;
  }
}

/** Tween progress from → to. Returns a cancel function that reports where it stopped. */
export function runMenuProgress(from: number, to: number, duration: number, parts: Parts, onDone: () => void) {
  let raf = 0;
  let current = from;
  let finished = false;
  if (!duration) {
    applyMenuProgress(to, parts);
    queueMicrotask(onDone);
    return () => to;
  }
  const start = performance.now();
  const tick = (now: number) => {
    const t = Math.min(1, (now - start) / duration);
    current = from + (to - from) * t;
    applyMenuProgress(current, parts);
    if (t < 1) raf = requestAnimationFrame(tick);
    else {
      finished = true;
      onDone();
    }
  };
  applyMenuProgress(from, parts);
  raf = requestAnimationFrame(tick);
  return () => {
    cancelAnimationFrame(raf);
    return finished ? to : current;
  };
}

/** Wipe an element away upwards (used when the menu hands over to a new page). */
export function wipeAway(el: HTMLElement, duration: number) {
  return new Promise<void>((resolve) => {
    if (!duration || typeof el.animate !== "function") return resolve();
    const frames = Array.from({ length: 73 }, (_, i) => ({ offset: i / 72, clipPath: `inset(0 0 ${Z(i / 72) * 100}% 0)` }));
    const anim = el.animate(frames, { duration, easing: "linear", fill: "both" });
    anim.onfinish = () => resolve();
  });
}

/** MENU ↔ CLOSE label swap: the old word slides out right, the new one slides in from the left. */
export function swapTriggerLabel(menu: HTMLElement, close: HTMLElement, open: boolean, reduced: boolean) {
  const show = open ? close : menu;
  const hide = open ? menu : close;
  const off = "translate3d(calc(-100% - 1em),0,0)";
  const settle = () => {
    for (const el of [menu, close]) Object.assign(el.style, { transform: el === show ? "translate3d(0,0,0)" : off, opacity: el === show ? "1" : "0" });
  };
  if (reduced || typeof show.animate !== "function") {
    settle();
    return () => {};
  }
  const cs = getComputedStyle(hide);
  const anims = [
    hide.animate(
      [{ transform: cs.transform, opacity: cs.opacity }, { transform: "translate3d(calc(100% + var(--stop)),0,0)", opacity: cs.opacity }],
      { duration: 320, easing: "cubic-bezier(.4,0,1,1)", fill: "both" },
    ),
    show.animate(
      [
        { offset: 0, transform: off, opacity: 1 },
        { offset: 0.46, transform: off, opacity: 1, easing: "cubic-bezier(.22,1,.36,1)" },
        { offset: 1, transform: "translate3d(0,0,0)", opacity: 1 },
      ],
      { duration: 480, easing: "linear", fill: "both" },
    ),
  ];
  anims[1].onfinish = () => {
    settle();
    anims.forEach((a) => a.cancel());
  };
  return () => anims.forEach((a) => a.cancel());
}
