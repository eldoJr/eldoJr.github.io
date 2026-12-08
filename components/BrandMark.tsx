import { DecodeText } from "./DecodeText";

/** Original mark: a bench seen from the side (back, seat, two legs). */
export function BrandSymbol({ className = "" }: { className?: string }) {
  return (
    <svg className={`brand-symbol ${className}`} viewBox="0 0 88 48" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="square" strokeLinejoin="miter">
      <path pathLength={1} d="M4 6V26H84" />
      <path pathLength={1} d="M16 26V44" />
      <path pathLength={1} d="M72 26V44" />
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
