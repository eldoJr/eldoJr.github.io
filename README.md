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
```

| Script | What it does |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run build` | Make a production build |
| `npm start` | Serve the production build |
| `npm run lint` | Type-check with `tsc --noEmit` |

## Contact form and spam protection

The form posts JSON to `app/api/contact/route.ts`. The route checks, in order:

1. **Content type and size**: the request must be `application/json` and at most 20 KB.
2. **Rate limit**: at most 5 requests per 10 minutes per IP. The limit is kept in memory, so it resets on restart and isn't shared between instances.
3. **Honeypot and fill time**: if the hidden `botcheck` field is filled, or the form was sent less than 3 seconds after loading, the route returns a fake success and delivers nothing.
4. **Validation**: the same rules as the browser (`lib/contact.ts`). Bad input gets a 422 with one error per field.
5. **reCAPTCHA v3**: the token must be for the `contact` action and score at least `RECAPTCHA_MIN_SCORE`.
6. **Delivery**: the note goes to your inbox through [Web3Forms](https://web3forms.com).

Environment variables (see `.env.example`):

| Variable | Used for |
| --- | --- |
| `NEXT_PUBLIC_RECAPTCHA_SITE_KEY` | The reCAPTCHA v3 site key, loaded in the browser |
| `RECAPTCHA_SECRET_KEY` | Checking the reCAPTCHA token on the server |
| `RECAPTCHA_MIN_SCORE` | Lowest score that passes (default `0.5`) |
| `WEB3FORMS_ACCESS_KEY` | Sending the note to your inbox |

If the keys are missing, `npm run dev` skips reCAPTCHA and prints the note in the server log. A production build refuses notes until the keys are set.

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
app/          pages (/, /work, /about, /contact), the API route, global and page CSS, icons
components/   header and menu, hero, decode text, work shelf and reader, about cards, contact
lib/          content, animation timing (train, menu), the collection engine, the three.js museum
public/       project images, the portrait, icons
```

## Credits

The layout and motion are modelled on [Edison Fang Workshop](https://edisonfangworkshop.com/). All content, the brand and the logo belong to StudioBench and Eldo Jr.
