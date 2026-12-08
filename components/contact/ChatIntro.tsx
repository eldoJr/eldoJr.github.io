"use client";

import { useLayoutEffect, useRef } from "react";
import { flushSync } from "react-dom";
import { copy } from "../../lib/contact";

/**
 * Opening conversation: three bubbles, then the last bubble grows into the letter sheet.
 * `brief` is the shorter replay for a second visit in the same session.
 */
export function ChatIntro({ brief, onComplete }: { brief: boolean; onComplete: () => void }) {
  const root = useRef<HTMLDivElement>(null);
  const last = useRef<HTMLDivElement>(null);
  const done = useRef(onComplete);
  done.current = onComplete;

  useLayoutEffect(() => {
    const el = root.current!, bubble = last.current!;
    scrollTo({ top: 0, left: 0, behavior: "instant" });
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { done.current(); return; }
    // Everything except the header stays inert behind the conversation.
    const siblings = Array.from(el.parentElement!.children).filter((c) => c !== el) as HTMLElement[];
    const page = [...siblings, document.querySelector<HTMLElement>("body > footer")].filter(Boolean) as HTMLElement[];
    const was = page.map((p) => p.inert);
    page.forEach((p) => (p.inert = true));
    const header = document.querySelector<HTMLElement>(".site-header");
    const fit = () => {
      const top = Math.max(0, header?.getBoundingClientRect().bottom ?? 0);
      el.style.top = `${top}px`;
      el.style.height = `${Math.max(0, innerHeight - top)}px`;
    };
    fit();
    addEventListener("resize", fit);
    let alive = true;
    const anims: Animation[] = [];
    let restore = () => {};
    const timer = window.setTimeout(async () => {
      const sheet = document.querySelector<HTMLElement>("[data-letter-sheet]");
      if (!sheet) return done.current();
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      if (!alive) return;
      const from = bubble.getBoundingClientRect(), to = sheet.getBoundingClientRect();
      if (!to.width || !to.height) return done.current();
      el.dataset.expanding = "true";
      bubble.style.visibility = "hidden";
      const style = sheet.getAttribute("style");
      restore = () => { sheet.removeAttribute("data-chat-morph"); style === null ? sheet.removeAttribute("style") : sheet.setAttribute("style", style); };
      sheet.dataset.chatMorph = "true";
      Object.assign(sheet.style, { zIndex: "1301", transformOrigin: "0 0" });
      const timing = { duration: brief ? 550 : 850, easing: "cubic-bezier(.65,0,.25,1)", fill: "forwards" as const };
      const start = `translate(${from.left - to.left}px,${from.top - to.top}px) scale(${from.width / to.width},${from.height / to.height})`;
      anims.push(
        sheet.animate([{ transform: start, borderRadius: "20px 20px 20px 4px" }, { transform: "none", borderRadius: "0" }], timing),
        el.animate([{ backgroundColor: getComputedStyle(el).backgroundColor }, { backgroundColor: "transparent" }], timing),
      );
      try {
        await Promise.all(anims.map((a) => a.finished));
        if (alive) flushSync(() => done.current());
      } catch {
        if (alive) done.current();
      }
    }, brief ? 1100 : 2450);
    return () => {
      alive = false;
      clearTimeout(timer);
      removeEventListener("resize", fit);
      anims.forEach((a) => a.cancel());
      restore();
      page.forEach((p, i) => (p.inert = was[i]));
    };
  }, [brief]);

  // Skip straight to the letter.
  const skip = () => {
    flushSync(() => done.current());
    const sheet = document.querySelector<HTMLElement>("[data-letter-sheet]");
    if (!sheet) return;
    const header = document.querySelector(".site-header")?.getBoundingClientRect().height ?? 100;
    scrollTo({ top: Math.max(0, scrollY + sheet.getBoundingClientRect().top - header - 32), behavior: "instant" });
    sheet.querySelector("textarea")?.focus({ preventScroll: true });
  };

  return (
    <div ref={root} className="chat-arrival" data-brief={brief} role="region" aria-label="An opening conversation">
      <div className="chat-thread">
        <div className="chat-bubble chat-first"><span>{copy.chat[0]}</span></div>
        <div className="chat-bubble chat-reply"><span>{copy.chat[1]}</span></div>
        <div ref={last} className="chat-bubble chat-last"><span>{copy.chat[2]}</span></div>
      </div>
      <button type="button" className="chat-skip" onClick={skip}>{copy.skip}</button>
    </div>
  );
}
