"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState, type MouseEvent } from "react";
import { BrandMark } from "./BrandMark";
import { ThemeSwitch } from "./ThemeSwitch";
import { site } from "../lib/site";
import { applyMenuProgress, measureRails, runMenuProgress, swapTriggerLabel, wipeAway } from "../lib/menuMotion";

// React 18 has no typed `inert` prop; an empty string sets the attribute.
const inertWhen = (on: boolean) => (on ? ({ inert: "" } as Record<string, string>) : {});

const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** MENU / CLOSE label plus the ring sign. Swaps words with a short slide when `open` changes. */
function TriggerFace({ open }: { open: boolean }) {
  const last = useRef(open);
  const menu = useRef<HTMLSpanElement>(null);
  const close = useRef<HTMLSpanElement>(null);

  useLayoutEffect(() => {
    if (last.current === open || !menu.current || !close.current) return;
    last.current = open;
    return swapTriggerLabel(menu.current, close.current, open, reducedMotion());
  }, [open]);

  return (
    <>
      <span className="menu-trigger-copy" aria-hidden="true">
        <span className="menu-trigger-size"><span>MENU</span><span>CLOSE</span></span>
        <span className="menu-trigger-track"><span ref={menu}>MENU</span><span ref={close}>CLOSE</span></span>
      </span>
      <span className="menu-sign" aria-hidden="true"><i /><i /></span>
    </>
  );
}

function Trigger({ open, label, onClick, triggerRef, autoFocus }: {
  open: boolean; label: string; onClick: () => void; triggerRef?: React.Ref<HTMLButtonElement>; autoFocus?: boolean;
}) {
  const initial = useRef(open);
  return (
    <button
      ref={triggerRef}
      type="button"
      className="menu-trigger"
      data-open={open}
      data-initial-open={initial.current}
      aria-label={label}
      aria-haspopup="dialog"
      autoFocus={autoFocus}
      onClick={onClick}
    >
      <TriggerFace open={open} />
    </button>
  );
}

export function Header() {
  // The static export uses trailing slashes (/about/); compare routes without them.
  const pathname = (usePathname() || "/").replace(/(.)\/+$/, "$1");
  const router = useRouter();
  const header = useRef<HTMLElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const openButton = useRef<HTMLButtonElement>(null);

  const [mounted, setMounted] = useState(false); // dialog is showing (open, opening or closing)
  const [expanded, setExpanded] = useState(false); // where the menu is heading
  const [chosen, setChosen] = useState<string | null>(null);
  const [keyboard, setKeyboard] = useState(false);

  const progress = useRef(-2);
  const cancel = useRef<(() => number) | null>(null);
  const destination = useRef<string | null>(null);
  const awaitingRoute = useRef<string | null>(null);

  // Hide the bar when scrolling down, bring it back when scrolling up (10px hysteresis).
  useEffect(() => {
    const el = header.current!;
    let lastY = Math.max(scrollY, 0);
    let raf = 0;
    const update = () => {
      raf = 0;
      if (document.documentElement.dataset.menuOpen === "true") return;
      const y = Math.max(scrollY, 0);
      const dy = y - lastY;
      if (y <= 24) { el.dataset.scrollHidden = "false"; lastY = y; }
      else if (dy >= 10) { el.dataset.scrollHidden = "true"; lastY = y; }
      else if (dy <= -10) { el.dataset.scrollHidden = "false"; lastY = y; }
    };
    const onScroll = () => { raf ||= requestAnimationFrame(update); };
    update();
    addEventListener("scroll", onScroll, { passive: true });
    return () => { removeEventListener("scroll", onScroll); cancelAnimationFrame(raf); };
  }, []);

  // Show focus rings only after keyboard use.
  useEffect(() => {
    const kb = (e: KeyboardEvent) => e.key === "Tab" && setKeyboard(true);
    const ptr = () => setKeyboard(false);
    document.addEventListener("keydown", kb, true);
    document.addEventListener("pointerdown", ptr, true);
    return () => { document.removeEventListener("keydown", kb, true); document.removeEventListener("pointerdown", ptr, true); };
  }, []);

  const open = () => {
    if (expanded) return;
    destination.current = null;
    setChosen(null);
    setMounted(true);
    setExpanded(true);
    for (const n of site.nav) if (n.href !== pathname) router.prefetch(n.href);
  };
  const close = () => setExpanded(false);

  // Pages with their own header (the work reader) can ask for the menu.
  const openRef = useRef(open);
  openRef.current = open;
  useEffect(() => {
    const onRequest = () => openRef.current();
    window.addEventListener("sb:open-menu", onRequest);
    return () => window.removeEventListener("sb:open-menu", onRequest);
  }, []);

  const choose = (e: MouseEvent<HTMLAnchorElement>, href: string) => {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (chosen) return;
    setChosen(href);
    destination.current = href === pathname ? null : href;
    close();
  };

  // Put the dialog in the top layer while it is mounted.
  useLayoutEffect(() => {
    const d = dialog.current!;
    if (!mounted) return;
    if (!d.open) d.showModal();
    document.documentElement.dataset.menuOpen = "true";
    return () => {
      if (d.open) d.close();
      delete document.documentElement.dataset.menuOpen;
      if (!destination.current) openButton.current?.focus({ preventScroll: true });
    };
  }, [mounted]);

  // Run the choreography whenever the target state changes.
  useLayoutEffect(() => {
    const d = dialog.current!;
    if (!mounted) return;
    let alive = true;
    const parts = () => ({
      rails: measureRails(Array.from(d.querySelectorAll<HTMLElement>("[data-menu-rail]"))),
      sheet: d.querySelector<HTMLElement>(".menu-sheet")!,
      masthead: d.querySelector<HTMLElement>(".menu-masthead")!,
      headerRatio: d.querySelector<HTMLElement>(".menu-masthead")!.getBoundingClientRect().height / d.getBoundingClientRect().height,
      details: Array.from(d.querySelectorAll<HTMLElement>("[data-menu-detail]")),
      holdPaper: !!destination.current,
    });

    const start = () => {
      if (cancel.current) progress.current = cancel.current();
      const from = progress.current;
      const to = expanded ? 0 : from < -1 ? -2 : destination.current ? 1 : 2;
      const duration = reducedMotion() ? 0 : (expanded ? 1100 : 850) * Math.abs(to - from);
      d.dataset.motion = "true";
      cancel.current = runMenuProgress(from, to, duration, parts(), () => {
        if (!alive) return;
        cancel.current = null;
        progress.current = to;
        d.dataset.motion = "false";
        if (expanded) return;
        if (destination.current) {
          awaitingRoute.current = destination.current;
          router.push(destination.current);
        } else {
          progress.current = -2;
          setMounted(false);
        }
      });
    };
    start();

    // Re-measure the rails if the viewport changes while open.
    const onResize = () => { if (!cancel.current) applyMenuProgress(progress.current, parts()); };
    addEventListener("resize", onResize);
    return () => {
      alive = false;
      removeEventListener("resize", onResize);
      if (cancel.current) { progress.current = cancel.current(); cancel.current = null; }
      d.dataset.motion = "false";
    };
  }, [mounted, expanded]); // eslint-disable-line react-hooks/exhaustive-deps

  // After navigating from the menu, wipe the sheet away to reveal the new page.
  useEffect(() => {
    const d = dialog.current!;
    if (!awaitingRoute.current || awaitingRoute.current !== pathname) return;
    awaitingRoute.current = null;
    wipeAway(d, reducedMotion() ? 0 : 850).then(() => {
      d.getAnimations().forEach((a) => a.cancel());
      progress.current = -2;
      destination.current = null;
      setChosen(null);
      setMounted(false);
    });
  }, [pathname]);

  return (
    <header ref={header} className="site-header" data-keyboard={keyboard}>
      <Link href="/" aria-label="StudioBench home"><BrandMark decode /></Link>
      <Trigger open={expanded} label="Open index" onClick={open} triggerRef={openButton} />

      <dialog
        ref={dialog}
        className="menu"
        aria-label="Collection index"
        data-expanded={expanded}
        data-departing={!!chosen}
        data-motion="false"
        data-keyboard={keyboard}
        onCancel={(e) => { e.preventDefault(); close(); }}
      >
        <div className="menu-sheet" aria-hidden="true" />
        <header className="menu-masthead">
          <Link href="/" aria-label="StudioBench home" onClick={(e) => choose(e, "/")}><BrandMark /></Link>
          <Trigger open={expanded} label="Close index" onClick={close} autoFocus />
        </header>

        <div className="menu-content">
          <p className="menu-caption" data-menu-detail="">
            <span>COLLECTION INDEX</span>
            <span>CODE / DESIGN</span>
          </p>
          <nav className="menu-nav" aria-label="Primary navigation" {...inertWhen(!expanded || !!chosen)}>
            {site.nav.map((item) => (
              <a
                key={item.href}
                href={item.href}
                data-menu-rail=""
                data-chosen={chosen === item.href}
                aria-label={item.label}
                aria-current={pathname === item.href ? "page" : undefined}
                onClick={(e) => choose(e, item.href)}
              >
                <span className="menu-item">
                  <span className="menu-label" aria-hidden="true">
                    {Array.from(item.label).map((g, i) => <span key={i} className="menu-glyph">{g}</span>)}
                  </span>
                  <span className="menu-note" data-menu-detail="" aria-hidden="true">{item.note}</span>
                </span>
              </a>
            ))}
          </nav>
        </div>

        <footer className="menu-footer" data-menu-detail="">
          <span>STUDIOBENCH</span>
          <ThemeSwitch />
        </footer>
      </dialog>
    </header>
  );
}
