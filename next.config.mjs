/** @type {import('next').NextConfig} */
export default {
  reactStrictMode: true,
  // Static export for GitHub Pages (eldoJr.github.io): `next build` writes the site to out/.
  output: "export",
  images: { unoptimized: true },
  // /work/index.html instead of work.html: public/work/ (images) would otherwise shadow the page on Pages.
  trailingSlash: true,
  // Lets a verification build run beside `next dev` without sharing .next
  distDir: process.env.NEXT_DIST_DIR || ".next",
};
