import { useEffect, useState } from "react";
import { Converter, type Pair } from "@/components/Converter";
import {
  Apps,
  Combine,
  Extend,
  Footer,
  Formats,
  Honest,
  Install,
  Jobs,
  Nav,
} from "@/components/Sections";
import { loadRoutes, type Routes } from "@/lib/morph";

export default function App() {
  const [routes, setRoutes] = useState<Routes | null>(null);
  const [pair, setPair] = useState<Pair>({ from: "pdf", to: "xlsx" });

  useEffect(() => {
    loadRoutes().then(setRoutes, () => undefined);
  }, []);

  const open = (next: Pair) => {
    setPair(next);
    document.getElementById("top")?.scrollIntoView();
  };

  return (
    <>
      <a className="skip" href="#main">
        Skip to content
      </a>
      <Nav />
      <main id="main">
        <Converter pair={pair} onChange={setPair} routes={routes} />
        <Jobs />
        <Combine />
        <Formats routes={routes} onOpen={open} />
        <Honest />
        <Apps />
        <Install />
        <Extend />
      </main>
      <Footer />
    </>
  );
}
