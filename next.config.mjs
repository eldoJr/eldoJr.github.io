/** @type {import('next').NextConfig} */
export default {
  reactStrictMode: true,
  // Lets a verification build run beside `next dev` without sharing .next
  distDir: process.env.NEXT_DIST_DIR || ".next",
};
