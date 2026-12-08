import { DecodeText } from "./DecodeText";
import { site } from "../lib/site";

/** Hero layout. The headline itself is drawn by HomeMotion; the <h1> stays for assistive tech and as a fallback. */
export function Hero() {
  return (
    <section className="formation" aria-labelledby="hero-title">
      <p className="formation-note">
        <DecodeText text={site.disciplines.join(" · ")} />
      </p>
      <div className="formation-layout">
        <aside className="formation-rail" aria-label="Practice details">
          <span>STUDIOBENCH</span>
          <span>FULL-STACK DEVELOPMENT</span>
          <span>REMOTE / WORLDWIDE</span>
        </aside>
        <div className="formation-motion">
          <div className="train-title">
            <h1 id="hero-title" className="train-fallback">
              <span>Let’s</span>
              <span>build it</span>
              <span>well.</span>
            </h1>
          </div>
        </div>
      </div>
      <hr className="formation-rule" aria-hidden="true" />
    </section>
  );
}
