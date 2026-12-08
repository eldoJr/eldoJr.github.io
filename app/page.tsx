import { Hero } from "../components/Hero";
import { Poster } from "../components/Poster";
import { HomeMotion } from "../components/HomeMotion";
import { Invitation } from "../components/Invitation";
import { Footer } from "../components/Footer";

export default function Home() {
  return (
    <>
      <main id="main">
        <HomeMotion>
          <Hero />
          <Poster />
        </HomeMotion>
        <Invitation />
      </main>
      <Footer />
    </>
  );
}
