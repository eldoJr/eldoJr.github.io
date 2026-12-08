/**
 * Work collection: a shelf of CD cases in 3D.
 *
 * State lives in a few numbers that tween independently:
 *   position  which album is centred (fractional while gliding)
 *   pick      0 on the shelf → 1 lifted out
 *   turn/tilt the lifted album's rotation (drag to turn)
 *   lid       0 closed → 180 open
 *   spin/speed disc rotation (deg) and its speed (deg/s)
 *   reveal    entrance of the shelf on load
 *   enter     0 → 1 the reader opening as a circle grown from the disc hub
 * Modes: collection → picking → inspect → opening → playing → entering → reading,
 * and back: exiting → stopping → closing → returning.
 */

export type Work = { title: string; label: string; repo: string; disc: string };
export type ReaderHooks = {
  /** Render project i into the reader (hidden until it opens). */
  showProject(i: number): void;
  projectReady(i: number): boolean;
  hideProject(): void;
};
type Mode = "collection" | "picking" | "inspect" | "opening" | "playing" | "entering" | "reading" | "exiting" | "stopping" | "closing" | "returning";
type Curve = (x: number) => number;
type Tween = { from: number; to: number; start: number; duration: number; done?: () => void; curve: Curve; interrupting?: boolean };

const clamp = (v: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
const mod = (v: number, m: number) => ((v % m) + m) % m;
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const easeOut: Curve = (x) => 1 - (1 - clamp(x)) ** 3;
const smooth: Curve = (x) => x * x * (3 - 2 * x);
/** Hermite ease that starts at velocity v (in "progress per progress"), lands softly. */
const withVelocity = (v: number): Curve => (x) => (v - 2) * x ** 3 + (3 - 2 * v) * x ** 2 + v * x;
/** Smootherstep that can start with some velocity (0..2.5). */
const glide = (x: number, v = 0) => {
  x = clamp(x);
  const n = clamp(v, 0, 2.5);
  return ((6 - 3 * n) * x * x + (-15 + 8 * n) * x + (10 - 6 * n)) * x * x * x + n * x;
};
/** Where a flick should settle: next album if moved far or fast enough. */
function snapTarget(start: number, now: number, velocity: number, lo: number, hi: number) {
  const base = Math.round(start), moved = now - start;
  const dir = Math.abs(moved) > 0.16 ? Math.sign(moved) : Math.abs(velocity) > 0.45 ? Math.sign(velocity) : 0;
  return clamp(Math.abs(moved) >= 0.5 ? Math.round(now) : dir ? base + dir : Math.round(now), lo, hi);
}

type Gesture = {
  kind: "browse" | "turn" | "choose" | "rest"; key: "position" | "turn"; start: number; startTilt: number; startTurn: number;
  touch: boolean; free: boolean; id: number; x: number; y: number; lastX: number; lastY: number; lastTime: number;
  velocity: number; velocityY: number; dx: number; dy: number; locked: boolean;
};

/** Pointer gestures with axis locking, velocity tracking and click suppression after drags. */
function gestures(
  el: HTMLElement,
  h: {
    start(e: PointerEvent): Omit<Gesture, "id" | "x" | "y" | "lastX" | "lastY" | "lastTime" | "velocity" | "velocityY" | "dx" | "dy" | "locked"> | null;
    lock(g: Gesture): void; move(g: Gesture): void; end(g: Gesture): void; cancel(g: Gesture): void; tap(g: Gesture): void;
  },
) {
  const off: (() => void)[] = [];
  const on = <K extends keyof HTMLElementEventMap>(t: K, f: (e: HTMLElementEventMap[K]) => void, o?: AddEventListenerOptions | boolean) => {
    el.addEventListener(t, f as EventListener, o);
    off.push(() => el.removeEventListener(t, f as EventListener, o));
  };
  let g: Gesture | null = null;
  let suppressUntil = 0;
  const release = (x: Gesture) => { if (el.hasPointerCapture(x.id)) el.releasePointerCapture(x.id); };
  const cancel = () => {
    if (!g) return;
    const x = g; g = null; release(x);
    if (x.locked) suppressUntil = performance.now() + 420;
    h.cancel(x);
  };
  on("pointerdown", (e) => {
    if (e.button !== 0 || e.isPrimary === false || g) return;
    const s = h.start(e);
    if (s) g = { ...s, id: e.pointerId, x: e.clientX, y: e.clientY, lastX: e.clientX, lastY: e.clientY, lastTime: e.timeStamp, velocity: 0, velocityY: 0, dx: 0, dy: 0, locked: false };
  });
  on("pointermove", (e) => {
    const x = g;
    if (!x || x.id !== e.pointerId) return;
    const dx = e.clientX - x.x, dy = e.clientY - x.y;
    if (!x.locked) {
      if (!x.free && Math.abs(dy) > Math.abs(dx) * 1.3 && Math.abs(dy) > 12) return cancel();
      if (x.free ? Math.hypot(dx, dy) < 6 : Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(dy)) return;
      x.dx = dx; x.dy = dy; x.locked = true;
      el.setPointerCapture(x.id);
      h.lock(x);
    }
    const dt = Math.max(1, e.timeStamp - x.lastTime);
    x.velocity = x.velocity * 0.25 + ((e.clientX - x.lastX) / dt) * 0.75;
    x.velocityY = x.velocityY * 0.25 + ((e.clientY - x.lastY) / dt) * 0.75;
    x.lastX = e.clientX; x.lastY = e.clientY; x.lastTime = e.timeStamp; x.dx = dx; x.dy = dy;
    h.move(x);
  });
  on("pointerup", (e) => {
    const x = g;
    if (!x || x.id !== e.pointerId) return;
    g = null; release(x);
    if (!x.locked) return h.tap(x);
    x.dx = e.clientX - x.x; x.dy = e.clientY - x.y;
    if (e.timeStamp - x.lastTime > 90) { x.velocity = 0; x.velocityY = 0; }
    h.move(x);
    suppressUntil = performance.now() + 420;
    h.end(x);
  });
  on("pointercancel", (e) => { if (e.pointerId === g?.id) cancel(); });
  on("lostpointercapture", (e) => { if (e.target === el && e.pointerId === g?.id) cancel(); });
  on("click", (e) => { if (performance.now() < suppressUntil) { e.preventDefault(); e.stopPropagation(); } }, true);
  on("dragstart", (e) => e.preventDefault());
  return { cancel, destroy() { cancel(); off.forEach((f) => f()); } };
}

export function mountCollection(root: HTMLElement, works: Work[], hooks: ReaderHooks) {
  const $ = <T extends Element = HTMLElement>(s: string) => root.querySelector<T>(s)!;
  const stage = $(".stage");
  const info = $(".project-info");
  const inspectSurface = $<HTMLButtonElement>(".inspect-surface");
  const titleEl = $("[data-title]"), categoryEl = $("[data-category]"), countEl = $("[data-count]");
  const hintEl = $("[data-hint]"), detailEl = $("[data-detail]");
  const repoLink = $<HTMLAnchorElement>("[data-repo]");
  const prev = $<HTMLButtonElement>("[data-prev]"), next = $<HTMLButtonElement>("[data-next]");
  const albums = Array.from(root.querySelectorAll<HTMLElement>(".albums > .album"));
  const shell = $(".collection-shell");
  const view = $(".project-view");
  const scroller = $(".project-scroll");
  const wash = $(".portal-wash");
  const bodies = albums.map((a) => a.querySelector<HTMLElement>(".album-body")!);
  const lids = albums.map((a) => a.querySelector<HTMLElement>(".case-lid")!);
  const trays = albums.map((a) => a.querySelector<HTMLElement>(".cd-tray")!);
  const discs = albums.map((a) => a.querySelector<HTMLElement>(".disc")!);
  const shadows = albums.map((a) => a.querySelector<HTMLElement>(".case-shadow")!);
  const hits = albums.map((a) => a.querySelector<HTMLElement>(".album-hit")!);
  const slots = Array.from(root.querySelectorAll<HTMLButtonElement>(".album-slot"));
  const n = works.length;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = () => matchMedia("(min-width:761px) and (hover:hover) and (pointer:fine)").matches;

  const O = { position: 0, pick: 0, turn: 0, tilt: 0, lid: 0, spin: 0, speed: 0, reveal: 0, enter: 0 };
  type Key = keyof typeof O;
  const tweens = new Map<Key, Tween>();
  const residual = new Map<number, { turn: number; tilt: number; fromTurn: number; fromTilt: number; toTurn: number; toTilt: number; start: number }>();
  const decoding = new Map<HTMLElement, { value: string; live: HTMLElement; start: number; last: number }>();
  const timers = new Set<number>();
  let mode: Mode = "collection";
  let k = 0, size = 340, gap = 220, depth = 12, W = 0, H = 0;
  let raf = 0, last = 0, spinning = false, token = 0, settleTimer = 0, renderKey = "", lidKey = -1, spinIndex = -1, lastSpin = -1;
  let dead = false;
  let portal: { x: number; y: number; r: number; max: number } | null = null;
  let cruise = 2880; // disc speed to resume when leaving the reader
  let queued: number | null = null; // album to open after returning (Next project)
  let historyEntry = false; // whether a history entry was pushed for the reader
  let moveUntil = 0;

  const later = (f: () => void, ms: number) => {
    const id = window.setTimeout(() => { timers.delete(id); if (!dead) f(); }, ms);
    timers.add(id);
    return id;
  };
  const clearLater = (id: number) => { clearTimeout(id); timers.delete(id); };
  const setStyle = (el: HTMLElement, p: string, v: string) => { if (el.style.getPropertyValue(p) !== v) el.style.setProperty(p, v); };
  const setText = (el: HTMLElement, v: string) => { if (el.textContent !== v) el.textContent = v; };

  const schedule = () => { if (!raf && !document.hidden && !dead) raf = requestAnimationFrame(frame); };
  function tween(key: Key, to: number, duration = 420, done?: () => void, curve: Curve = easeOut) {
    tweens.delete(key);
    if (reduced || Math.abs(O[key] - to) < 1e-5) { O[key] = to; schedule(); done?.(); return; }
    tweens.set(key, { from: O[key], to, start: performance.now(), duration, done, curve });
    schedule();
  }
  /** Current velocity of a running tween, in units per second. */
  const velocityOf = (t: Tween | undefined, now: number) => {
    if (!t) return 0;
    const p = clamp((now - t.start) / t.duration), a = Math.max(0, p - 0.001), b = Math.min(1, p + 0.001);
    return (((t.to - t.from) * (t.curve(b) - t.curve(a))) / (b - a) / t.duration) * 1000;
  };

  function frame() {
    raf = 0;
    if (document.hidden) return;
    const now = performance.now();
    const dt = last ? Math.min(48, Math.max(0, now - last)) / 1000 : 0;
    last = now;
    const finished: (() => void)[] = [];
    const speedBefore = O.speed;
    for (const [key, t] of tweens) {
      const p = clamp((now - t.start) / t.duration);
      O[key] = p === 1 ? t.to : t.from + (t.to - t.from) * t.curve(p);
      if (p === 1) { tweens.delete(key); if (t.done) finished.push(t.done); }
    }
    for (const [i, r] of residual) {
      const p = clamp((now - r.start) / 600), e = easeOut(p);
      r.turn = lerp(r.fromTurn, r.toTurn, e);
      r.tilt = lerp(r.fromTilt, r.toTilt, e);
      if (p === 1) residual.delete(i);
    }
    if (spinning && !reduced) O.spin += (speedBefore + O.speed) * 0.5 * dt;
    render();
    runDecode(now);
    finished.forEach((f) => f());
    if (tweens.size || residual.size || spinning || decoding.size) schedule();
    else last = 0;
  }

  // ---- text ---------------------------------------------------------------
  function decodeTo(el: HTMLElement, value: string) {
    if (el.dataset.value === value) return;
    const first = !el.dataset.value;
    el.dataset.value = value;
    decoding.delete(el);
    if (first || reduced) { el.classList.remove("decoding"); setText(el, value); return; }
    el.replaceChildren();
    const fin = document.createElement("span"), live = document.createElement("span");
    fin.className = "decode-final"; live.className = "decode-live";
    fin.textContent = value; live.textContent = value;
    live.setAttribute("aria-hidden", "true");
    el.append(fin, live);
    el.classList.add("decoding");
    decoding.set(el, { value, live, start: performance.now(), last: -1 });
    schedule();
  }
  function runDecode(now: number) {
    for (const [el, d] of decoding) {
      const p = clamp((now - d.start) / 460), step = Math.floor((now - d.start) / 55);
      if (p === 1) { el.classList.remove("decoding"); el.replaceChildren(); el.textContent = d.value; decoding.delete(el); continue; }
      if (step === d.last) continue;
      d.last = step;
      const settled = Math.floor(p * d.value.length);
      d.live.textContent = Array.from(d.value, (c, i) =>
        i < settled || !/[A-Za-z0-9]/.test(c) ? c : "ABCDEFGHJKLMNPQRSTUVWXYZ0123456789"[(i * 7 + step * 11) % 34]).join("");
    }
  }
  const HINTS: Record<Mode, [string, string]> = {
    collection: ["Swipe to browse · Tap to open", "Drag the album to turn it"],
    picking: ["Taking it out", ""],
    inspect: ["Drag in any direction · Tap to open", "Tap outside to put it back"],
    opening: ["Opening the project", ""],
    playing: ["Now playing · Esc to close", ""],
    stopping: ["Closing the project", ""],
    closing: ["Closing the project", ""],
    returning: ["Returning to the collection", ""],
    entering: ["", ""],
    reading: ["", ""],
    exiting: ["", ""],
  };
  function updateText() {
    prev.disabled = k === 0 || mode !== "collection";
    next.disabled = k === n - 1 || mode !== "collection";
    const w = works[k];
    decodeTo(titleEl, w.title);
    decodeTo(categoryEl, w.label);
    setText(countEl, `${String(k + 1).padStart(2, "0")} / ${String(n).padStart(2, "0")}`);
    const hint = [...HINTS[mode]] as [string, string];
    if (mode === "collection" && finePointer()) hint[0] = "Click to select · Click the centred album to open";
    setText(hintEl, hint[0]);
    setText(detailEl, hint[1]);
    const playing = mode === "playing";
    repoLink.hidden = !playing;
    detailEl.hidden = playing;
    if (playing) { repoLink.href = w.repo; setText(repoLink, `${w.repo.replace("https://", "")} ↗`); }
    stage.setAttribute("aria-label", `${w.title}. ${hint.filter(Boolean).join(". ")}`);
  }

  function setMode(m: Mode) {
    clearLater(settleTimer);
    mode = m;
    root.dataset.mode = m;
    inspectSurface.hidden = m !== "inspect";
    updateText();
    schedule();
  }

  // ---- layout ---------------------------------------------------------------
  function measure() {
    W = stage.clientWidth; H = stage.clientHeight;
    if (!W || !H) return;
    const short = matchMedia("(orientation:landscape) and (max-height:440px)").matches;
    size = Math.min(410, H * (short ? 0.76 : 0.65), Math.max(140, W * (W < 700 ? 0.68 : 0.38)));
    gap = size * (W < 700 ? 0.78 : 0.84);
    depth = Math.max(short ? 0 : 8, Math.min(13, size * 0.035));
    root.style.setProperty("--size", `${size}px`);
    root.style.setProperty("--case-depth", `${depth}px`);
    root.style.setProperty("--case-half", `${depth / 2}px`);
    inspectSurface.style.width = `${Math.min(size * 1.42, W * 0.96)}px`;
    inspectSurface.style.height = `${Math.min(size * 1.42, H * 0.88)}px`;
    renderKey = "";
    schedule();
    updateText();
  }

  function shadowFor(i: number, turn: number, tilt: number, lift: number, open: number) {
    const a = (turn * Math.PI) / 180, o = (tilt * Math.PI) / 180;
    const sx = (0.22 + 0.78 * Math.abs(Math.cos(a))) * (1 + open * 0.85);
    const sy = 1 + Math.abs(Math.sin(o)) * 2.4 + lift * 0.6;
    setStyle(shadows[i], "transform", `translate(${Math.sin(a) * size * 0.07 - open * size * 0.3}px,${lift * size * 0.035 + Math.sin(o) * size * 0.045}px) scale(${sx},${sy})`);
    setStyle(shadows[i], "opacity", String(0.65 - lift * 0.22 - Math.abs(Math.sin(o)) * 0.14));
  }

  function render() {
    const shown = reduced ? 1 : easeOut(clamp((O.reveal - 0.35) / 0.5));
    setStyle(info, "opacity", String(shown));
    setStyle(info, "transform", `translateY(${(1 - shown) * 6}px)`);
    if (mode === "collection") {
      const c = clamp(Math.round(O.position), 0, n - 1);
      if (c !== k) { k = c; updateText(); }
    }
    const fit = Math.min(1, (W * 0.9) / (2 * size));
    const half = size * fit;
    const base = W < 700 ? 0.82 : 0.88;
    const open = O.lid / 180;
    const key = [O.reveal, O.position, O.pick, W, H, mode, k, ...(mode === "inspect" ? [] : [O.turn, O.tilt]),
      ...Array.from(residual, ([i, r]) => `${i}:${r.turn}:${r.tilt}`)].join("|");
    const changed = key !== renderKey;
    if (changed || O.lid !== lidKey) {
      renderKey = key;
      lidKey = O.lid;
      albums.forEach((el, t) => {
        if (!changed && t !== k) return;
        const centre = t === k;
        const offset = (t - O.position) * gap;
        const yaw = clamp(t - O.position, -1, 1) * -48;
        const f = clamp(1 - Math.abs(t - O.position));
        const near = f * f * (3 - 2 * f);
        const scaleShelf = base * (1 + 0.12 * near);
        let x = offset, y = 0, s = scaleShelf, ry = yaw, rx = 0;
        if (centre) {
          x = lerp(offset, 0, O.pick);
          y = lerp(0, -H * 0.025, O.pick);
          s = lerp(scaleShelf, 1, O.pick);
          ry = lerp(yaw, 0, O.pick) + O.turn;
          // Opening slides the case right so the open pair is centred.
          x = lerp(x, half / 2, open);
          y = lerp(y, 0, open);
          s = lerp(s, fit, open);
          ry = lerp(ry, 0, open);
          rx = O.tilt * Math.max(O.pick, near) * (1 - open);
        } else {
          y += O.pick * H * 0.25;
          s *= 1 - O.pick * 0.3;
        }
        const r = residual.get(t);
        if (r) { ry += r.turn; rx += r.tilt; }
        const visible = centre || Math.abs(x) < W / 2 + size;
        setStyle(el, "visibility", visible ? "visible" : "hidden");
        el.dataset.offscreen = String(!visible);
        if (!visible) { el.tabIndex = -1; slots[t].hidden = true; return; }
        const pending = 1 - (reduced ? 1 : easeOut(clamp((O.reveal * 850 - Math.min(3, Math.abs(t - k)) * 60) / 650)));
        x *= 1 - pending * 0.22;
        y += pending * Math.min(64, H * 0.16);
        ry += pending * (centre ? -9 : Math.sign(t - k) * 12);
        rx += pending * 5;
        setStyle(el, "transform", `translate3d(${x}px,${y}px,${centre ? O.pick * 30 * (1 - open) : 0}px) scale(${s})`);
        setStyle(el, "opacity", String((O.reveal === 0 ? 0 : 1) * (centre ? 1 : 1 - O.pick * 0.86)));
        setStyle(el, "z-index", String(centre ? n + 20 : n + 2 - t));
        // Only the hit area takes clicks, and only on the shelf; otherwise clicks fall through to the stage.
        setStyle(el, "pointer-events", "none");
        setStyle(hits[t], "pointer-events", mode === "collection" ? "auto" : "none");
        el.tabIndex = mode === "collection" ? 0 : -1;
        if (el.dataset.central !== String(centre)) { el.classList.toggle("active", centre); el.dataset.central = String(centre); }
        setStyle(bodies[t], "transform", `perspective(2400px) rotateX(${rx}deg) rotateY(${ry}deg)`);
        shadowFor(t, ry, rx, centre ? O.pick : 0, centre ? open : 0);
        setStyle(lids[t], "transform", `translateZ(${depth / 2}px) rotateY(${-O.lid * (centre ? 1 : 0)}deg)`);
        const tray = centre ? clamp(O.lid / 45) : 0;
        setStyle(trays[t], "opacity", String(tray * tray * (3 - 2 * tray)));
        setStyle(trays[t], "visibility", centre && O.lid > 0 ? "visible" : "hidden");
        el.setAttribute("aria-label", mode === "collection" ? `Open ${works[t].title}` : `${works[t].title}`);
        const slot = slots[t];
        slot.hidden = !(centre && O.pick > 0.02);
        slot.tabIndex = mode === "inspect" ? 0 : -1;
        setStyle(slot, "transform", `translate3d(${offset}px,${H * 0.3}px,0)`);
        setStyle(slot, "opacity", String(O.pick * (1 - open)));
        setStyle(slot, "pointer-events", mode === "inspect" ? "auto" : "none");
      });
    }
    if (mode === "inspect") {
      setStyle(bodies[k], "transform", `perspective(2400px) rotateX(${O.tilt}deg) rotateY(${O.turn}deg)`);
      shadowFor(k, O.turn, O.tilt, O.pick, 0);
    }
    if (spinIndex !== k) {
      if (discs[spinIndex]) setStyle(discs[spinIndex], "transform", "rotate(0deg)");
      spinIndex = k;
      lastSpin = -1;
    }
    if (lastSpin !== O.spin) { setStyle(discs[k], "transform", `rotate(${O.spin}deg)`); lastSpin = O.spin; }
    if (!view.hidden && portal) {
      const r = lerp(portal.r, portal.max, O.enter);
      setStyle(view, "clip-path", mode === "reading" ? "none" : `circle(${r}px at ${portal.x}px ${portal.y}px)`);
      setStyle(wash, "opacity", String(1 - clamp(O.enter / 0.45)));
    }
  }

  /** The reader opens as a circle grown from the disc hub until it covers the screen. */
  function measurePortal() {
    const hub = albums[k].querySelector(".disc-hub")!.getBoundingClientRect();
    const tray = trays[k].getBoundingClientRect();
    const v = view.getBoundingClientRect();
    const x = hub.x + hub.width / 2 - v.x, y = hub.y + hub.height / 2 - v.y;
    portal = {
      x, y,
      r: Math.max(1, Math.min(tray.width, tray.height) * 0.45),
      max: Math.hypot(Math.max(x, v.width - x), Math.max(y, v.height - y)) + 4,
    };
  }

  // ---- residual turns: an album you turned keeps its angle and eases home --
  function parkTurn() {
    if (mode !== "collection") return;
    clearLater(settleTimer);
    tweens.delete("turn"); tweens.delete("tilt");
    if (!O.turn && !O.tilt) return;
    const f = clamp(1 - Math.abs(k - O.position)), w = f * f * (3 - 2 * f);
    const turn = O.turn, tilt = O.tilt * w;
    if (!reduced) residual.set(k, { turn, tilt, fromTurn: turn, fromTilt: tilt, toTurn: Math.round(turn / 360) * 360, toTilt: Math.round(tilt / 360) * 360, start: performance.now() });
    O.turn = 0; O.tilt = 0;
    schedule();
  }
  function resumeTurn() {
    const r = residual.get(k);
    if (!r) return;
    const f = clamp(1 - Math.abs(k - O.position)), w = f * f * (3 - 2 * f);
    O.turn = r.turn; O.tilt = r.tilt / Math.max(0.001, w);
    residual.delete(k);
  }
  /** After a turn, wait, then roll back to the nearest face. */
  function settleSoon(ms = 1000) {
    clearLater(settleTimer);
    if (mode !== "inspect" && mode !== "collection") return;
    settleTimer = later(() => {
      if (mode !== "inspect" && mode !== "collection") return;
      let left = 2;
      const done = () => { if (--left === 0) { O.turn = 0; O.tilt = 0; schedule(); } };
      tween("tilt", Math.round(O.tilt / 360) * 360, 600, done);
      tween("turn", Math.round(O.turn / 360) * 360, 600, done);
    }, ms);
  }

  // ---- actions ----------------------------------------------------------------
  function finishReveal() {
    if (O.reveal < 1 && !tweens.get("reveal")?.interrupting) {
      tween("reveal", 1, 160);
      const t = tweens.get("reveal");
      if (t) t.interrupting = true;
    }
  }
  function select(i: number) {
    if (mode !== "collection") return;
    const target = clamp(i, 0, n - 1);
    const v = velocityOf(tweens.get("position"), performance.now());
    finishReveal();
    parkTurn();
    tween("turn", 0, 300);
    tween("tilt", 0, 300);
    const d = target - O.position;
    const start = d ? clamp((v * 450) / 1000 / d, 0, 2.5) : 0;
    tween("position", target, 450, undefined, (x) => glide(x, start));
  }
  function settleTo(i: number, v = 0) {
    const d = i - O.position;
    const start = d ? clamp((v * 360) / 1000 / d, 0, 2.5) : 0;
    tween("position", i, 360, undefined, withVelocity(start));
  }
  function choose(i: number) {
    if (mode === "inspect" && i === k) return open();
    if (mode !== "collection") return;
    if (finePointer()) {
      const moving = tweens.get("position");
      if (moving) { if (moving.to !== i) select(i); return; }
      if (Math.abs(O.position - i) > 0.001) return select(i);
    }
    pick(i);
  }
  function pick(i: number) {
    if (mode !== "collection") return;
    finishReveal();
    if (k !== i) { parkTurn(); O.turn = 0; O.tilt = 0; }
    k = i;
    resumeTurn();
    O.spin = 0;
    setMode("picking");
    tween("position", i, 380, undefined, smooth);
    tween("pick", 1, 380, () => { setMode("inspect"); inspectSurface.focus({ preventScroll: true }); open(); }, smooth);
  }
  function open() {
    if (mode !== "inspect" && mode !== "collection") return;
    const t = ++token;
    prepareReader();
    setMode("opening");
    const lift = () => {
      if (t !== token) return;
      O.turn = 0; O.tilt = 0;
      tween("lid", 180, 850, () => {
        setMode("playing");
        later(() => {
          if (t !== token) return;
          spinning = !reduced;
          last = performance.now();
          tween("speed", 2880, 700, () => later(() => { if (t === token) enterReader(t); }, 250), smooth);
        }, 120);
      }, smooth);
    };
    const ms = Math.abs(O.turn % 360) > 15 || Math.abs(O.tilt % 360) > 15 ? 400 : 100;
    let left = 2;
    const done = () => { if (--left === 0) lift(); };
    tween("tilt", Math.round(O.tilt / 360) * 360, ms, done);
    tween("turn", Math.round(O.turn / 360) * 360, ms, done);
  }
  function prepareReader() {
    view.style.setProperty("--disc", works[k].disc);
    portal = null;
    setStyle(view, "visibility", "hidden");
    view.inert = true;
    view.hidden = false;
    hooks.showProject(k);
    scroller.scrollTop = 0;
  }
  function enterReader(t: number) {
    if (!hooks.projectReady(k)) { later(() => { if (t === token) enterReader(t); }, 80); return; }
    view.hidden = false;
    setStyle(view, "visibility", "visible");
    scroller.scrollTop = 0;
    setMode("entering");
    measurePortal();
    render();
    shell.inert = true;
    tween("enter", 1, 1000, () => {
      cruise = O.speed || 2880;
      spinning = false;
      O.speed = 0;
      setMode("reading");
      setStyle(view, "clip-path", "none");
      setStyle(wash, "opacity", "0");
      view.inert = false;
      view.querySelector<HTMLElement>(".edition-project-menu a")?.focus({ preventScroll: true });
      try { history.pushState({ ...history.state, sbReader: k }, ""); historyEntry = true; } catch { historyEntry = false; }
    }, smooth);
  }
  /** Close the reader back into the (still spinning) disc, then put the album away. */
  function exitReader() {
    ++token;
    drag.cancel();
    tweens.clear();
    if (view.hidden || view.style.visibility === "hidden") { view.hidden = true; portal = null; stop(); return; }
    if (mode === "reading") { O.speed = reduced ? 0 : cruise; spinning = !reduced; last = performance.now(); }
    setMode("exiting");
    view.inert = true;
    measurePortal();
    tween("enter", 0, 760, () => {
      view.hidden = true;
      portal = null;
      shell.inert = false;
      stop();
    }, smooth);
  }

  function stop() {
    setMode("stopping");
    spinning = false;
    const speed = O.speed;
    O.speed = 0;
    const shut = () => {
      O.spin = 0;
      setMode("closing");
      const t = token;
      tween("lid", 0, 650, () => { if (mode === "closing") putBack(true); }, smooth);
      if (!reduced) later(() => { if (t === token && mode === "closing") putBack(true); }, 470);
    };
    if (reduced || speed < 180) return tween("spin", Math.round(O.spin / 360) * 360, 450, shut, smooth);
    // Coast the disc to a whole turn at a rate that matches its current speed.
    const target = Math.ceil((O.spin + speed * 0.35) / 360) * 360;
    const dist = target - O.spin;
    const ms = Math.min(900, (dist * 2000) / speed);
    tween("spin", target, ms, shut, withVelocity((speed * ms) / 1000 / dist));
  }
  function putBack(fromClosing = false) {
    if (!(mode === "inspect" || mode === "picking") && !(fromClosing && mode === "closing")) return;
    ++token;
    const lid = fromClosing ? tweens.get("lid") : undefined;
    tweens.clear();
    if (lid) tweens.set("lid", lid);
    setMode("returning");
    tween("position", k, 450);
    O.turn = mod(O.turn + 180, 360) - 180;
    O.tilt = mod(O.tilt + 180, 360) - 180;
    tween("pick", 0, fromClosing ? 700 : 900, () => {
      O.turn = 0; O.tilt = 0;
      setMode("collection");
      if (queued !== null) { const i = queued; queued = null; pick(i); return; }
      albums[k].focus({ preventScroll: true });
      const t = token;
      later(() => { if (t === token && mode === "collection" && view.hidden) hooks.hideProject(); }, 300);
    }, smooth);
  }
  function back(fromHistory = false) {
    if (!fromHistory && historyEntry && history.state?.sbReader !== undefined) {
      // Let the browser pop the reader entry; popstate calls back again.
      history.back();
      return;
    }
    historyEntry = false;
    if (mode === "inspect" || mode === "picking") return putBack();
    if (mode === "opening" || mode === "playing" || mode === "entering" || mode === "reading") exitReader();
  }
  /** From the reader: return this album, then take out and open the next one. */
  function nextProject(i = (k + 1) % n) {
    if (mode !== "reading" || queued !== null) return;
    queued = clamp(i, 0, n - 1);
    back();
  }
  const onPop = () => {
    if (historyEntry && ["opening", "playing", "entering", "reading"].includes(mode) && history.state?.sbReader === undefined) back(true);
  };

  // ---- input ---------------------------------------------------------------------
  albums.forEach((el, i) => el.addEventListener("click", () => choose(i)));
  slots.forEach((s) => s.addEventListener("click", () => back()));
  prev.onclick = () => select(Math.round(O.position) - 1);
  next.onclick = () => select(Math.round(O.position) + 1);
  const inside = (e: MouseEvent) => {
    const r = bodies[k].getBoundingClientRect();
    return e.clientX >= r.x && e.clientX <= r.x + r.width && e.clientY >= r.y && e.clientY <= r.y + r.height;
  };
  inspectSurface.onclick = (e) => (e.detail === 0 || inside(e) ? open() : back());

  const drag = gestures(stage, {
    start(e) {
      if (mode !== "collection" && mode !== "inspect") return null;
      finishReveal();
      clearLater(settleTimer);
      const onCentre = (e.target as Element).closest<HTMLElement>(".album")?.dataset.index === String(k);
      const onSurface = (e.target as Element).closest(".inspect-surface");
      const touch = e.pointerType === "touch";
      const kind = mode === "collection" ? (onCentre ? (touch ? "choose" : "turn") : "browse") : onSurface || onCentre ? "turn" : "rest";
      const key = kind === "browse" || kind === "choose" ? "position" : "turn";
      tweens.delete(key);
      if (kind === "turn" || kind === "choose") { tweens.delete("turn"); tweens.delete("tilt"); resumeTurn(); }
      return { kind, key, start: O[key], startTilt: O.tilt, startTurn: O.turn, touch, free: kind === "turn" || kind === "choose" };
    },
    lock(g) {
      if (g.kind === "choose") {
        g.kind = Math.abs(g.dy) > Math.abs(g.dx) ? "turn" : "browse";
        g.start = g.kind === "turn" ? g.startTurn : g.start;
      }
      if (g.kind === "browse") parkTurn();
      stage.classList.add("dragging");
    },
    move(g) {
      if (g.kind === "turn") {
        O.turn = g.start + (g.touch ? 0 : (g.dx / size) * 220);
        O.tilt = g.startTilt - (g.dy / size) * 220;
      } else if (g.kind === "browse") {
        const p = g.start - g.dx / gap;
        // Rubber band past either end.
        O.position = p < 0 ? p * 0.2 : p > n - 1 ? n - 1 + (p - n + 1) * 0.2 : p;
      }
      schedule();
    },
    end(g) {
      stage.classList.remove("dragging");
      if (g.kind === "browse") {
        const v = (-g.velocity * 1000) / gap;
        settleTo(snapTarget(g.start, O.position, v, 0, n - 1), v);
      } else if (g.kind === "turn") {
        tween("turn", O.turn + clamp(g.velocity * 45, -16, 16), 180);
        tween("tilt", O.tilt - clamp(g.velocityY * 45, -16, 16), 180);
        settleSoon();
      }
    },
    cancel(g) {
      stage.classList.remove("dragging");
      if (g.kind === "browse" || g.kind === "choose") settleTo(clamp(Math.round(O.position), 0, n - 1));
      if (g.kind === "turn" || g.kind === "choose") settleSoon(0);
    },
    tap() { settleSoon(); },
  });

  // Track pointer travel so a drag never counts as a click outside.
  let press: { x: number; y: number; moved: boolean } | null = null;
  const onDown = (e: PointerEvent) => { if (root.contains(e.target as Node)) root.dataset.inputModality = "pointer"; press = { x: e.clientX, y: e.clientY, moved: false }; };
  const onMove = (e: PointerEvent) => { if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 6) { press.moved = true; moveUntil = performance.now() + 500; } };
  const onUp = () => { if (press?.moved) moveUntil = performance.now() + 500; press = null; };
  const onClick = (e: MouseEvent) => {
    const t = e.target as Element;
    if (!root.contains(t) || e.defaultPrevented || performance.now() < moveUntil) return;
    if (mode === "reading" || mode === "entering" || mode === "exiting" || view.contains(t)) return;
    if (t.closest("button,a,input,select,textarea")) return;
    if (!t.closest(".album,.album-slot,.inspect-surface")) back();
  };
  const onKey = (e: KeyboardEvent) => {
    if (["Tab", "Enter", " ", "ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) root.dataset.inputModality = "keyboard";
    if (e.defaultPrevented || (e.target as Element).closest?.("input,textarea,select,dialog")) return;
    if (e.key === "Escape") return back();
    if (mode === "reading") {
      if (e.key !== "Tab") return;
      // Keep focus inside the reader.
      const f = view.querySelectorAll<HTMLElement>("a[href],button:not([disabled]),[tabindex='0']");
      const first = f[0], lastEl = f[f.length - 1];
      if (!first) return;
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); lastEl.focus(); }
      else if (!e.shiftKey && document.activeElement === lastEl) { e.preventDefault(); first.focus(); }
      return;
    }
    if (mode !== "collection" && mode !== "inspect") return;
    if (e.key.toLowerCase() === "f" && (mode === "inspect" || mode === "collection")) {
      e.preventDefault(); tween("turn", O.turn + 180, 500); settleSoon(); return;
    }
    if (e.key === "Enter" && e.target === stage) { e.preventDefault(); choose(k); return; }
    if ((mode === "inspect" || mode === "collection") && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
      e.preventDefault(); tween("tilt", O.tilt + (e.key === "ArrowUp" ? -90 : 90), 400); settleSoon(); return;
    }
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const d = e.key === "ArrowRight" ? 1 : -1;
    if (mode === "collection") select(Math.round(O.position) + d);
    else if (mode === "inspect") { tween("turn", O.turn + d * 180, 500); settleSoon(); }
  };
  // Horizontal trackpad swipes step one album at a time.
  let wheelSum = 0, wheelAt = 0, wheelLock = 0;
  const onWheel = (e: WheelEvent) => {
    if (mode !== "collection" || Math.abs(e.deltaX) <= Math.abs(e.deltaY) || Math.abs(e.deltaX) < 1) return;
    e.preventDefault();
    const t = performance.now();
    if (t < wheelLock) return;
    if (t - wheelAt > 180) wheelSum = 0;
    wheelAt = t;
    wheelSum += e.deltaX;
    if (Math.abs(wheelSum) < 45) return;
    const d = Math.sign(wheelSum);
    wheelSum = 0;
    wheelLock = t + 450;
    select(Math.round(O.position) + d);
  };
  const onVisibility = () => { last = 0; if (document.hidden) { cancelAnimationFrame(raf); raf = 0; drag.cancel(); } else { measure(); schedule(); } };

  document.addEventListener("pointerdown", onDown, { passive: true, capture: true });
  document.addEventListener("pointermove", onMove, { passive: true, capture: true });
  document.addEventListener("pointerup", onUp, { passive: true, capture: true });
  document.addEventListener("click", onClick);
  document.addEventListener("keydown", onKey);
  document.addEventListener("visibilitychange", onVisibility);
  addEventListener("popstate", onPop);
  stage.addEventListener("wheel", onWheel, { passive: false });
  addEventListener("blur", drag.cancel);
  const ro = new ResizeObserver(() => measure());
  ro.observe(stage);

  measure();
  setMode("collection");

  return {
    /** Start the shelf entrance (call once fonts are ready). */
    ready() {
      if (O.reveal === 1 || tweens.has("reveal")) return;
      O.reveal = reduced ? 1 : 0;
      tween("reveal", 1, 850, undefined, (x) => x);
    },
    back: () => back(),
    next: (i?: number) => nextProject(i),
    destroy() {
      dead = true;
      cancelAnimationFrame(raf);
      timers.forEach((t) => clearTimeout(t));
      drag.destroy();
      ro.disconnect();
      document.removeEventListener("pointerdown", onDown, { capture: true });
      document.removeEventListener("pointermove", onMove, { capture: true });
      document.removeEventListener("pointerup", onUp, { capture: true });
      document.removeEventListener("click", onClick);
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("visibilitychange", onVisibility);
      removeEventListener("popstate", onPop);
      stage.removeEventListener("wheel", onWheel);
      removeEventListener("blur", drag.cancel);
    },
  };
}
