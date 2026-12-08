"use client";

import { useEffect, useState } from "react";
import { ChatIntro } from "./ChatIntro";
import { Letter } from "./Letter";
import { DecodeText } from "../DecodeText";
import { BrandMark } from "../BrandMark";
import { copy } from "../../lib/contact";
import { person } from "../../lib/about";

const SEEN = "sb-contact-conversation-seen";

/** Contact: an opening chat that becomes the letter, the letter itself, and a direct email footer. */
export function ContactPage() {
  // "checking" covers the first paint so the page never flashes before the intro decides.
  const [entry, setEntry] = useState<"checking" | "chat" | "brief" | "none">("checking");

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return setEntry("none");
    let seen = false;
    try { seen = sessionStorage.getItem(SEEN) === "true"; } catch {}
    setEntry(seen ? "brief" : "chat");
  }, []);

  const finish = () => {
    try { sessionStorage.setItem(SEEN, "true"); } catch {}
    setEntry("none");
  };

  const [local, domain] = person.email.split("@");
  return (
    <main id="main" className="contact-page" data-chat-entry={entry === "chat" || entry === "brief"}>
      {entry === "checking" && <div className="chat-arrival" aria-hidden="true" />}
      {(entry === "chat" || entry === "brief") && <ChatIntro brief={entry === "brief"} onComplete={finish} />}

      <section className="contact-intro" aria-labelledby="contact-title">
        <div className="intro-label">
          <p><DecodeText text={copy.eyebrow} duration={850} /></p>
          <span><DecodeText text={copy.aside} duration={850} /></span>
        </div>
        <div className="intro-body">
          <h1 id="contact-title"><DecodeText text={copy.title} duration={1350} /></h1>
          <p><DecodeText text={copy.intro} duration={850} /></p>
        </div>
      </section>

      <Letter />

      <footer className="contact-footer">
        <p><DecodeText text={copy.direct} duration={850} /></p>
        <a href={`mailto:${person.email}`}>
          <span className="email-address"><span>{local}@</span><wbr /><span>{domain}</span></span>
        </a>
        <div>
          <BrandMark />
          <p><DecodeText text={person.location} duration={850} /></p>
          <p>© {new Date().getFullYear()}</p>
        </div>
      </footer>
    </main>
  );
}
