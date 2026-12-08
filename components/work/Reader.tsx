import { author, type Project } from "../../lib/projects";
import { Album } from "./Album";
import { BrandSymbol } from "../BrandMark";

const pad = (n: number) => String(n).padStart(2, "0");

/** Long-form case study shown after the disc spins up. Layout follows a printed liner booklet. */
export function Reader({
  project: p, index, total, next, nextIndex, onBack, onNext, onMenu,
}: {
  project: Project; index: number; total: number; next: Project; nextIndex: number;
  onBack: () => void; onNext: () => void; onMenu: () => void;
}) {
  const e = p.edition;
  const shots = e.shots;
  const count = shots.length;
  const caption = (i: number) => `${pad(i + 1)} / ${pad(count)}`;
  const Shot = ({ i, kind }: { i: number; kind: "wide" | "inset" }) =>
    shots[i] ? (
      <figure className={`image-stage image-stage--${kind}`}>
        <img src={shots[i].src} width={shots[i].width} height={shots[i].height} alt={shots[i].alt} loading={i < 2 ? "eager" : "lazy"} decoding="async" />
        <figcaption>{caption(i)}</figcaption>
      </figure>
    ) : null;

  return (
    <main data-project-theme="" data-reader={p.slug} aria-labelledby={`reader-${p.slug}`}>
      <header className="edition-project-menu">
        <a href="/" className="edition-menu-brand" aria-label="StudioBench home">
          <span className="brand-mark brand-mark--horizontal">
            <BrandSymbol />
            <span className="brand-wordmark" aria-hidden="true"><span>STUDIO</span><span>BENCH</span></span>
          </span>
        </a>
        <button type="button" className="menu-trigger" data-initial-open="false" data-open="false" aria-label="Open index" aria-haspopup="dialog" onClick={onMenu}>
          <span className="menu-trigger-copy" aria-hidden="true">
            <span className="menu-trigger-size"><span>MENU</span><span>CLOSE</span></span>
            <span className="menu-trigger-track"><span>MENU</span><span>CLOSE</span></span>
          </span>
          <span className="menu-sign" aria-hidden="true"><i /><i /></span>
        </button>
      </header>

      <section className="edition-project-opening">
        <div className="edition-title-paper">
          <div className="edition-imprint"><span>STUDIOBENCH</span><span>{p.year}</span></div>
          <div className="edition-title-grid">
            <div>
              <p className="edition-category">{p.category} · {p.year}</p>
              <h1 id={`reader-${p.slug}`}>{p.title}</h1>
            </div>
            <div className="edition-liner-note">
              <span>Liner notes</span>
              <div>{p.liner}</div>
            </div>
          </div>
          <div className="edition-title-foot">
            <span>{p.category}</span>
            <span className="edition-title-mark" aria-hidden="true"><BrandSymbol /></span>
          </div>
        </div>
        {shots[0] && (
          <figure className="edition-primary-image">
            <img src={shots[0].src} width={shots[0].width} height={shots[0].height} alt={shots[0].alt} fetchPriority="high" decoding="async" />
          </figure>
        )}
      </section>

      <section className="thesis-section">
        <div className="thesis">
          <span className="thesis-rule" aria-hidden="true" />
          <p>{e.thesis}</p>
        </div>
      </section>

      <Shot i={1} kind="wide" />

      <section className="statement-section">
        <div className="statement">
          <h2 data-edition-heading="">{e.statement.heading}</h2>
          <p>{e.statement.body}</p>
        </div>
      </section>

      <Shot i={2} kind="inset" />

      <section className="lexicon-section">
        <div className="lexicon">
          <h2 data-edition-heading="">{e.lexicon.title}</h2>
          <ol>
            {e.lexicon.terms.map((t) => (
              <li key={t.term}><h3>{t.term}</h3><p>{t.note}</p></li>
            ))}
          </ol>
        </div>
      </section>

      <Shot i={3} kind="wide" />

      <section className="epilogue">
        <p className="epilogue-label">{e.epilogue}</p>
        {shots[4] && (
          <figure className="concept-artifact">
            <img src={shots[4].src} width={shots[4].width} height={shots[4].height} alt={shots[4].alt} loading="lazy" decoding="async" />
            <figcaption>{caption(4)}</figcaption>
          </figure>
        )}
      </section>

      <section className="project-dedication">
        <blockquote>{e.dedication}</blockquote>
      </section>

      <footer className="edition-colophon">
        <a className="edition-next" href={`#${next.slug}`} onClick={(ev) => { ev.preventDefault(); onNext(); }}>
          <span className="edition-next-case" aria-hidden="true">
            <span className="edition-miniature">
              <span className="miniature-scale">
                <Album p={next} i={nextIndex} total={total} as="span" />
              </span>
            </span>
          </span>
          <span className="edition-next-copy">
            <span>Next project · {pad(nextIndex + 1)} / {pad(total)}</span>
            <strong>{next.title}</strong>
            <span>Take out the next album</span>
          </span>
        </a>
        <div className="edition-colophon-meta">
          <div>
            <p>Design and development — {author}, {p.year}</p>
            <p>{p.stack.join(" · ")}</p>
            <p>Source: <a href={p.repo} target="_blank" rel="noopener noreferrer">{p.repo.replace("https://", "")}</a></p>
          </div>
          <button type="button" onClick={onBack}>Return to collection</button>
        </div>
        <span className="sr-only">Project {index + 1} of {total}</span>
      </footer>
    </main>
  );
}
