"use client";

import { useEffect, useState } from "react";

type Choice = "light dark" | "light" | "dark";
const KEY = "color-scheme";
const OPTIONS: { value: Choice; label: string }[] = [
  { value: "light dark", label: "Auto" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

const meta = () => document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]')!;

/**
 * Three-state colour scheme control (Auto follows the system). Lives in the menu footer,
 * which is a deliberate settings surface. The stored value is applied before paint by the
 * inline script in the root layout.
 */
export function ThemeSwitch() {
  const [choice, setChoice] = useState<Choice>("light dark");

  useEffect(() => {
    setChoice((meta().content as Choice) || "light dark");
    const sync = (e: StorageEvent) => {
      if (e.key !== KEY) return;
      const v = (e.newValue as Choice) || "light dark";
      meta().content = v;
      setChoice(v);
    };
    addEventListener("storage", sync);
    return () => removeEventListener("storage", sync);
  }, []);

  const pick = (v: Choice) => {
    try {
      if (v === "light dark") localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, v);
    } catch {}
    meta().content = v;
    setChoice(v);
  };

  return (
    <div className="menu-theme" role="group" aria-label="Colour scheme">
      <span className="menu-theme-label" aria-hidden="true">THEME</span>
      {OPTIONS.map((o, i) => (
        <span key={o.value} style={{ display: "contents" }}>
          {i > 0 && <span aria-hidden="true">/</span>}
          <button type="button" aria-pressed={choice === o.value} onClick={() => pick(o.value)}>
            {o.label}
          </button>
        </span>
      ))}
    </div>
  );
}
