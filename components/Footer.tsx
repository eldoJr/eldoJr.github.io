import { BrandMark } from "./BrandMark";
import { site } from "../lib/site";

export function Footer() {
  return (
    <footer className="grid gap-8 border-t border-line px-5 py-8 sm:grid-cols-3 sm:items-end sm:px-10">
      <BrandMark />
      <p className="label text-muted sm:text-center">{site.coords}<br />{site.location}</p>
      <p className="label text-muted sm:text-right">© {new Date().getFullYear()} {site.name}</p>
    </footer>
  );
}
