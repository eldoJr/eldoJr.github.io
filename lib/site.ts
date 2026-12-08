export const site = {
  name: "StudioBench",
  tagline: "Full-stack portfolio platform",
  location: "Remote / Worldwide",
  coords: "25.0330° N / 121.5654° E",
  email: "hello@studiobench.dev",
  nav: [
    { href: "/", label: "HOME", note: "Introduction" },
    { href: "/work", label: "WORK", note: "Selected projects" },
    { href: "/about", label: "ABOUT", note: "The practice" },
    { href: "/contact", label: "CONTACT", note: "Start a conversation" },
  ],
  disciplines: ["Web apps", "CMS-driven galleries", "APIs", "Design systems", "Lead capture"],
  signature: "STUDIOBENCH\nFULL-STACK DEVELOPMENT",
  /** One line per headline phrase; the poster shows the line for the phrase parked in it. */
  posterCopy: [
    "An independent full-stack practice. Building portfolios, galleries and the systems behind them.",
    "Interfaces, content models and APIs. Considering how things are structured, found and used.",
    "A product to rethink. A system to shape. Each project begins with a conversation.",
    "Code, content and type. Exploring how things are built, read and used.",
    "Design and engineering. Exploring rhythm, performance and the space between.",
    "From the scale of a system to the detail of a pixel. Engineering and design, in conversation.",
  ],
} as const;
