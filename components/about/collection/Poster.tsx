import { Art } from "../../work/Cover";
import type { Project } from "../../../lib/projects";

const CREAM = "#efe9da";
const MONO = "ui-monospace, Menlo, Consolas, monospace";
const SERIF = "Georgia, 'Times New Roman', serif";

/**
 * A-series exhibition poster for one project, drawn as plain SVG with system fonts so it can be
 * serialised to an image and used as a WebGL texture. Rendered hidden; see collectionPosters().
 */
export function Poster({ p, i, total }: { p: Project; i: number; total: number }) {
  const n = (k: number) => String(k).padStart(2, "0");
  return (
    <svg data-poster={i} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 595 842" width="595" height="842">
      <rect width="595" height="842" fill={p.ink} />
      <g fill={CREAM} fontFamily={MONO} fontSize="12" letterSpacing="1.4">
        <text x="40" y="52">STUDIOBENCH / SELECTED WORK</text>
        <text x="555" y="52" textAnchor="end">{p.year}</text>
      </g>
      <line x1="40" x2="555" y1="68" y2="68" stroke={CREAM} strokeOpacity=".35" />
      <svg x="40" y="96" width="515" height="381" viewBox="0 0 100 74" preserveAspectRatio="xMidYMid slice">
        <Art motif={p.motif} ink={p.ink} disc={p.disc} />
      </svg>
      <rect x="40" y="508" width="56" height="4" fill={p.disc} />
      <text x="40" y="592" fill={CREAM} fontFamily={SERIF} fontSize="64" letterSpacing="-2.4">{p.title}</text>
      <text x="40" y="636" fill={CREAM} fontFamily={SERIF} fontStyle="italic" fontSize="24" opacity=".85">{p.liner}</text>
      <g fill={CREAM} fontFamily={MONO} fontSize="12" letterSpacing="1.2" opacity=".8">
        <text x="40" y="700">{p.category.toUpperCase()}</text>
        <text x="40" y="720">{p.stack.slice(0, 3).join(" · ").toUpperCase()}</text>
      </g>
      <line x1="40" x2="555" y1="770" y2="770" stroke={CREAM} strokeOpacity=".35" />
      <g fill={CREAM} fontFamily={MONO} fontSize="12" letterSpacing="1.4">
        <text x="40" y="798">{n(i + 1)} / {n(total)}</text>
        <text x="555" y="798" textAnchor="end">ELDO JR.</text>
      </g>
    </svg>
  );
}

/** Serialise the hidden poster SVGs under `root` into image URLs, in project order. */
export function collectionPosters(root: HTMLElement) {
  return Array.from(root.querySelectorAll<SVGSVGElement>("svg[data-poster]")).map((svg) => {
    const xml = new XMLSerializer().serializeToString(svg);
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(xml)}`;
  });
}
