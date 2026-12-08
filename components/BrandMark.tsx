import { DecodeText } from "./DecodeText";

/**
 * The mark: an extruded “E”. Three bars, the outer two cut on a bevel, with a darker side face
 * on the left that the gaps cut through at an angle. Drawn on a 100×100 grid; shared with app/icon.svg.
 */
export const BRAND_FACES = ["M0 20 20 0v30L0 38Z", "M0 43l20-8v30L0 57Z", "M0 62l20 8v30L0 80Z"];
export const BRAND_BARS = ["M20 0h67l13 30H20Z", "M20 35h50v30H20Z", "M20 70h80l-13 30H20Z"];
export function BrandSymbol({ className = "" }: { className?: string }) {
  return (
    <svg className={`brand-symbol ${className}`} viewBox="0 0 100 100" aria-hidden="true" fill="currentColor">
      {BRAND_FACES.map((d) => <path key={d} className="brand-face" d={d} />)}
      {BRAND_BARS.map((d) => <path key={d} className="brand-bar" d={d} />)}
    </svg>
  );
}
export function BrandMark({ decode = false, className = "" }: { decode?: boolean; className?: string }) {
  return (
    <span className={`brand-mark brand-mark--horizontal ${className}`} aria-label="StudioBench">
      <BrandSymbol />
      <span className="brand-wordmark" aria-hidden="true">
        <span>{decode ? <DecodeText text="STUDIO" duration={550} /> : "STUDIO"}</span>
        <span>{decode ? <DecodeText text="BENCH" duration={550} /> : "BENCH"}</span>
      </span>
    </span>
  );
}
