"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { CYCLE, MOBILE_SCENES, SCENES, TRAIL, layoutScene, type FontKey } from "../lib/train";
import { glyphAt, planScenes, planesFor, posterAt, travel, type Layout, type Plane, type Scene } from "../lib/linkedTrain";

const FONTS: Record<FontKey, (mono: string, size: number) => string> = {
  mono: (m, s) => `normal 300 ${s}px ${m}`,
  sans: (_, s) => `normal 300 ${s}px "Helvetica Neue", Helvetica, Arial, sans-serif`,
  serif: (_, s) => `normal 400 ${s}px Baskerville, "Iowan Old Style", "Times New Roman", serif`,
  italic: (_, s) => `italic 400 ${s}px Baskerville, "Iowan Old Style", "Times New Roman", serif`,
};
const CODE = "01/<>_:+*";

/** Reference-style decode: characters settle left to right with a few code glyphs ahead. */
function decodeFrame(text: string, t: number) {
  const n = Math.floor(text.length * t);
  const r = Math.floor(t * 16);
  return Array.from(text, (c, i) =>
    /\s/.test(c) || i < n || t >= 1 ? c : i < n + 8 && (i + r) % 5 !== 0 ? CODE[(i * 7 + r * 3) % CODE.length] : "\u00a0",
  ).join("");
}

/**
 * Wraps the hero and the poster and drives the shared canvas that carries each headline
 * from the hero down into the poster. All layout is measured from the DOM so CSS stays in charge.
 */
export function HomeMotion({ children }: { children: ReactNode }) {
  const world = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const el = world.current!;
    const cv = canvas.current!;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    const q = <T extends Element>(s: string) => el.querySelector<T>(s)!;
    const upperEl = q<HTMLElement>(".formation .train-title");
    const lowerEl = q<HTMLElement>(".poster-title");
    const ruleEl = q<HTMLElement>(".formation-rule");
    const controlsEl = q<HTMLElement>(".poster-controls");
    const stage = q<HTMLElement>(".poster-stage");
    const heading = q<HTMLElement>("#hero-title");
    const planeEls = Array.from(stage.querySelectorAll<HTMLElement>(".poster-plane"));
    const dotEls = Array.from(stage.querySelectorAll<HTMLElement>(".poster-dot"));
    const copyEls = Array.from(stage.querySelectorAll<HTMLElement>(".poster-copy"));
    const signature = q<HTMLElement>(".poster-signature");
    const copyText = copyEls.map((c) => c.textContent || "");
    const sigText = signature.textContent || "";

    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    const narrow = matchMedia("(max-width: 760px)");
    let dead = false, ready = false, visible = true;
    let raf = 0, last = 0, time = 0;
    let W = 0, CH = 0, dpr = 1, M = 0;
    let mono = "monospace", color = "#090909";
    let geo: Layout | null = null;
    let clipY = 0;
    let scenes: Scene[] = [];
    let planeSets: Plane[][] = [];
    let posterKey = "";
    let reveal = -1; // ms timestamp when the copy decode started, -1 = not yet

    const measure = (ch: string, f: FontKey) => {
      ctx.font = FONTS[f](mono, 100);
      const m = ctx.measureText(ch);
      return {
        width: m.width / 100, left: m.actualBoundingBoxLeft / 100, right: m.actualBoundingBoxRight / 100,
        ascent: m.actualBoundingBoxAscent / 100, descent: m.actualBoundingBoxDescent / 100,
      };
    };

    /** Place the poster's DOM parts (title box, copy, signature) and size the stage. */
    const layoutPoster = () => {
      const small = narrow.matches;
      const trainH = upperEl.clientHeight;
      lowerEl.style.height = `${trainH}px`;
      const LW = lowerEl.clientWidth;
      signature.textContent = sigText;
      const sigH = signature.offsetHeight;
      const copyX = small ? 8 : LW * 0.5;
      const copyY = small ? trainH + 16 + sigH + 20 : trainH + 40;
      const sigY = small ? trainH + 16 : trainH + 40;
      let bottom = sigY + sigH;
      copyEls.forEach((c, i) => {
        c.textContent = copyText[i];
        c.style.width = `${small ? LW - 16 : Math.min(560, LW * 0.5 - 72)}px`;
        c.style.fontSize = small ? "12px" : "16px";
        c.style.transform = `translate3d(${copyX + 16}px, ${copyY}px, 0)`;
        bottom = Math.max(bottom, copyY + c.scrollHeight);
      });
      signature.style.transform = `translate3d(${8 + 16}px, ${sigY}px, 0)`;
      stage.style.height = `${Math.ceil(bottom + (small ? 24 : 32))}px`;
      paintCopy();
    };

    const layout = () => {
      if (dead) return;
      const cs = getComputedStyle(heading);
      mono = cs.fontFamily;
      color = cs.color;
      layoutPoster();
      const wr = el.getBoundingClientRect();
      const rel = (r: DOMRect) => ({ x: r.left - wr.left, y: r.top - wr.top, w: r.width, h: r.height });
      const upper = rel(upperEl.getBoundingClientRect());
      const lower = rel(lowerEl.getBoundingClientRect());
      const rule = rel(ruleEl.getBoundingClientRect());
      const controls = rel(controlsEl.getBoundingClientRect());
      if (!upper.w || !upper.h) return;
      geo = { upper, lower, ruleL: rule.x, ruleR: rule.x + rule.w };
      // Glyphs disappear just under the parked phrase (desktop) or at the controls (mobile).
      clipY = narrow.matches ? controls.y : lower.y + upper.h + 16;
      const specs = narrow.matches ? MOBILE_SCENES : SCENES;
      scenes = planScenes(specs.map((s) => layoutScene(s, upper.w, upper.h, measure)), geo);
      planeSets = scenes.map((sc) => planesFor(sc.routes.map((r) => r.lowerRow), lower.w, lower.h));

      W = wr.width;
      CH = narrow.matches ? wr.height : Math.min(wr.height, innerHeight + 64);
      dpr = Math.min(devicePixelRatio || 1, 2, Math.sqrt(16e6 / Math.max(1, W * CH)));
      cv.width = Math.ceil(W * dpr);
      cv.height = Math.ceil(CH * dpr);
      cv.style.width = `${W}px`;
      cv.style.height = `${CH}px`;
      posterKey = "";
      ready = true;
      el.dataset.painted = "true";
      stage.dataset.ready = "true";
      follow();
      draw();
    };

    /** Keep the viewport-sized canvas under the visible part of the world. */
    const follow = () => {
      const wr = el.getBoundingClientRect();
      M = narrow.matches ? 0 : Math.max(0, Math.min(-wr.top, wr.height - CH));
      cv.style.transform = `translate3d(0, ${M}px, 0)`;
    };

    /** Which phrase the poster shows and how far its planes have re-formed. */
    const posterState = (T: number) => posterAt(reduce.matches ? CYCLE + 1.7 : T, scenes);

    const paintCopy = () => {
      if (!scenes.length) return;
      const { from, to, m } = posterState(time);
      const t = reveal < 0 ? 0 : Math.min(1, (performance.now() - reveal) / 900);
      copyEls.forEach((c, i) => {
        const o = i === from ? Math.max(0, 1 - m / 0.28) : i === to ? Math.max(0, (m - 0.72) / 0.28) : 0;
        c.style.opacity = String(o);
        const txt = o > 0 ? decodeFrame(copyText[i], t) : copyText[i];
        if (c.textContent !== txt) c.textContent = txt;
      });
      const sig = decodeFrame(sigText, t);
      if (signature.textContent !== sig) signature.textContent = sig;
    };

    const paintPoster = (T: number) => {
      const { from, to, m } = posterState(T);
      const key = `${from}:${to}:${Math.round(m * 200)}`;
      if (key === posterKey) return;
      posterKey = key;
      const a = planeSets[from], b = planeSets[to];
      const dot = narrow.matches ? 3.5 : 6;
      planeEls.forEach((p, i) => {
        const [x, y, w, h] = a[i].map((v, j) => v + (b[i][j] - v) * m);
        const o = Math.max(0, Math.min(1, w / 8, h / 3));
        // Real width/height (not scale) keeps the plane edges crisp.
        p.style.transform = `translate3d(${x + 16}px, ${y + 16}px, 0)`;
        p.style.width = `${Math.max(0, w)}px`;
        p.style.height = `${Math.max(0, h)}px`;
        p.style.opacity = String(o);
        for (let e = 0; e < 2; e++) {
          const d = dotEls[i * 2 + e];
          d.style.transform = `translate3d(${x + 16 + (e ? w : 0) - dot / 2}px, ${y + 16 + (e ? h : 0) - dot / 2}px, 0) scale(${dot / 100})`;
          d.style.opacity = String(o);
        }
      });
      paintCopy();
    };

    const draw = () => {
      if (!ready || !geo) return;
      const L = geo;
      const still = reduce.matches;
      const T = still ? CYCLE + 1.7 : time;
      const N = scenes.length;
      const trail = narrow.matches ? { offsets: [0.01, 0], alphas: [0.2, 0.8] } : TRAIL;
      ctx.setTransform(dpr, 0, 0, dpr, 0, -M * dpr);
      ctx.clearRect(0, M, W, CH);
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, W, clipY);
      ctx.clip();
      ctx.fillStyle = color;
      ctx.textBaseline = "alphabetic";

      // A phrase starts entering up to a second before its own cycle; draw the last three.
      const now = Math.floor((T + 1) / CYCLE);
      for (let k = Math.max(0, now - 2); k <= now; k++) {
        const t = T - k * CYCLE;
        const first = k === 0;
        for (const r of scenes[k % N].routes) {
          const row = r.upperRow;
          const offs = trail.offsets.map((o) => (still ? (k === now ? 0 : r.offset) : travel(t - o, r, first)));
          const along = offs[offs.length - 1];
          const moving = !still && Math.abs(along - travel(t - 0.012, r, first)) > 0.35;
          ctx.font = FONTS[row.font](mono, row.size);
          for (const g of row.glyphs) {
            if (g.char === " ") continue;
            const p = glyphAt(t, r, g, L, along);
            if (!p.opacity || p.y < M - row.size * 2 || p.y > M + CH + row.size * 2) continue;
            const copies = moving ? trail.offsets.length : 1;
            for (let c = 0; c < copies; c++) {
              const lag = moving ? trail.offsets[c] : 0;
              const q = lag ? glyphAt(t - lag, r, g, L, offs[c]) : p;
              if (!q.opacity) continue;
              ctx.save();
              ctx.translate(q.x, q.y);
              ctx.rotate(q.angle);
              ctx.globalAlpha = q.opacity * (moving ? trail.alphas[c] : 1);
              ctx.fillText(g.char, -g.advance / 2, row.baseline);
              ctx.restore();
            }
          }
        }
      }
      ctx.restore();
      paintPoster(T);
    };

    const frame = (now: number) => {
      raf = 0;
      if (last) time += Math.min(50, now - last) / 1000;
      last = now;
      draw();
      schedule();
    };
    const revealing = () => reveal >= 0 && performance.now() - reveal < 900;
    const schedule = () => {
      const paused = !visible || document.hidden || document.documentElement.dataset.menuOpen === "true";
      if (dead || raf || !ready) return;
      if (paused || reduce.matches) {
        last = 0;
        if (revealing()) raf = requestAnimationFrame(() => { raf = 0; paintCopy(); schedule(); });
        return;
      }
      raf = requestAnimationFrame(frame);
    };
    const restart = () => {
      cancelAnimationFrame(raf);
      raf = 0;
      last = 0;
      if (ready) { follow(); draw(); }
      schedule();
    };

    const onScroll = () => { if (!ready) return; follow(); if (reduce.matches || !raf) draw(); };
    let resizeRaf = 0;
    const onResize = () => { cancelAnimationFrame(resizeRaf); resizeRaf = requestAnimationFrame(layout); };
    const ro = new ResizeObserver(onResize);
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; restart(); });
    const revealIo = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting || reveal >= 0) return;
      reveal = reduce.matches ? performance.now() - 900 : performance.now();
      stage.dataset.copyRevealed = "true";
      revealIo.disconnect();
      paintCopy();
      schedule();
    }, { rootMargin: "0px 0px -24px 0px" });
    const mo = new MutationObserver(() => { const cs = getComputedStyle(heading); color = cs.color; restart(); });

    document.fonts.ready.then(() => {
      if (dead) return;
      layout();
      ro.observe(el);
      io.observe(el);
      revealIo.observe(copyEls[0]);
      mo.observe(document.head, { attributes: true, subtree: true, attributeFilter: ["content"] });
      mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-menu-open"] });
      schedule();
    });
    addEventListener("scroll", onScroll, { passive: true });
    document.addEventListener("visibilitychange", restart);
    reduce.addEventListener("change", restart);
    const scheme = matchMedia("(prefers-color-scheme: dark)");
    const onScheme = () => { color = getComputedStyle(heading).color; draw(); };
    scheme.addEventListener("change", onScheme);

    return () => {
      dead = true;
      cancelAnimationFrame(raf);
      cancelAnimationFrame(resizeRaf);
      ro.disconnect(); io.disconnect(); revealIo.disconnect(); mo.disconnect();
      removeEventListener("scroll", onScroll);
      document.removeEventListener("visibilitychange", restart);
      reduce.removeEventListener("change", restart);
      scheme.removeEventListener("change", onScheme);
    };
  }, []);

  return (
    <div ref={world} className="motion-world">
      {children}
      <canvas ref={canvas} className="motion-canvas" aria-hidden="true" />
    </div>
  );
}
