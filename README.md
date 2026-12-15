# StudioBench

> The full-stack developer portfolio of Eldo Jr.: selected work, a short story about me, a 3D collection room and a contact form with spam protection.

![Home: the “Let’s build it well.” headline](docs/screenshots/home.png)

| Work | About |
| --- | --- |
| ![Work: project albums on a shelf](docs/screenshots/work.png) | ![About: cards on a turning sphere](docs/screenshots/about.png) |

![Contact: the letter form](docs/screenshots/contact.png)

## Pages

- **Home**: a headline that runs along a track on a canvas, linked to a poster section and an invitation to get in touch.
- **Work** (`/work`): seven projects shown as album sleeves on a shelf. Picking one spins the disc and opens a case study. Each case study links to the next project, and the browser Back button works.
- **About** (`/about`): printed cards on a sphere that you can drag to turn. Each card opens a full-screen reader and has its own URL hash (for example `/about#away`). The **Collection** card opens a three.js gallery room with the projects on the walls.
- **Contact** (`/contact`): a short chat that turns into a letter. You pick a topic, write a note, sign it and leave a reply address, and a receipt confirms delivery.
- **Menu and theme**: a full-screen menu with animated links, and an Auto/Light/Dark theme switch built on CSS variables and `light-dark()`.

## Stack

Next.js 14 (App Router), React 18, TypeScript 5, Tailwind CSS 3, three.js. There are no UI or animation libraries: the motion is written with canvas, the Web Animations API and CSS.

## Getting started

```bash
npm install
cp .env.example .env.local   # optional in development
npm run dev                  # http://localhost:3000
npm run build                # static site in out/
```

| Script | What it does |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run build` | Export the static site to `out/` |
| `npx serve out` | Preview the exported site locally |
| `npm run lint` | Type-check with `tsc --noEmit` |

## Contact form and spam protection

The site is a static export, so there is no server of its own. The browser sends the note straight to [Web3Forms](https://web3forms.com) (`lib/sendNote.ts`), with these checks first:

1. **Honeypot and fill time**: if the hidden `botcheck` field is filled, or the form was sent less than 3 seconds after loading, the form shows a fake success and sends nothing.
2. **Validation**: the rules in `lib/contact.ts`, with one error per field.
3. **Courtesy rate limit**: at most 5 notes per 10 minutes from one browser. Web3Forms applies its own limits and spam filter on its server.
4. **reCAPTCHA v3 (optional)**: the token goes to Web3Forms as `recaptcha_response`, and Web3Forms checks it with the secret key saved in its dashboard. This needs a Web3Forms Pro plan.

| Variable | Used for |
| --- | --- |
| `NEXT_PUBLIC_WEB3FORMS_ACCESS_KEY` | Sending notes to your inbox. Web3Forms keys are meant to be public. |
| `NEXT_PUBLIC_RECAPTCHA_SITE_KEY` | Optional reCAPTCHA v3 site key |

Without the access key, `npm run dev` prints notes in the browser console, and the live site shows "The contact form isn’t configured yet."

## Deploying to GitHub Pages (eldoJr.github.io)

`next.config.mjs` sets `output: "export"` and `trailingSlash: true`, so `npm run build` writes a static site to `out/` (pages are `work/index.html` and so on). `.github/workflows/deploy.yml` builds and publishes it on every push to `main`.

1. The repository must be named **`eldoJr.github.io`** for the site to live at `https://eldojr.github.io/`. Rename this repo in **Settings → General**, or push it to a new repo with that name.
2. In **Settings → Pages**, set **Source** to **GitHub Actions**.
3. In **Settings → Secrets and variables → Actions**, add `WEB3FORMS_ACCESS_KEY` and, if you use it, `RECAPTCHA_SITE_KEY`.
4. Push to `main`, or run the workflow by hand from the **Actions** tab.

If you register reCAPTCHA, add `eldojr.github.io` to its allowed domains. If you keep the repo name `studiobench` instead, the site would be served from `/studiobench/` and needs a `basePath`.

## Content

| What | Where |
| --- | --- |
| Projects (titles, case studies, covers) | `lib/projects.ts`, images in `public/work/<slug>/` |
| About cards and personal details | `lib/about.ts` |
| Site text, navigation, disciplines | `lib/site.ts` |
| Contact text and validation rules | `lib/contact.ts` |

The project data has the same shape as a Sanity schema, so it can move to [Sanity](https://www.sanity.io) later without changing the components. Sanity isn't connected yet.

## Brand

The logo is an extruded “E” drawn in SVG (`components/BrandMark.tsx`), and it uses the page's text colour. The browser icons are `app/icon.svg` (switches with light and dark mode), `app/apple-icon.png` and the PNGs in `public/icons/`, all listed in `app/manifest.ts`.

## Project layout

```
app/          pages (/, /work, /about, /contact), global and page CSS, icons
components/   header and menu, hero, decode text, work shelf and reader, about cards, contact
lib/          content, animation timing (train, menu), the collection engine, the three.js museum
public/       project images, the portrait, icons
```

## Credits

The layout and motion are modelled on [Edison Fang Workshop](https://edisonfangworkshop.com/). All content, the brand and the logo belong to StudioBench and Eldo Jr.
