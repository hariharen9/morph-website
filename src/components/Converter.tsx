import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { outline, regionPath } from "@/lib/edges";
import {
  kindId,
  list,
  names,
  paint,
  plan,
  sampleFile,
  stats,
  suggested,
  type Routes,
} from "@/lib/morph";
import { CopyIcon, useCopy } from "./Copy";
import { Fit } from "./Fit";
import { Picker } from "./Picker";

export type Pair = { from: string; to: string };

const SHUFFLE: Pair[] = [
  { from: "mp4", to: "srt" },
  { from: "url", to: "mp4" },
  { from: "docx", to: "epub" },
  { from: "heic", to: "pdf" },
  { from: "csv", to: "sqlite" },
  { from: "ipynb", to: "html" },
  { from: "obj", to: "png" },
  { from: "txt", to: "mp3" },
  { from: "mov", to: "gif" },
  { from: "ics", to: "xlsx" },
  { from: "ttf", to: "woff2" },
  { from: "pdf", to: "xlsx" },
];

const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Paints the target's half of the screen and moves the edge between shapes. */
function useSeam(pair: Pair) {
  const stage = useRef<HTMLDivElement>(null);
  const far = useRef<HTMLDivElement>(null);
  const path = useRef<SVGPathElement>(null);
  const shown = useRef<number[]>([]);

  useLayoutEffect(() => {
    let frame = 0;
    let drawn = "";
    const measure = () => {
      const area = stage.current!.getBoundingClientRect();
      const cell = far.current!.getBoundingClientRect();
      return [area.width, area.height, cell.left - area.left, cell.top - area.top].join();
    };
    const draw = (animate: boolean) => {
      cancelAnimationFrame(frame);
      drawn = measure();
      const area = stage.current!.getBoundingClientRect();
      const cell = far.current!.getBoundingClientRect();
      const vertical = cell.left - area.left > 40;
      const shape = {
        vertical,
        at: vertical ? cell.left - area.left : cell.top - area.top,
        width: area.width,
        height: area.height,
        depth: vertical ? 20 : 11,
      };
      const goal = outline(kindId(pair.from), kindId(pair.to), vertical ? area.height : area.width);
      const start = goal.map((_, i) => shown.current[i] ?? 0);
      const began = performance.now();
      const tick = (now: number) => {
        const t = animate ? Math.min(1, (now - began) / 700) : 1;
        const ease = 1 - Math.pow(1 - t, 4);
        shown.current = goal.map((g, i) => start[i] + (g - start[i]) * ease);
        path.current?.setAttribute("d", regionPath(shown.current, shape));
        if (t < 1) frame = requestAnimationFrame(tick);
      };
      tick(began);
    };
    draw(!calm());
    // Fonts arriving late move the halves, so redraw whenever the layout is not the one last drawn.
    const observer = new ResizeObserver(() => {
      if (measure() !== drawn) draw(false);
    });
    observer.observe(stage.current!);
    observer.observe(far.current!);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
    };
  }, [pair.from, pair.to]);

  return { stage, far, path };
}

export function Converter({
  pair,
  onChange,
  routes,
}: {
  pair: Pair;
  onChange: (pair: Pair) => void;
  routes: Routes | null;
}) {
  const [open, setOpen] = useState<"from" | "to" | null>(null);
  const { stage, far, path } = useSeam(pair);
  const { copied, copy } = useCopy();
  const buttons = { from: useRef<HTMLButtonElement>(null), to: useRef<HTMLButtonElement>(null) };

  const source = paint(pair.from);
  const target = paint(pair.to);
  const same = kindId(pair.from) === kindId(pair.to);
  const command = `morph ${sampleFile(pair.from, pair.to)} ${pair.to}`;
  const route = routes && plan(routes, pair.from, pair.to);

  const close = useCallback(() => setOpen(null), []);
  const canStart = useCallback((f: string) => !routes || f in routes.routes, [routes]);
  const canReach = useCallback(
    (f: string) => !!routes && f in (routes.routes[pair.from] ?? {}),
    [routes, pair.from],
  );

  const pick = (side: "from" | "to", format: string) => {
    const next = { ...pair, [side]: format };
    const reach = routes?.routes[next.from];
    if (reach && !(next.to in reach)) next.to = suggested[next.from]?.[0] ?? Object.keys(reach)[0];
    onChange(next);
    setOpen(null);
    buttons[side].current?.focus();
  };

  const shuffle = () => {
    const i = SHUFFLE.findIndex((p) => p.from === pair.from && p.to === pair.to);
    onChange(SHUFFLE[(i + 1) % SHUFFLE.length]);
  };

  useEffect(() => {
    const root = document.documentElement.style;
    root.setProperty("--nav-from", source.ink);
    root.setProperty("--nav-to", target.ink);
  }, [source.ink, target.ink]);

  const word = (side: "from" | "to") => (
    <div className="word">
      <button
        ref={buttons[side]}
        type="button"
        className="word-button"
        aria-haspopup="dialog"
        aria-expanded={open === side}
        aria-label={`Convert ${side} ${pair[side]}, ${names[pair[side]]}. Change format`}
        onClick={() => setOpen(open === side ? null : side)}
      >
        <Fit text={pair[side]} />
        <span className="word-label">
          <span>{names[pair[side]]}</span>
          <span className="word-change">
            Change
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden>
              <path d="M2 4l4 4 4-4" stroke="currentColor" strokeWidth="1.8" />
            </svg>
          </span>
        </span>
      </button>
    </div>
  );

  return (
    <section className="converter" id="top" style={{ background: source.base }}>
      <div
        className="stage"
        ref={stage}
        style={
          {
            "--from-ink": source.ink,
            "--to-ink": target.ink,
          } as React.CSSProperties
        }
      >
        <svg className="seam" aria-hidden>
          <path ref={path} style={{ fill: same ? target.alt : target.base }} />
        </svg>
        <div className="side side-from">
          <h1>Turn almost any file into any other.</h1>
          {word("from")}
          {open === "from" && (
            <Picker
              title="Choose the file you have"
              value={pair.from}
              allowed={canStart}
              onPick={(f) => pick("from", f)}
              onClose={close}
            />
          )}
        </div>
        <div className="side side-to" ref={far}>
          <p className="intro">
            morph is a free command-line converter for {stats.formats} formats. Say what you have
            and what you want. It works out the rest, on your own computer.
          </p>
          {word("to")}
          {open === "to" && (
            <Picker
              title={`Choose what ${pair.from} should become`}
              value={pair.to}
              allowed={canReach}
              suggested={suggested[pair.from]}
              onPick={(f) => pick("to", f)}
              onClose={close}
            />
          )}
        </div>
      </div>
      <div className="result">
        <div className="result-command">
          <button
            type="button"
            className="result-copy"
            onClick={() => copy(command)}
            aria-label={`Copy command: ${command}`}
          >
            <code>{command}</code>
            <CopyIcon done={!!copied} />
          </button>
          <p aria-live="polite">
            {copied ? (
              "Copied."
            ) : route ? (
              <>
                {route.quality[0].toUpperCase() + route.quality.slice(1)}. Uses {list(route.tools)}
                {route.steps.length > 0 && <>, by way of {list(route.steps)}</>}.
                {route.fallbacks.length > 0 && (
                  <> Can also use {list(route.fallbacks.slice(0, 3), "or")}.</>
                )}
              </>
            ) : (
              "Looking up the route."
            )}
          </p>
        </div>
        <div className="result-actions">
          <button type="button" className="button button-quiet" onClick={shuffle}>
            Another example
          </button>
          <a className="button" href="#install">
            Install morph
          </a>
        </div>
      </div>
    </section>
  );
}
