"use client";

import { useEffect, useRef } from "react";
import { Poster, collectionPosters } from "./Poster";
import { projects } from "../../../lib/projects";
import type { createGallery } from "../../../lib/museum/gallery";

type Gallery = ReturnType<typeof createGallery>;
type Rect = { left: number; top: number; width: number; height: number };

const EASE = "cubic-bezier(.4,0,.15,1)";
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
const box = (r: Rect) => ({ left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
const clip = (r: Rect) => {
  const a = `${r.left}px ${r.top}px`, b = `${r.left + r.width}px ${r.top}px`;
  const c = `${r.left + r.width}px ${r.top + r.height}px`, d = `${r.left}px ${r.top + r.height}px`;
  return `polygon(${a},${b},${c},${d})`;
};

/** Load three.js and the room code once, on first intent (hover, focus or open). */
let galleryModule: Promise<typeof import("../../../lib/museum/gallery")> | null = null;
const loadModule = () => (galleryModule ??= import("../../../lib/museum/gallery"));
/** Intent to open (hover, focus, press): fetch three.js and build the room ahead of the click. */
export const preloadCollection = () => { void loadModule(); window.dispatchEvent(new Event("sb:collection-prepare")); };

/**
 * The collection: a full-screen dialog that opens through the slit of light on the poster card,
 * widens into a doorway and reveals a 3D gallery of the projects. Closing reverses it.
 */
export function CollectionRoom({ open, onClose }: { open: boolean; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const control = useRef<{ open(): void; close(user: boolean): void; dispose(): void } | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const d = dialog.current!;
    const $ = <T extends HTMLElement = HTMLElement>(s: string) => d.querySelector<T>(s)!;
    const threshold = $(".collection-threshold"), view = $(".collection-view");
    const reveal = $(".collection-reveal"), light = $(".collection-light"), room = $("#room");
    const timers = new Set<number>(), anims = new Set<Animation>();
    let phase: "closed" | "waiting" | "entering" | "inside" | "exiting" = "closed";
    let visit = 0, prepared = false, introDone = false, started = 0;
    let slit: Rect, door: Rect;
    let gallery: Gallery | null = null;
    let galleryReady: Promise<Gallery> | null = null;

    const setPhase = (p: typeof phase) => { phase = p; d.dataset.phase = p; };
    const later = (f: () => void, ms: number) => {
      const v = visit;
      const t = window.setTimeout(() => { timers.delete(t); if (v === visit) f(); }, ms);
      timers.add(t);
    };
    const stop = () => { timers.forEach(clearTimeout); timers.clear(); anims.forEach((a) => a.cancel()); anims.clear(); };
    const animate = (el: HTMLElement, frames: Keyframe[], ms: number) => {
      const a = el.animate(frames, { duration: ms, easing: EASE, fill: "forwards" });
      anims.add(a);
      return a;
    };
    const slitRect = (): Rect => {
      const el = document.querySelector(".recognition-poster .portal-slit");
      const r = el?.getBoundingClientRect();
      return r && r.width && r.height ? { left: r.left, top: r.top, width: r.width, height: r.height } : { left: innerWidth * 0.56, top: innerHeight * 0.3, width: 2, height: innerHeight * 0.4 };
    };
    const full = (): Rect => ({ left: 0, top: 0, width: innerWidth, height: innerHeight });

    const loadGallery = () =>
      (galleryReady ??= loadModule().then(({ createGallery }) => {
        gallery = createGallery(
          {
            room, canvas: $("#museumCanvas"), space: $("#gallerySpace"), fallback: $("#galleryFallback"),
            prev: $("#galleryPrev"), next: $("#galleryNext"), back: $("#backToGallery"), exit: $("#return"),
            sign: $("#museumSign"), edition: $("#awardEdition"), editionKicker: $("#awardOrganization"), editionPlace: $("#awardPlace"),
            status: $("#galleryStatus"), access: $("#galleryAccess"), cursor: $("#museumCursor"),
          },
          projects.map((p, i) => ({
            title: p.title,
            kicker: p.category.toUpperCase(),
            place: `${p.year} · STUDIOBENCH`,
            label: ["SELECTED WORK", p.title, p.stack.slice(0, 2).join(" · ").toUpperCase(), `ELDO JR. · ${p.year}`],
            disc: p.disc,
            poster: collectionPosters(d)[i],
          })),
          { onExit: () => close(true), isBusy: () => phase !== "inside" },
        );
        return gallery;
      }));

    // The doorway grows once the intro has run and the room is ready, whichever is last.
    const enter = () => {
      if (phase !== "waiting" || !prepared || !introDone) return;
      setPhase("entering");
      delete d.dataset.delayed;
      const load = performance.now() - started;
      const ms = reduced() ? 140 : load > 900 ? 600 : 900;
      const mid: Rect = { left: innerWidth * 0.45, top: innerHeight * 0.045, width: innerWidth * 0.12, height: innerHeight * 0.91 };
      const all = full();
      animate(view, [{ clipPath: clip(door), opacity: 1 }, { clipPath: clip(mid), opacity: 1, offset: 0.32 }, { clipPath: clip(all), opacity: 1, offset: 0.84 }, { clipPath: clip(all), opacity: 1 }], ms);
      animate(reveal, [{ ...box(door), opacity: 1 }, { ...box(mid), opacity: 1, offset: 0.32 }, { ...box(all), opacity: 0, offset: 0.9 }, { ...box(all), opacity: 0 }], ms);
      animate(light, [{ ...box(door), opacity: 0.85 }, { ...box(mid), opacity: 0, offset: 0.34 }, { ...box(all), opacity: 0 }], ms);
      later(() => gallery?.reveal(), reduced() || ms <= 600 ? 0 : 180);
      later(() => {
        setPhase("inside");
        stop();
        view.style.clipPath = "none";
        view.style.opacity = "1";
        threshold.style.opacity = "1";
        room.classList.remove("is-arriving");
        $("#museumCanvas").focus({ preventScroll: true });
      }, ms);
    };

    const open = () => {
      if (phase !== "closed" && phase !== "exiting") return;
      stop();
      visit++;
      prepared = introDone = false;
      started = performance.now();
      delete d.dataset.delayed;
      slit = slitRect();
      door = { left: innerWidth * 0.56, top: innerHeight * 0.14, width: Math.max(5, innerWidth * 0.006), height: innerHeight * 0.72 };
      setPhase("waiting");
      view.style.opacity = "0";
      view.style.clipPath = clip(door);
      threshold.style.opacity = "0";
      if (!d.open) d.showModal();
      const ms = reduced() ? 0 : 300;
      animate(threshold, [{ opacity: 0 }, { opacity: 1 }], ms);
      animate(reveal, [{ ...box(slit), opacity: 0 }, { ...box(door), opacity: 1 }], ms);
      animate(light, [{ ...box(slit), opacity: 0.6 }, { ...box(door), opacity: 1 }], ms);
      later(() => { introDone = true; enter(); }, ms);
      later(() => { if (phase === "waiting") d.dataset.delayed = "true"; }, 6000);
      const v = visit;
      room.classList.add("is-arriving");
      loadGallery()
        .then(async (g) => { g.leave(); await g.enter({ portal: true }); })
        .then(() => { if (v === visit) { prepared = true; enter(); } })
        .catch(() => { if (v === visit) { prepared = true; enter(); } });
    };

    const finish = (user: boolean) => {
      setPhase("closed");
      stop();
      delete d.dataset.delayed;
      d.close();
      gallery?.leave();
      document.querySelector<HTMLElement>(".recognition-poster")?.focus({ preventScroll: true });
      if (user) onCloseRef.current();
    };

    /** Shrink the room back through the doorway into the slit on the card. */
    const close = (user: boolean) => {
      if (phase === "closed" || phase === "exiting") return;
      const inside = phase === "inside";
      const cs = getComputedStyle(view);
      const from = inside ? full() : reveal.getBoundingClientRect();
      const lightFrom = inside ? door : light.getBoundingClientRect();
      const lightOpacity = inside ? "0" : getComputedStyle(light).opacity;
      const thresholdOpacity = getComputedStyle(threshold).opacity;
      const clipFrom = inside ? clip(full()) : cs.clipPath, viewOpacity = cs.opacity;
      stop();
      setPhase("exiting");
      room.classList.add("is-arriving");
      gallery?.hideCursor();
      slit = slitRect();
      const ms = reduced() ? 120 : 1000;
      const r = (x: DOMRect | Rect): Rect => ({ left: x.left, top: x.top, width: x.width, height: x.height });
      animate(view, [{ clipPath: clipFrom, opacity: viewOpacity }, { clipPath: clip(door), opacity: viewOpacity, offset: 0.67 }, { clipPath: clip(slit), opacity: 0 }], ms);
      animate(threshold, [{ opacity: thresholdOpacity }, { opacity: thresholdOpacity, offset: 0.62 }, { opacity: 0 }], ms);
      animate(reveal, [{ ...box(r(from)), opacity: inside ? 0 : 1 }, { ...box(door), opacity: 1, offset: 0.67 }, { ...box(slit), opacity: 0 }], ms);
      animate(light, [{ ...box(r(lightFrom)), opacity: lightOpacity }, { ...box(door), opacity: 1, offset: 0.67 }, { ...box(slit), opacity: 0.6 }], ms);
      later(() => finish(user), ms);
    };

    // Build the scene (textures, shaders, shadows) while the visitor is still on the card.
    const warm = () => { if (phase === "closed") loadGallery().then((g) => g.prepare()).catch(() => {}); };
    window.addEventListener("sb:collection-prepare", warm);

    control.current = {
      open,
      close,
      dispose: () => { visit++; stop(); if (d.open) d.close(); gallery?.destroy(); },
    };
    return () => { window.removeEventListener("sb:collection-prepare", warm); control.current?.dispose(); control.current = null; };
  }, []);

  useEffect(() => {
    if (open) control.current?.open();
    else control.current?.close(false);
  }, [open]);

  return (
    <dialog
      ref={dialog}
      className="recognition-dialog"
      data-phase="closed"
      aria-label="Collection — selected works"
      onCancel={(e) => { e.preventDefault(); control.current?.close(true); }}
    >
      <div className="collection-threshold" aria-hidden="true" />
      <div className="collection-view">
        <section id="room" className="museum" aria-labelledby="roomTitle" tabIndex={-1}>
          <header className="museum-header">
            <div className="museum-home">
              <span className="museum-sign" id="museumSign">
                <span className="collection-name" role="heading" aria-level={1} id="roomTitle">Collection.</span>
              </span>
              <button id="backToGallery" type="button" hidden aria-label="Back to gallery overview">
                <span aria-hidden="true">←</span> <span>VIEW ROOM</span>
              </button>
            </div>
            <div className="museum-actions">
              <button id="return" type="button">EXIT TO ABOUT</button>
            </div>
          </header>
          <p className="museum-edition" id="awardEdition" aria-hidden="true">
            <span id="awardOrganization" /><br /><span id="awardPlace" />
          </p>
          <div className="gallery-space" id="gallerySpace">
            <canvas
              id="museumCanvas"
              role="img"
              tabIndex={0}
              aria-label="Private collection. Swipe or use arrow keys to browse; select a work or press Enter to approach; Escape returns."
            />
            <div id="galleryFallback" hidden />
            <button className="gallery-step gallery-prev" id="galleryPrev" type="button" aria-label="Previous work">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14 5-7 7 7 7" /></svg>
            </button>
            <button className="gallery-step gallery-next" id="galleryNext" type="button" aria-label="Next work">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m10 5 7 7-7 7" /></svg>
            </button>
            <span id="museumCursor" className="museum-cursor" aria-hidden="true" hidden>
              <span className="cursor-press">
                <svg className="cursor-corners" viewBox="0 0 32 40">
                  <path className="cursor-outline" d="M3 11V3h8m10 0h8v8m0 18v8h-8m-10 0H3v-8" />
                  <path d="M3 11V3h8m10 0h8v8m0 18v8h-8m-10 0H3v-8" />
                </svg>
              </span>
              <span className="cursor-dot" />
            </span>
          </div>
          <div className="museum-access sr-only" id="galleryAccess" aria-label="Choose a work" />
          <p className="sr-only" id="galleryStatus" aria-live="polite" />
        </section>
      </div>
      <div className="collection-reveal" aria-hidden="true" />
      <div className="collection-light" aria-hidden="true"><span /></div>
      <div className="collection-wait" role="status">Preparing the collection…</div>
      <button className="collection-cancel" type="button" onClick={() => control.current?.close(true)}>← BACK TO ABOUT</button>
      <div className="collection-posters" aria-hidden="true">
        {projects.map((p, i) => <Poster key={p.slug} p={p} i={i} total={projects.length} />)}
      </div>
    </dialog>
  );
}
