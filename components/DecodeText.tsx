"use client";

import { useEffect, useRef } from "react";

const CODE = "01/<>_:+*";
const TICK = 65; // ms between redraws
const SEEN_KEY = "sb-decoded-v1";

function seen(): Set<string> {
  try {
    return new Set(JSON.parse(sessionStorage.getItem(SEEN_KEY) || "[]"));
  } catch {
    return new Set();
  }
}
function remember(key: string) {
  try {
    const s = seen();
    s.add(key);
    sessionStorage.setItem(SEEN_KEY, JSON.stringify([...s]));
  } catch {}
}

/**
 * Text that types itself in left to right once it scrolls into view. A few code glyphs
 * flicker just ahead of the settled edge. Runs once per session per text, and not at all
 * with reduced motion. Screen readers get the plain text.
 */
export function DecodeText({ text, duration = 420, className = "", replay = false }: { text: string; duration?: number; className?: string; replay?: boolean }) {
  const root = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = root.current!;
    const key = `${duration}:${text}`;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || (!replay && seen().has(key))) return;

    const cells = Array.from(el.querySelectorAll<HTMLElement>("[data-cell]"));
    const n = cells.length;
    // Cells are reused when the text changes, so clear the previous run's state.
    cells.forEach((c) => { delete c.dataset.settled; (c.lastElementChild as HTMLElement).textContent = ""; });
    el.dataset.decode = "waiting";
    let timer = 0;
    let done = false;

    const finish = () => {
      done = true;
      clearTimeout(timer);
      el.dataset.decode = "done";
      cells.forEach((c) => {
        c.dataset.settled = "true";
        c.lastElementChild!.textContent = "";
      });
    };

    const run = () => {
      if (!replay) remember(key);
      el.dataset.decode = "running";
      const start = performance.now();
      const step = () => {
        const t = performance.now() - start;
        if (t >= duration) return finish();
        const frame = Math.floor(t / 105);
        cells.forEach((c, i) => {
          const settle = duration * (0.24 + (i / Math.max(1, n - 1)) * 0.74);
          const left = settle - t;
          const code = c.lastElementChild as HTMLElement;
          if (left <= 0) {
            c.dataset.settled = "true";
            code.textContent = "";
          } else {
            code.textContent = left < duration * 0.31 && (frame + i) % 5 !== 0 ? CODE[(frame * 3 + i * 7) % CODE.length] : "";
            code.style.opacity = left < duration * 0.14 ? ".75" : ".4";
          }
        });
        timer = window.setTimeout(step, TICK);
      };
      step();
    };

    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting || done) return;
        io.disconnect();
        document.fonts.ready.then(() => !done && run());
      },
      // Replays react to a change on screen, so any visible part is enough to start.
      replay ? { threshold: 0 } : { threshold: 0.1, rootMargin: "0px 0px -5% 0px" },
    );
    io.observe(el);
    return () => {
      io.disconnect();
      if (!done) finish();
    };
  }, [text, duration, replay]);

  let index = 0;
  return (
    <span ref={root} className={`decode ${className}`}>
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
      {text.split(/(\s+)/).map((word, w) =>
        /^\s+$/.test(word) || !word ? (
          word
        ) : (
          <span key={w} className="decode-word">
            {Array.from(word).map((ch) => (
              <span key={index++} data-cell="" className="decode-cell">
                <span className="decode-char">{ch}</span>
                <span className="decode-code" />
              </span>
            ))}
          </span>
        ),
      )}
      </span>
    </span>
  );
}
