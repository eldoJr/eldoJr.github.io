/**
 * About page cards. Facts come from eldojr.com (src/data/site.ts); keep them in sync there.
 */
export type AboutCard = {
  slug: string; // used as the URL hash when the card is open
  title: string; // caption under the card and reader heading
  label: string; // small print at the top of the card
  lines: string[]; // big type on the card
  aside: string; // card footer and reader kicker
  intro: string; // serif lead in the reader
  paragraphs: string[];
};

export const person = {
  name: "Eldo António Macuácua",
  short: "Eldo Jr.",
  location: "Vadodara, India",
  origin: "Inhambane, Mozambique",
  email: "eldomacuacua@gmail.com",
  github: "https://github.com/eldoJr",
  linkedin: "https://www.linkedin.com/in/eldomacuacua/",
  leetcode: "https://leetcode.com/u/elldojr/",
  resume: "https://drive.google.com/file/d/1a8KZS2_ce86hEaxNKv514pJpKOz-0l8D/view",
  university: { name: "Parul University", href: "https://paruluniversity.ac.in/", degree: "B.Tech IT & Engineering, 2024–2028" },
};

export const aboutCards: AboutCard[] = [
  {
    slug: "profile",
    title: "Eldo Jr.",
    label: "PROFILE",
    lines: ["Eldo", "Jr."],
    aside: "VADODARA / INDIA",
    intro: "A UI/UX designer and iOS, Android, web and app developer who designs and builds digital products end to end.",
    paragraphs: [
      "I’m Eldo António Macuácua, from Inhambane, a province in Mozambique fondly called the “Terra de Boa Gente”.",
      "I work at the intersection of creativity and technology. From concept to code, I bring ideas to life with meticulous attention to detail.",
    ],
  },
  {
    slug: "approach",
    title: "Approach",
    label: "A WAY OF WORKING",
    lines: ["Every detail", "is", "intentional."],
    aside: "CRAFT → MOTION → INTERACTION",
    intro: "Every detail is intentional, and intelligence is built in.",
    paragraphs: [
      "I design and develop digital experiences with a focus on craft, motion and interaction.",
      "The aim is an interface where nothing is accidental: layout, hierarchy and movement working together, and the smart parts of a product feeling natural to use.",
    ],
  },
  {
    slug: "full-stack",
    title: "Full stack",
    label: "FRONT TO BACK",
    lines: ["FULL", "STACK"],
    aside: "IOS / ANDROID / WEB",
    intro: "iOS, Android and web apps, built full stack.",
    paragraphs: [
      "The design ships exactly as intended on every screen, because the same hands build the interface, the API behind it and the data it runs on.",
      "React, Next.js, TypeScript and Tailwind on the front; Node.js, Express, FastAPI, PostgreSQL, MongoDB and Prisma behind it.",
    ],
  },
  {
    slug: "places",
    title: "Two places",
    label: "ONE PATH",
    lines: ["INHAMBANE", "to", "VADODARA"],
    aside: "MOZAMBIQUE / INDIA",
    intro: "From Mozambique to India, studying and building at the same time.",
    paragraphs: [
      "I am currently undertaking my Bachelor’s degree in Information Technology and Engineering (2024–2028) at Parul University, in Vadodara, India.",
      "Coursework and shipping run side by side: the projects here were built alongside the degree.",
    ],
  },
  {
    slug: "information",
    title: "Information",
    label: "LET’S TALK.",
    lines: ["IN", "FO."],
    aside: "FREELANCE / COLLABORATION",
    intro: "A starting point for a conversation.",
    paragraphs: [
      "UI/UX design, web and app development, and AI integration. I’d love to hear what you’re building and explore how I could contribute.",
    ],
  },
  {
    slug: "away",
    title: "Away from the screen",
    label: "OFF THE SCREEN",
    lines: ["Football,", "chess &", "hackathons."],
    aside: "PLAY / READ / BUILD",
    intro: "Away from the screen you’ll find me playing football, reading, at a chess board or at a hackathon.",
    paragraphs: [
      "Chess shows up in the work too: DeepChess, on the Work page, is a chess app with a coach grounded in real engine output.",
      "Problem solving continues on LeetCode, as @elldojr.",
    ],
  },
];
