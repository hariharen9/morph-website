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

type ReelItem = Pair & { line: string };

const REEL: ReelItem[] = [
  { from: "pdf", to: "xlsx", line: "Pull tables out of stubborn reports." },
  { from: "mp4", to: "srt", line: "Caption any video, even with no subtitles." },
  { from: "url", to: "mp4", line: "Save a video straight from its link." },
  { from: "heic", to: "pdf", line: "Turn iPhone photos into crisp documents." },
  { from: "obj", to: "png", line: "Render a 3D model without opening Blender." },
  { from: "txt", to: "mp3", line: "Listen to your notes instead of reading." },
  { from: "mov", to: "gif", line: "Make a screen recording anyone can preview." },
  { from: "csv", to: "sqlite", line: "Query a flat spreadsheet like a real database." },
  { from: "docx", to: "epub", line: "Send a draft straight to your e-reader." },
  { from: "ipynb", to: "html", line: "Share a notebook with no Python required." },
  { from: "ttf", to: "woff2", line: "Shrink a font so the web loads fast." },
  { from: "ics", to: "xlsx", line: "Turn a calendar file into a spreadsheet." },
];

const CYCLE_MS = 4800;
const SEAM_STEP = 1;

const calm = () =>
  typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * Drives the living stage on-demand (0% idle CPU/GPU):
 * - crisp, non-scrolling category seam outlines (no sub-pixel staircase crawl)
 * - smooth morph + gentle ripple when formats change
 * - elastic mouse-reactive bend and split shift along the seam
 * - subtle optical weight & parallax CSS variables on both format words
 */
function useLivingStage(pair: Pair, pickerOpen: boolean) {
  const stageRef = useRef<HTMLDivElement>(null);
  const farRef = useRef<HTMLDivElement>(null);
  const pathRef = useRef<SVGPathElement>(null);
  const swapRef = useRef<HTMLButtonElement>(null);
  const wakeRef = useRef<() => void>(() => undefined);

  const pairRef = useRef(pair);
  const pickerRef = useRef(pickerOpen);
  pairRef.current = pair;
  pickerRef.current = pickerOpen;

  const animRef = useRef({
    // Layout cache
    w: 1,
    h: 1,
    baseAt: 0,
    vertical: true,
    // Outline cache (recomputed only on layout/format change)
    cacheKey: "",
    startOutline: [] as number[],
    goalOutline: [] as number[],
    // Outline morphing
    prevFrom: kindId(pair.from),
    prevTo: kindId(pair.to),
    morphStart: 0,
    morphProgress: 1,
    pulseStart: -99999,
    lastTime: 0,
    // Pointer target & smoothed state (normalized 0..1)
    ptrActive: 0,
    ptrX: 0.5,
    ptrY: 0.5,
    sx: 0.5,
    sy: 0.5,
    sa: 0,
    bulge: 0,
    splitShift: 0,
    swapHovered: false,
    inView: true,
  });

  const nudgePulse = useCallback(() => {
    animRef.current.pulseStart = performance.now();
    wakeRef.current();
  }, []);

  const setSwapHovered = useCallback((hovered: boolean) => {
    animRef.current.swapHovered = hovered;
    wakeRef.current();
  }, []);

  // Track format changes synchronously before paint to trigger outline morph & ripple
  useLayoutEffect(() => {
    const a = animRef.current;
    const nextFrom = kindId(pair.from);
    const nextTo = kindId(pair.to);
    const now = performance.now();
    if (a.prevFrom !== nextFrom || a.prevTo !== nextTo) {
      a.morphStart = now;
      a.morphProgress = 0;
      a.pulseStart = now;
      a.cacheKey = "";
      wakeRef.current();
    }
    return () => {
      a.prevFrom = nextFrom;
      a.prevTo = nextTo;
    };
  }, [pair.from, pair.to]);

  // Relax seam when picker opens/closes
  useEffect(() => {
    wakeRef.current();
  }, [pickerOpen]);

  useLayoutEffect(() => {
    const stage = stageRef.current;
    const far = farRef.current;
    const path = pathRef.current;
    if (!stage || !far || !path) return;

    const a = animRef.current;
    const reduced = calm();
    let frame = 0;
    let running = false;

    const measure = () => {
      const area = stage.getBoundingClientRect();
      const cell = far.getBoundingClientRect();
      a.w = Math.max(1, area.width);
      a.h = Math.max(1, area.height);
      a.vertical = cell.left - area.left > 40;
      a.baseAt = a.vertical ? cell.left - area.left : cell.top - area.top;
      a.cacheKey = "";
    };

    const ensureOutlines = (curFrom: string, curTo: string, length: number) => {
      const key = `${a.prevFrom}|${a.prevTo}|${curFrom}|${curTo}|${Math.round(length)}`;
      if (a.cacheKey !== key) {
        a.cacheKey = key;
        a.goalOutline = outline(curFrom, curTo, length, SEAM_STEP);
        a.startOutline =
          a.prevFrom === curFrom && a.prevTo === curTo
            ? a.goalOutline
            : outline(a.prevFrom, a.prevTo, length, SEAM_STEP);
      }
    };

    const drawFrame = (now: number): boolean => {
      const dt = a.lastTime ? Math.min(0.05, (now - a.lastTime) / 1000) : 0.016;
      a.lastTime = now;

      const curFrom = kindId(pairRef.current.from);
      const curTo = kindId(pairRef.current.to);
      const active = pickerRef.current || reduced ? 0 : a.ptrActive;
      const damp = 1 - Math.exp(-dt * 11);
      const slowDamp = 1 - Math.exp(-dt * 7);

      a.sa = lerp(a.sa, active, damp);
      a.sx = lerp(a.sx, a.ptrX, damp);
      a.sy = lerp(a.sy, a.ptrY, damp);

      const length = a.vertical ? a.h : a.w;
      const depth = a.vertical ? 20 : 11;
      ensureOutlines(curFrom, curTo, length);

      // Gentle split lean so the hovered side breathes open
      const targetShift = a.vertical
        ? (a.sx - 0.5) * -Math.min(44, a.w * 0.04) * a.sa
        : (a.sy - 0.5) * -12 * a.sa;
      a.splitShift = lerp(a.splitShift, targetShift, slowDamp);

      // Smooth elastic bulge toward cursor along the seam
      const ptrAlong = a.vertical ? a.sy * a.h : a.sx * a.w;
      const ptrAcross = a.vertical ? a.sx * a.w : a.sy * a.h;
      const seamAt = a.baseAt + a.splitShift;
      const distFromSeam = ptrAcross - seamAt;
      const proximity = Math.exp(-(distFromSeam * distFromSeam) / (2 * 240 * 240));
      const hoverScale = a.swapHovered ? 0.25 : 1;
      const maxBulge = a.vertical ? 38 : 18;
      const targetBulge =
        clamp(distFromSeam * 0.36, -maxBulge, maxBulge) * proximity * a.sa * hoverScale;
      a.bulge = lerp(a.bulge, targetBulge, damp);

      // Travelling ripple pulse on format swap / button click
      let pulse = 0;
      let pulseAt = 0;
      let pulsing = false;
      if (!reduced) {
        const pulseAge = (now - a.pulseStart) / 680;
        if (pulseAge >= 0 && pulseAge < 1) {
          pulsing = true;
          pulse = (1 - pulseAge) * (1 - pulseAge) * (a.vertical ? 22 : 12);
          pulseAt = pulseAge * length;
        }
      }

      // Outline morph between old and new category shapes
      let points = a.goalOutline;
      let morphing = false;
      if (!reduced && a.morphProgress < 1) {
        morphing = true;
        const t = clamp((now - a.morphStart) / 620, 0, 1);
        a.morphProgress = t;
        const ease = 1 - Math.pow(1 - t, 4);
        points = a.goalOutline.map(
          (g, i) => (a.startOutline[i] ?? g) + (g - (a.startOutline[i] ?? g)) * ease,
        );
        if (t >= 1) {
          a.prevFrom = curFrom;
          a.prevTo = curTo;
          a.startOutline = a.goalOutline;
          morphing = false;
        }
      }

      const spread = a.vertical ? Math.max(130, a.h * 0.26) : Math.max(120, a.w * 0.24);
      const d = regionPath(points, {
        vertical: a.vertical,
        at: seamAt,
        width: a.w,
        height: a.h,
        depth,
        step: SEAM_STEP,
        pointerAlong: ptrAlong,
        bulge: a.bulge,
        spread,
        pulse,
        pulseAt,
      });
      path.setAttribute("d", d);

      // Pin swap handle to the smooth curve (no tooth-step jitter)
      const swap = swapRef.current;
      if (swap) {
        const midAlong = length * 0.5;
        const dAlong = midAlong - ptrAlong;
        const midBulge = a.bulge * Math.exp(-(dAlong * dAlong) / (2 * spread * spread));
        const dPulse = midAlong - pulseAt;
        const midPulse =
          pulse * Math.sin(dPulse * 0.045) * Math.exp(-(dPulse * dPulse) / (2 * 140 * 140));
        const x = a.vertical ? seamAt + midBulge + midPulse : a.w * 0.5;
        const y = a.vertical ? a.h * 0.52 : seamAt + midBulge + midPulse;
        swap.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%)`;
      }

      // Update reactive CSS variables for spotlights, parallax & variable-font tension
      if (!reduced) {
        const fromFocus = clamp(1 - a.sx * 1.15, 0, 1) * a.sa;
        const toFocus = clamp((a.sx - 0.15) * 1.15, 0, 1) * a.sa;
        const st = stage.style;
        st.setProperty("--from-mx", `${(a.sx * 200).toFixed(1)}%`);
        st.setProperty("--from-my", `${(a.sy * 100).toFixed(1)}%`);
        st.setProperty("--to-mx", `${((a.sx - 0.5) * 200).toFixed(1)}%`);
        st.setProperty("--to-my", `${(a.sy * 100).toFixed(1)}%`);
        st.setProperty("--from-tx", `${((a.sx - 0.25) * 14 * a.sa).toFixed(2)}px`);
        st.setProperty("--from-ty", `${((a.sy - 0.5) * 10 * a.sa).toFixed(2)}px`);
        st.setProperty("--to-tx", `${((a.sx - 0.75) * 14 * a.sa).toFixed(2)}px`);
        st.setProperty("--to-ty", `${((a.sy - 0.5) * 10 * a.sa).toFixed(2)}px`);
        st.setProperty("--from-echo-x", `${((a.sx - 0.5) * -22 * a.sa).toFixed(2)}px`);
        st.setProperty("--from-echo-y", `${((a.sy - 0.5) * -16 * a.sa).toFixed(2)}px`);
        st.setProperty("--to-echo-x", `${((a.sx - 0.5) * -22 * a.sa).toFixed(2)}px`);
        st.setProperty("--to-echo-y", `${((a.sy - 0.5) * -16 * a.sa).toFixed(2)}px`);
        st.setProperty("--from-wght", `${Math.round(770 + fromFocus * 130)}`);
        st.setProperty("--to-wght", `${Math.round(770 + toFocus * 130)}`);
        st.setProperty("--spot-a", `${(0.14 * a.sa).toFixed(3)}`);
      }

      // Return true if more frames are needed to finish settling
      const settling =
        Math.abs(a.sa - active) > 0.004 ||
        Math.abs(a.sx - a.ptrX) > 0.001 ||
        Math.abs(a.sy - a.ptrY) > 0.001 ||
        Math.abs(a.bulge - targetBulge) > 0.05 ||
        Math.abs(a.splitShift - targetShift) > 0.05;

      return !reduced && (morphing || pulsing || settling);
    };

    const stop = () => {
      running = false;
      cancelAnimationFrame(frame);
    };

    const tick = (now: number) => {
      if (!running) return;
      const keepGoing = drawFrame(now);
      if (keepGoing && a.inView && !document.hidden) {
        frame = requestAnimationFrame(tick);
      } else {
        running = false;
      }
    };

    const wake = () => {
      if (reduced) {
        drawFrame(performance.now());
        return;
      }
      if (running || !a.inView || document.hidden) return;
      running = true;
      a.lastTime = 0;
      frame = requestAnimationFrame(tick);
    };

    wakeRef.current = wake;
    measure();
    drawFrame(performance.now());

    const ro = new ResizeObserver(() => {
      measure();
      drawFrame(performance.now());
    });
    ro.observe(stage);
    ro.observe(far);

    const io = new IntersectionObserver(
      ([entry]) => {
        a.inView = !!entry?.isIntersecting;
        if (a.inView) wake();
        else stop();
      },
      { threshold: 0.01 },
    );
    io.observe(stage);

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const rect = stage.getBoundingClientRect();
      a.ptrX = clamp((e.clientX - rect.left) / Math.max(1, rect.width), 0, 1);
      a.ptrY = clamp((e.clientY - rect.top) / Math.max(1, rect.height), 0, 1);
      a.ptrActive = 1;
      wake();
    };

    const onPointerLeave = () => {
      a.ptrActive = 0;
      wake();
    };

    const onVisibility = () => {
      if (document.hidden) stop();
      else if (a.inView) wake();
    };

    stage.addEventListener("pointermove", onPointerMove, { passive: true });
    stage.addEventListener("pointerleave", onPointerLeave, { passive: true });
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      stop();
      wakeRef.current = () => undefined;
      ro.disconnect();
      io.disconnect();
      stage.removeEventListener("pointermove", onPointerMove);
      stage.removeEventListener("pointerleave", onPointerLeave);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, []);

  return { stageRef, farRef, pathRef, swapRef, nudgePulse, setSwapHovered };
}

export function Converter({
  pair,
  onChange,
  routes,
  externalPick = 0,
}: {
  pair: Pair;
  onChange: (pair: Pair) => void;
  routes: Routes | null;
  externalPick?: number;
}) {
  const [open, setOpen] = useState<"from" | "to" | null>(null);
  const [playing, setPlaying] = useState(() => !calm());
  const [deckHovered, setDeckHovered] = useState(false);

  const progressRef = useRef<HTMLSpanElement>(null);
  const elapsedRef = useRef(0);
  const onChangeRef = useRef(onChange);
  const pairRef = useRef(pair);
  onChangeRef.current = onChange;
  pairRef.current = pair;

  const { stageRef, farRef, pathRef, swapRef, nudgePulse, setSwapHovered } = useLivingStage(
    pair,
    open !== null,
  );
  const { copied, copy } = useCopy();
  const buttons = { from: useRef<HTMLButtonElement>(null), to: useRef<HTMLButtonElement>(null) };

  const source = paint(pair.from);
  const target = paint(pair.to);
  const same = kindId(pair.from) === kindId(pair.to);
  const file = sampleFile(pair.from, pair.to);
  const command = `morph ${file} ${pair.to}`;
  const route = routes && plan(routes, pair.from, pair.to);
  const canReverse = !!routes?.routes[pair.to]?.[pair.from];

  const reelIndex = REEL.findIndex((item) => item.from === pair.from && item.to === pair.to);
  const activeReel = reelIndex >= 0 ? REEL[reelIndex] : null;
  const isCycling = playing && open === null && !deckHovered;

  // Pause auto-cycling when the user selects a pair from the Formats matrix below
  useEffect(() => {
    if (externalPick > 0) {
      setPlaying(false);
      elapsedRef.current = 0;
      if (progressRef.current) progressRef.current.style.transform = "scaleX(0)";
    }
  }, [externalPick]);

  // Reset countdown bar whenever the active pair changes
  useEffect(() => {
    elapsedRef.current = 0;
    if (progressRef.current) progressRef.current.style.transform = "scaleX(0)";
  }, [pair.from, pair.to]);

  // Synchronized auto-cycle clock + progress bar
  useEffect(() => {
    if (!isCycling) return;
    let raf = 0;
    let last = performance.now();

    const step = (now: number) => {
      const dt = Math.min(100, now - last);
      last = now;
      if (!document.hidden) {
        elapsedRef.current += dt;
        const pct = Math.min(1, elapsedRef.current / CYCLE_MS);
        if (progressRef.current) {
          progressRef.current.style.transform = `scaleX(${pct.toFixed(4)})`;
        }
        if (elapsedRef.current >= CYCLE_MS) {
          elapsedRef.current = 0;
          const idx = REEL.findIndex(
            (item) => item.from === pairRef.current.from && item.to === pairRef.current.to,
          );
          const next = REEL[(idx + 1) % REEL.length];
          onChangeRef.current({ from: next.from, to: next.to });
          return;
        }
      }
      raf = requestAnimationFrame(step);
    };

    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [isCycling, pair.from, pair.to]);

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
    setPlaying(false);
    onChange(next);
    setOpen(null);
    buttons[side].current?.focus();
  };

  const jump = (delta: number) => {
    const base = reelIndex >= 0 ? reelIndex : 0;
    const next = REEL[(base + delta + REEL.length) % REEL.length];
    nudgePulse();
    onChange({ from: next.from, to: next.to });
  };

  const jumpTo = (item: ReelItem) => {
    nudgePulse();
    onChange({ from: item.from, to: item.to });
  };

  const flipOrNext = () => {
    if (canReverse) {
      nudgePulse();
      setPlaying(false);
      onChange({ from: pair.to, to: pair.from });
    } else {
      jump(1);
    }
  };

  useEffect(() => {
    const root = document.documentElement.style;
    root.setProperty("--nav-from", source.ink);
    root.setProperty("--nav-to", target.ink);
  }, [source.ink, target.ink]);

  const word = (side: "from" | "to") => {
    const isFrom = side === "from";
    return (
      <div className={`word word-${side}`}>
        <button
          ref={buttons[side]}
          type="button"
          className="word-button"
          aria-haspopup="dialog"
          aria-expanded={open === side}
          aria-label={`Convert ${side} ${pair[side]}, ${names[pair[side]]}. Change format`}
          onClick={() => {
            nudgePulse();
            setOpen(open === side ? null : side);
          }}
        >
          <span className="word-eyebrow">{isFrom ? "From" : "To"}</span>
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
  };

  return (
    <section
      className="converter"
      id="top"
      style={
        {
          background: source.base,
          "--from-base": source.base,
          "--to-base": same ? target.alt : target.base,
          "--from-ink": source.ink,
          "--to-ink": target.ink,
        } as React.CSSProperties
      }
    >
      <div className="stage" ref={stageRef}>
        <span className="stage-echo stage-echo-from" aria-hidden>
          {pair.from}
        </span>

        <svg className="seam" shapeRendering="geometricPrecision" aria-hidden>
          <path ref={pathRef} style={{ fill: same ? target.alt : target.base }} />
        </svg>

        <span className="stage-echo stage-echo-to" aria-hidden>
          {pair.to}
        </span>

        <div className="side side-from">
          <div className="side-spot side-spot-from" aria-hidden />
          <div className="hero-top">
            <span className="hero-badge">
              <span className={isCycling ? "hero-dot is-live" : "hero-dot"} aria-hidden />v
              {stats.version} · {stats.formats} formats · local
            </span>
            <h1>Turn almost any file into any other.</h1>
          </div>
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

        <div className="side side-to" ref={farRef}>
          <div className="side-spot side-spot-to" aria-hidden />
          <div className="hero-top hero-top-to">
            <p className="intro">
              Name what you have. Name what you want. <strong>morph</strong> picks the right tool
              and converts it on your own computer — no uploads, no accounts.
            </p>
            <p className="hero-story" key={`${pair.from}-${pair.to}`}>
              {activeReel ? activeReel.line : `${names[pair.from]} straight to ${names[pair.to]}.`}
            </p>
          </div>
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

        {/* Floating swap/advance handle riding the live seam */}
        <button
          ref={swapRef}
          type="button"
          className={`seam-swap${canReverse ? " is-flip" : ""}${open ? " is-hidden" : ""}`}
          aria-hidden={open !== null}
          tabIndex={open !== null ? -1 : undefined}
          aria-label={
            canReverse
              ? `Swap conversion to ${pair.to} to ${pair.from}`
              : "Show next conversion example"
          }
          title={canReverse ? `Flip to ${pair.to} → ${pair.from}` : "Next example"}
          onClick={flipOrNext}
          onMouseEnter={() => setSwapHovered(true)}
          onMouseLeave={() => setSwapHovered(false)}
          onFocus={() => setSwapHovered(true)}
          onBlur={() => setSwapHovered(false)}
        >
          {canReverse ? (
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              aria-hidden
            >
              <path
                d="M7 7h12m0 0-4-4m4 4-4 4M17 17H5m0 0 4 4m-4-4 4-4"
                strokeWidth="2.1"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          ) : (
            <svg
              width="22"
              height="22"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              aria-hidden
            >
              <path
                d="M5 12h14m0 0-5-5m5 5-5 5"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          )}
        </button>
      </div>

      {/* Bottom command deck with live cycle progress */}
      <div
        className="result"
        onMouseEnter={() => setDeckHovered(true)}
        onMouseLeave={() => setDeckHovered(false)}
        onFocusCapture={() => setDeckHovered(true)}
        onBlurCapture={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDeckHovered(false);
        }}
      >
        <div className="result-progress" aria-hidden>
          <span
            ref={progressRef}
            style={{
              background: `linear-gradient(90deg, ${source.base}, ${same ? target.alt : target.base})`,
            }}
          />
        </div>

        <div className="result-main">
          <div className="result-command">
            <button
              type="button"
              className="result-copy"
              onClick={() => copy(command)}
              aria-label={`Copy command: ${command}`}
            >
              <code>
                <span className="cmd-prompt" aria-hidden>
                  $
                </span>{" "}
                <span className="cmd-bin">morph</span> <span className="cmd-file">{file}</span>{" "}
                <mark
                  className="cmd-out"
                  style={{
                    background: same ? target.alt : target.base,
                    color: target.ink,
                  }}
                >
                  {pair.to}
                </mark>
              </code>
              <span className="result-copy-badge">
                <CopyIcon done={!!copied} />
                <span>{copied ? "Copied" : "Copy"}</span>
              </span>
            </button>
            <p className="result-meta" aria-live="polite">
              {route ? (
                <>
                  <span className="meta-quality">
                    {route.quality[0].toUpperCase() + route.quality.slice(1)}
                  </span>
                  <span>
                    Uses {list(route.tools)}
                    {route.steps.length > 0 && <>, via {list(route.steps)}</>}.
                    {route.fallbacks.length > 0 && (
                      <> Fallback: {list(route.fallbacks.slice(0, 3), "or")}.</>
                    )}
                  </span>
                </>
              ) : (
                "Looking up the route."
              )}
            </p>
          </div>

          <div className="result-actions">
            <div className="reel-controls" role="group" aria-label="Example slideshow controls">
              <button
                type="button"
                className="icon-btn"
                onClick={() => jump(-1)}
                aria-label="Previous example"
                title="Previous example"
              >
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 16 16"
                  fill="none"
                  stroke="currentColor"
                  aria-hidden
                >
                  <path
                    d="M10 3 5 8l5 5"
                    strokeWidth="1.9"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
              <button
                type="button"
                className="icon-btn"
                onClick={() => setPlaying((p) => !p)}
                aria-label={playing ? "Pause auto-cycling" : "Resume auto-cycling"}
                aria-pressed={playing}
                title={playing ? "Pause cycling" : "Auto-cycle examples"}
              >
                {playing ? (
                  <svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor" aria-hidden>
                    <rect x="2.5" y="2" width="3" height="10" rx="0.6" />
                    <rect x="8.5" y="2" width="3" height="10" rx="0.6" />
                  </svg>
                ) : (
                  <svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor" aria-hidden>
                    <path d="M3.5 2.2v9.6L11.5 7 3.5 2.2Z" />
                  </svg>
                )}
              </button>
              <button
                type="button"
                className="icon-btn"
                onClick={() => jump(1)}
                aria-label="Next example"
                title="Next example"
              >
                <svg
                  width="16"
                  height="16"
                  viewBox="0 0 16 16"
                  fill="none"
                  stroke="currentColor"
                  aria-hidden
                >
                  <path
                    d="M6 3l5 5-5 5"
                    strokeWidth="1.9"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
            </div>
            <a className="button" href="#install">
              Install morph
            </a>
          </div>
        </div>

        <div className="reel-strip" role="group" aria-label="Featured conversion examples">
          {REEL.map((item) => {
            const active = item.from === pair.from && item.to === pair.to;
            const c = paint(item.to);
            return (
              <button
                key={`${item.from}-${item.to}`}
                type="button"
                className={active ? "reel-pill is-active" : "reel-pill"}
                aria-pressed={active}
                onClick={() => jumpTo(item)}
              >
                <span
                  className="reel-swatch"
                  style={{ background: active ? c.base : paint(item.from).base }}
                  aria-hidden
                />
                <span>
                  {item.from}→{item.to}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
