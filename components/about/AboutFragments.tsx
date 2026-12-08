"use client";

import Link from "next/link";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type PointerEvent as RPointerEvent } from "react";
import { DecodeText } from "../DecodeText";
import { EntryLoader } from "./EntryLoader";
import { aboutCards, person } from "../../lib/about";
import { CollectionRoom, preloadCollection } from "./collection/CollectionRoom";
import { smoother as Z } from "../../lib/train";

const ROOM = aboutCards.length; // index of the collection poster card
const N = aboutCards.length + 1;
const ROOM_SLUG = "collection";
const pad = (n: number) => String(n).padStart(2, "0");
// Reader close, timed like the menu close: the content leaves (0 → 1), then the sheet lifts (1 → 2).
const LEAVE_MS = 600, LIFT_MS = 850;
const curve = (f: (t: number) => Keyframe) => Array.from({ length: 49 }, (_, i) => ({ offset: i / 48, ...f(i / 48) }));

/** Play the reader's exit. Resolves once the sheet has lifted off the page. */
function animateReaderOut(d: HTMLDialogElement): Promise<void> {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || typeof d.animate !== "function") return Promise.resolve();
  d.dataset.leaving = "true";
  const leave = { duration: LEAVE_MS, easing: "linear", fill: "forwards" as const };
  const lift = { duration: LIFT_MS, delay: LEAVE_MS * 0.55, easing: "linear", fill: "forwards" as const };
  const anims: Animation[] = [];
  // Heading accelerates off to the right, like the menu labels leaving round the bend.
  const title = d.querySelector<HTMLElement>("article h1");
  if (title) anims.push(title.animate(curve((t) => ({ transform: `translate3d(${t * t * 60}vw,0,0)`, opacity: String(1 - Z((t - 0.35) / 0.65)) })), leave));
  // Everything else fades and settles, like the menu details.
  for (const el of d.querySelectorAll<HTMLElement>(".af-readerbar, .af-editorial, .af-body")) {
    anims.push(el.animate(curve((t) => { const v = 1 - Z(t / 0.5); return { opacity: String(v), transform: `translate3d(0,${(1 - v) * 3}px,0)` }; }), leave));
  }
  // The sheet lifts away and the blur behind it clears.
  anims.push(d.animate(curve((t) => ({ transform: `translate3d(0,${-Z(t) * 100}%,0)` })), lift));
  anims.push(d.animate(curve((t) => ({ opacity: String(1 - Z(t)) })), { ...lift, pseudoElement: "::backdrop" }));
  return Promise.all(anims.map((a) => a.finished)).then(() => {}, () => {});
}

const Arrow = () => (
  <svg className="af-arrow" viewBox="0 0 16 16" aria-hidden="true"><path d="M4 12 12 4M5.5 4H12v6.5" /></svg>
);

type Drag = { id: number; x: number; y: number; lx: number; ly: number; moved: boolean };

/**
 * About: printed cards arranged on a slowly turning sphere (golden-angle spiral). Drag to turn it,
 * tap a card to read it in a full-screen dialog. The open card is mirrored in the URL hash.
 */
export function AboutFragments() {
  const stage = useRef<HTMLDivElement>(null);
  const cards = useRef<(HTMLButtonElement | null)[]>([]);
  const captions = useRef<(HTMLSpanElement | null)[]>([]);
  const dialog = useRef<HTMLDialogElement>(null);
  const yaw = useRef(0), pitch = useRef(0);
  const drag = useRef<Drag | null>(null);
  const dragged = useRef(false);
  const kick = useRef<() => void>(() => {});
  const keyboard = useRef(false);
  const [paused, setPaused] = useState(false);
  const [open, setOpen] = useState<number | null>(null); // ROOM means the collection dialog
  const leaving = useRef<Promise<void> | null>(null);
  const pausedRef = useRef(paused);
  const openRef = useRef(open);
  pausedRef.current = paused;
  openRef.current = open;

  // Animation loop: place every card from (yaw, pitch); drift yaw slowly unless paused.
  useEffect(() => {
    const el = stage.current!;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    let raf = 0, last = 0;
    let box = { w: 0, h: 0, cards: [] as { w: number; h: number; lw: number; lh: number }[] };
    const measure = () => {
      box = {
        w: el.clientWidth, h: el.clientHeight,
        cards: cards.current.map((c, i) => ({ w: c?.offsetWidth || 0, h: c?.offsetHeight || 0, lw: captions.current[i]?.offsetWidth || 0, lh: captions.current[i]?.offsetHeight || 0 })),
      };
    };
    measure();

    const frame = (now: number) => {
      raf = 0;
      const dt = Math.min(40, last ? now - last : 16);
      last = now;
      const focusInside = keyboard.current && el.contains(document.activeElement);
      const drifting = !pausedRef.current && !reduced.matches && !drag.current && !focusInside && openRef.current === null;
      if (drifting) yaw.current += dt * 55e-6;
      const { w, h } = box, Y = yaw.current, P = pitch.current;
      cards.current.forEach((card, t) => {
        if (!card) return;
        const size = box.cards[t] || { w: 0, h: 0, lw: 0, lh: 0 };
        // Fibonacci sphere: evenly spread points, rotated by yaw, tilted by pitch.
        const yy = 1 - (2 * (t + 0.5)) / N;
        const r = Math.sqrt(1 - yy * yy);
        const a = t * 2.39996323;
        const sx = Math.cos(a) * r, sz = Math.sin(a) * r;
        const u = sx * Math.cos(Y) + sz * Math.sin(Y);
        const d = -sx * Math.sin(Y) + sz * Math.cos(Y);
        const scale = 0.72 + (d + 1) * 0.19;
        const mx = Math.max(0, w / 2 - (size.w * scale) / 2 - 14);
        const my = Math.max(0, h / 2 - (size.h * scale) / 2 - 54);
        const x = Math.max(-mx, Math.min(mx, u * w * 0.37));
        const y = Math.max(-my, Math.min(my, (yy * 0.82 * Math.cos(P) - d * Math.sin(P) * 0.6) * h * 0.44));
        card.style.transform = `translate(-50%,-50%) translate3d(${x}px,${y}px,0) scale(${scale})`;
        const z = keyboard.current && card === document.activeElement ? "1900" : String(Math.round((d + 2) * 20) * 16 + t);
        card.style.zIndex = z;
        const cap = captions.current[t];
        if (cap) {
          cap.style.zIndex = z;
          const cx = w / 2 + x - (size.w * scale) / 2;
          const cy = h / 2 + y + (size.h * scale) / 2 + 9;
          cap.style.transform = `translate3d(${Math.max(8, Math.min(w - size.lw - 8, cx))}px,${Math.min(h - size.lh - 8, cy)}px,0)`;
        }
      });
      if (!document.hidden && openRef.current === null && (drifting || drag.current)) raf = requestAnimationFrame(frame);
      else last = 0;
    };
    const run = () => { if (!raf && !document.hidden) raf = requestAnimationFrame(frame); };
    kick.current = run;
    const ro = new ResizeObserver(() => { measure(); run(); });
    ro.observe(el);
    cards.current.forEach((c) => c && ro.observe(c));
    captions.current.forEach((c) => c && ro.observe(c));
    const vis = () => (document.hidden ? (cancelAnimationFrame(raf), (raf = 0), (last = 0)) : run());
    document.addEventListener("visibilitychange", vis);
    reduced.addEventListener("change", run);
    run();
    return () => { cancelAnimationFrame(raf); ro.disconnect(); document.removeEventListener("visibilitychange", vis); reduced.removeEventListener("change", run); kick.current = () => {}; };
  }, []);

  useEffect(() => { kick.current(); }, [paused, open]);

  // Keyboard users get focus rings and the drift stops while a card is focused.
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.key === "Tab") keyboard.current = true; };
    const p = () => { keyboard.current = false; };
    document.addEventListener("keydown", k, true);
    document.addEventListener("pointerdown", p, true);
    return () => { document.removeEventListener("keydown", k, true); document.removeEventListener("pointerdown", p, true); };
  }, []);

  // Hash ⇄ open card, so a card can be linked to and Back closes it.
  useEffect(() => {
    const sync = () => {
      const slug = location.hash.slice(1);
      const i = slug === ROOM_SLUG ? ROOM : aboutCards.findIndex((c) => c.slug === slug);
      const next = i >= 0 ? i : null;
      const d = dialog.current;
      if (next === null && d?.open && openRef.current !== null && openRef.current !== ROOM) {
        leaving.current ??= animateReaderOut(d);
        leaving.current.then(() => setOpen(null));
      } else setOpen(next);
    };
    sync();
    addEventListener("popstate", sync);
    return () => removeEventListener("popstate", sync);
  }, []);

  useLayoutEffect(() => {
    const d = dialog.current;
    if (open === null || open === ROOM || !d) return;
    d.showModal();
    d.scrollTop = 0;
    const card = cards.current[open];
    return () => {
      d.close();
      leaving.current = null;
      if (keyboard.current) card?.focus({ preventScroll: true });
    };
  }, [open]);

  const show = (i: number) => {
    history.pushState({ ...history.state, sbAbout: true }, "", `#${i === ROOM ? ROOM_SLUG : aboutCards[i].slug}`);
    setOpen(i);
  };
  const close = useCallback(() => {
    const d = dialog.current;
    if (leaving.current) return; // already on its way out
    if (d?.open) leaving.current = animateReaderOut(d);
    (leaving.current ?? Promise.resolve()).then(() => {
      if (history.state?.sbAbout) history.back();
      else { history.replaceState(history.state, "", location.pathname + location.search); setOpen(null); }
    });
  }, []);

  const down = (e: RPointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 || !e.isPrimary) return;
    dragged.current = false;
    drag.current = { id: e.pointerId, x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, moved: false };
    e.currentTarget.setPointerCapture(e.pointerId);
    kick.current();
  };
  const move = (e: RPointerEvent<HTMLDivElement>) => {
    const g = drag.current;
    if (!g || g.id !== e.pointerId) return;
    if (Math.hypot(e.clientX - g.x, e.clientY - g.y) > 6) g.moved = true;
    if (g.moved) {
      yaw.current += (e.clientX - g.lx) * 0.006;
      pitch.current = Math.max(-1, Math.min(1, pitch.current + (e.clientY - g.ly) * 0.006));
    }
    g.lx = e.clientX; g.ly = e.clientY;
    kick.current();
  };
  const up = (e: RPointerEvent<HTMLDivElement>) => {
    const g = drag.current;
    if (!g || g.id !== e.pointerId) return;
    drag.current = null;
    dragged.current = g.moved || e.type === "pointercancel";
    if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId);
    // Pointer capture retargets the click to the stage, so open the card under the pointer here.
    if (!dragged.current) {
      const hit = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>("[data-card]");
      if (hit) { dragged.current = true; show(Number(hit.dataset.card)); }
    }
    kick.current();
  };

  const card = open === null || open === ROOM ? null : aboutCards[open];

  return (
    <main id="main" className="about-page about-fragments">
      <EntryLoader page=".about-fragments" />
      <section className="af-explore" aria-label={`About ${person.name}`}>
        <h1 className="sr-only">About {person.name}</h1>
        <div
          ref={stage}
          className="af-stage"
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          onLostPointerCapture={() => { drag.current = null; kick.current(); }}
          onFocus={() => kick.current()}
          onBlur={() => kick.current()}
          onKeyDown={(e) => {
            if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
            e.preventDefault();
            yaw.current += e.key === "ArrowLeft" ? -0.3 : 0.3;
            kick.current();
          }}
        >
          {aboutCards.map((c, t) => (
            <button
              key={c.slug}
              ref={(el) => { cards.current[t] = el; }}
              type="button"
              className={`af-card af-card-${c.slug}`}
              data-card={t}
              aria-haspopup="dialog"
              aria-label={c.title}
              onClick={(e) => { if (e.detail === 0 || !dragged.current) show(t); }}
            >
              <span className="af-print">
                <small>{pad(t + 1)} / {c.label}</small>
                <span className="af-cover-lines">{c.lines.map((l) => <span key={l}>{l}</span>)}</span>
                <span className="af-cover-foot">{c.aside}</span>
              </span>
            </button>
          ))}
          <button
            ref={(el) => { cards.current[ROOM] = el; }}
            type="button"
            className="af-card recognition-poster"
            data-card={ROOM}
            aria-haspopup="dialog"
            aria-label="Collection: the selected works, on the wall"
            onPointerEnter={preloadCollection}
            onFocus={preloadCollection}
            onPointerDown={preloadCollection}
            onClick={(e) => { if (e.detail === 0 || !dragged.current) show(ROOM); }}
          >
            <span className="af-print">
              <span className="portal-edition"><span>SB</span><span>2026</span></span>
              <span className="portal-breath" aria-hidden="true"><span className="portal-halo" /><span className="portal-slit" /></span>
              <span className="portal-title">COLLECTION<small>SELECTED WORKS, ON THE WALL</small></span>
            </span>
          </button>
          {[...aboutCards.map((c) => c.title), "Collection"].map((title, t) => (
            <span key={`cap-${title}`} ref={(el) => { captions.current[t] = el; }} className="af-caption af-floating-caption" aria-hidden="true" style={{ opacity: open === null ? 1 : 0 }}>
              <DecodeText text={title} duration={320} />
            </span>
          ))}
        </div>
        <p className="af-hint"><DecodeText text="Drag to explore. Tap a card." duration={320} /></p>
      </section>

      <footer className="af-footer">
        <span><DecodeText text={`01—${pad(N)}`} duration={320} /></span>
        <a className="af-mode" href={person.resume} target="_blank" rel="noopener noreferrer">
          <DecodeText text="Résumé" duration={320} /> <Arrow />
        </a>
        <button type="button" className="af-pause" aria-pressed={paused} aria-label={paused ? "Resume movement" : "Pause movement"} onClick={() => setPaused((p) => !p)}>
          {paused ? "▷" : "Ⅱ"}
        </button>
      </footer>

      <CollectionRoom open={open === ROOM} onClose={close} />

      {card && open !== null && (
        <dialog ref={dialog} className="af-reader" data-page={card.slug} aria-labelledby="af-read-title" onCancel={(e) => { e.preventDefault(); close(); }}>
          <div className="af-readerbar">
            <DecodeText text={`ABOUT / ${pad(open + 1)}`} duration={320} />
            <button type="button" onClick={close} autoFocus><DecodeText text="Close ×" duration={320} /></button>
          </div>
          <article key={card.slug}>
            <h1 id="af-read-title"><DecodeText text={card.title} duration={650} replay /></h1>
            <div className="af-editorial"><DecodeText text={card.aside} duration={320} /></div>
            <div className="af-body">
              <div className="af-passage">
                <p><DecodeText text={card.intro} duration={320} /></p>
                {card.paragraphs.map((p) => <p key={p}><DecodeText text={p} duration={320} /></p>)}
              </div>
              {open === 0 && (
                <figure className="af-portrait-figure">
                  <img className="af-portrait" src="/about/eldo.jpg" width={1200} height={1044} alt={`${person.name} at the Parul University Tech Expo, 2025`} />
                </figure>
              )}
              {card.slug === "information" && (
                <dl className="af-info">
                  <div><dt>Based in</dt><dd>{person.location}</dd></div>
                  <div><dt>Practice</dt><dd>UI/UX Design / iOS / Android / Web / AI</dd></div>
                  <div><dt>Studying</dt><dd><a href={person.university.href} target="_blank" rel="noopener noreferrer">{person.university.name}</a>, {person.university.degree}</dd></div>
                  <div><dt>Contact</dt><dd><a href={`mailto:${person.email}`}>{person.email}</a></dd></div>
                  <div><dt>Elsewhere</dt><dd>
                    <a href={person.github} target="_blank" rel="noopener noreferrer">GitHub</a>{" · "}
                    <a href={person.linkedin} target="_blank" rel="noopener noreferrer">LinkedIn</a>{" · "}
                    <a href={person.leetcode} target="_blank" rel="noopener noreferrer">LeetCode</a>{" · "}
                    <a href={person.resume} target="_blank" rel="noopener noreferrer">Résumé</a>
                  </dd></div>
                  <div><dt>Start a note</dt><dd><Link href="/contact">What are you building? <Arrow /></Link></dd></div>
                </dl>
              )}
            </div>
          </article>
        </dialog>
      )}
    </main>
  );
}
