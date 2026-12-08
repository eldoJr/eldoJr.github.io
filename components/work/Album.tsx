import type { CSSProperties } from "react";
import { Cover } from "./Cover";
import type { Project } from "../../lib/projects";

const LINER = "#f4f2eb";
const LINER_INK = "#35362f";
const DISC_INK = "#fff2dc";

const pad = (i: number) => String(i + 1).padStart(2, "0");

/** The bench mark, printed on each disc. */
const DiscMark = () => (
  <svg viewBox="0 0 64 64" aria-hidden="true">
    <path d="M8 20V34H56 M16 34V46 M48 34V46" fill="none" stroke="currentColor" strokeWidth="2.5" />
  </svg>
);

export function Album({ p, i, total, as = "button" }: { p: Project; i: number; total: number; as?: "button" | "span" }) {
  const vars = { "--ink": p.ink, "--disc": p.disc, "--disc-ink": DISC_INK, "--liner": LINER, "--liner-ink": LINER_INK } as CSSProperties;
  const Tag = as;
  return (
    <Tag {...(as === "button" ? { type: "button" as const, "aria-label": `Open ${p.title}` } : {})} className="album" data-index={i} style={vars}>
      <span className="album-hit" />
      <span className="case-shadow" />
      <span className="album-body" aria-hidden="true">
        <span className="case-edge"><span>{p.title.toUpperCase()} / {p.year}</span></span>
        <span className="case-top" />
        <span className="case-bottom" />
        <span className="case-mouth" />
        <span className="case-face case-back">
          <span className="printed back-print">
            <span className="back-top"><span>SB — {pad(i)}</span><span>{p.year}</span></span>
            <span className="back-title">{p.title}</span>
            <span className="back-summary">{p.summary}</span>
            <span className="tracklist">
              {p.tracks.map((t, n) => <span key={t}><span>0{n + 1}</span>{t}</span>)}
            </span>
            <span className="back-bottom"><span>{p.category}<br />STUDIOBENCH</span><span className="barcode" /></span>
          </span>
          <span className="glass" />
        </span>
        <span className="case-lid">
          <span className="case-face case-front">
            <span className="printed"><Cover project={p} index={i} total={total} /></span>
            <span className="glass" />
          </span>
          <span className="lid-inside">
            <span className="liner-copy">
              <span className="liner-kicker">{p.category.toUpperCase()}</span>
              <span className="liner-title">{p.liner}</span>
              <span className="liner-footer"><span>{p.year}</span><span>STUDIO<br />BENCH</span></span>
            </span>
          </span>
        </span>
        <span className="cd-tray">
          <span className="disc"><span className="disc-label"><span className="disc-title">{p.title}</span><DiscMark /></span></span>
          <span className="disc-hub" />
        </span>
      </span>
    </Tag>
  );
}

