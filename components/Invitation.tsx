"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { DecodeText } from "./DecodeText";

export function Invitation() {
  const body = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [recall, setRecall] = useState(false);

  // The full stop only starts wandering once the block is on screen.
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { threshold: 0.2 });
    io.observe(body.current!);
    return () => io.disconnect();
  }, []);

  return (
    <section className="invite" aria-label="Contact">
      <div ref={body} className="invite-body" data-visible={visible}>
        <p className="invite-lede">
          <DecodeText text="For commissions, collaborations and technical enquiries." />
        </p>
        <Link
          href="/contact"
          className="invite-link"
          onMouseEnter={() => setRecall(true)}
          onFocus={() => setRecall(true)}
        >
          <span className="invite-address">
            <span><DecodeText text="Have a product in mind?" duration={550} /></span>
            <span>
              <DecodeText text="Let’s build it well" duration={550} />
              <span
                className="invite-stop"
                data-recall={recall}
                aria-hidden="true"
                onAnimationEnd={(e) => e.animationName === "stop-recall" && setRecall(false)}
              >
                .
              </span>
            </span>
          </span>
        </Link>
      </div>
    </section>
  );
}
