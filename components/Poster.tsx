import Link from "next/link";
import { site } from "../lib/site";

/** The section under the hero. Each headline parks here after leaving the hero; planes form around it. */
export function Poster() {
  return (
    <section className="poster" aria-labelledby="poster-title">
      <h2 id="poster-title" className="sr-only">Full-stack development</h2>
      <p className="sr-only">{site.posterCopy[0]}</p>
      <div className="poster-stage" aria-hidden="true">
        {Array.from({ length: 8 }, (_, i) => <div key={`p${i}`} className="poster-plane" />)}
        {Array.from({ length: 16 }, (_, i) => <div key={`d${i}`} className="poster-dot" />)}
        <div className="poster-title" />
        {site.posterCopy.map((c, i) => <p key={i} className="poster-copy">{c}</p>)}
        <p className="poster-signature">{site.signature}</p>
      </div>
      <div className="poster-controls">
        <Link href="/work" className="poster-work">
          <span>View work</span>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 18 18 6M6 6h12v12" /></svg>
        </Link>
      </div>
    </section>
  );
}
