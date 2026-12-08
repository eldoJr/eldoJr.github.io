"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties } from "react";
import { Album } from "./Album";
import { Reader } from "./Reader";
import { mountCollection } from "../../lib/collectionEngine";
import type { Project } from "../../lib/projects";

type Engine = ReturnType<typeof mountCollection>;

/** Work page: the shelf of project albums and the case-study reader that opens from a playing disc. */
export function Collection({ projects }: { projects: Project[] }) {
  const root = useRef<HTMLElement>(null);
  const engine = useRef<Engine | null>(null);
  const [reader, setReader] = useState<number | null>(null);
  const readerRef = useRef<number | null>(null);
  readerRef.current = reader;

  useEffect(() => {
    const e = mountCollection(
      root.current!,
      projects.map((p) => ({ title: p.title, label: `${p.category} / ${p.year}`, repo: p.repo, disc: p.disc })),
      {
        showProject: (i) => setReader(i),
        // Ready once React has rendered this project's content into the reader.
        projectReady: (i) => !!root.current?.querySelector(`.project-scroll [data-reader="${projects[i].slug}"]`),
        hideProject: () => setReader(null),
      },
    );
    engine.current = e;
    let live = true;
    document.fonts.ready.then(() => live && e.ready());
    return () => { live = false; e.destroy(); engine.current = null; };
  }, [projects]);

  const back = useCallback(() => engine.current?.back(), []);
  const next = useCallback(() => engine.current?.next(), []);
  const menu = useCallback(() => window.dispatchEvent(new CustomEvent("sb:open-menu")), []);

  const first = projects[0];
  const active = reader === null ? null : projects[reader];
  const nextIndex = reader === null ? 0 : (reader + 1) % projects.length;

  return (
    <main id="main" ref={root} className="edition-work" data-mode="collection">
      <section className="collection-shell" aria-label="Selected projects">
        <section className="project-info" aria-live="polite">
          <div>
            <p data-category="">{first.category} / {first.year}</p>
            <h1 data-title="">{first.title}</h1>
          </div>
          <span data-count="">01 / {String(projects.length).padStart(2, "0")}</span>
        </section>

        <section className="stage" tabIndex={0} aria-label="Selected projects">
          <div className="pool" />
          <div className="albums">
            {projects.map((p, i) => <Album key={p.slug} p={p} i={i} total={projects.length} />)}
          </div>
          <div className="slots">
            {projects.map((p) => (
              <button key={p.slug} type="button" className="album-slot" hidden aria-label={`Return ${p.title} to its slot`} />
            ))}
          </div>
          <button type="button" className="inspect-surface" hidden aria-label="Turn the album, or tap to open" />
        </section>

        <div className="footline">
          <button type="button" data-prev="" aria-label="Previous project">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14 6-6 6 6 6" /></svg>
          </button>
          <div>
            <p data-hint="" />
            <span data-detail="" />
            <a data-repo="" hidden target="_blank" rel="noopener noreferrer" />
          </div>
          <button type="button" data-next="" aria-label="Next project">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m10 6 6 6-6 6" /></svg>
          </button>
        </div>
      </section>

      <section
        className="project-view"
        role="dialog"
        aria-modal="true"
        aria-label={active?.title ?? "Project"}
        hidden
        style={{ "--disc": active?.disc } as CSSProperties}
      >
        <div className="project-scroll">
          {active && (
            <Reader
              project={active}
              index={reader!}
              total={projects.length}
              next={projects[nextIndex]}
              nextIndex={nextIndex}
              onBack={back}
              onNext={next}
              onMenu={menu}
            />
          )}
        </div>
        <div className="portal-wash" aria-hidden="true" />
      </section>

      {/* Plain list for assistive tech and crawlers. */}
      <ul className="sr-only">
        {projects.map((p) => (
          <li key={p.slug}><a href={p.repo}>{p.title}</a>: {p.summary}</li>
        ))}
      </ul>
    </main>
  );
}
