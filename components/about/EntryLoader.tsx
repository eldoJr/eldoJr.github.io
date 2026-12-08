"use client";

import { useLayoutEffect, useState } from "react";

const LINES = ["A BIT OF CONTEXT.", "KEPT SHORT."];
const KEY = "sb-about-intro";
const MIN_MS = 750;

/**
 * Dark title card shown on the first About visit of a session: two lines type in letter by
 * letter, then the card fades out. Skipped with reduced motion. Page content stays inert meanwhile.
 */
export function EntryLoader({ page }: { page: string }) {
  const [state, setState] = useState<"visible" | "leaving" | "gone">("visible");

  useLayoutEffect(() => {
    let seen = false;
    try { seen = sessionStorage.getItem(KEY) === "1"; sessionStorage.setItem(KEY, "1"); } catch {}
    if (seen || matchMedia("(prefers-reduced-motion: reduce)").matches) { setState("gone"); return; }
    const content = Array.from(document.querySelectorAll<HTMLElement>(`${page} > :not(.page-entry-loader)`));
    content.forEach((el) => (el.inert = true));
    const release = () => content.forEach((el) => (el.inert = false));
    let alive = true, fade = 0;
    const min = new Promise((r) => setTimeout(r, MIN_MS));
    const fonts = Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 1200))]);
    Promise.all([min, fonts]).then(() => {
      if (!alive) return;
      setState("leaving");
      fade = window.setTimeout(() => { release(); setState("gone"); }, 300);
    });
    return () => { alive = false; clearTimeout(fade); release(); };
  }, [page]);

  if (state === "gone") return null;
  return (
    <div className={`page-entry-loader${state === "leaving" ? " is-leaving" : ""}`} aria-hidden="true">
      <div className="page-entry-loader-copy">
        {LINES.map((line, n) => (
          <p key={line}>
            {Array.from(line).map((ch, i) => (
              <span key={i} style={{ animationDelay: `${(n === 1 ? 430 : 100) + i * 25}ms` }}>{ch === " " ? "\u00a0" : ch}</span>
            ))}
          </p>
        ))}
      </div>
    </div>
  );
}
