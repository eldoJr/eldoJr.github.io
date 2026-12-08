import type { Metadata } from "next";
import { AboutFragments } from "../../components/about/AboutFragments";
import "./about.css";
import "./collection.css";

export const metadata: Metadata = {
  title: "About — StudioBench",
  description: "Eldo António Macuácua: UI/UX designer and iOS, Android, web and app developer, from Inhambane, Mozambique, studying at Parul University in Vadodara, India.",
};

export default function AboutPage() {
  return <AboutFragments />;
}
