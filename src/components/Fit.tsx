import { useLayoutEffect, useRef, useState } from "react";

const NARROW = 50;
const WIDE = 150;

/** A word stretched to fill its box, using the width axis of the typeface rather than scaling. */
export function Fit({ text }: { text: string }) {
  const box = useRef<HTMLSpanElement>(null);
  const narrow = useRef<HTMLSpanElement>(null);
  const wide = useRef<HTMLSpanElement>(null);
  const [style, setStyle] = useState({ size: 120, stretch: NARROW });

  useLayoutEffect(() => {
    const el = box.current!;
    const measure = () => {
      const width = el.clientWidth;
      const tallest = el.clientHeight * 0.98;
      const atNarrow = narrow.current!.offsetWidth / 100;
      const atWide = wide.current!.offsetWidth / 100;
      if (!width || !tallest || !atNarrow) return;
      const wanted = width / tallest;
      if (wanted <= atNarrow) setStyle({ size: width / atNarrow, stretch: NARROW });
      else {
        const share = Math.min(1, (wanted - atNarrow) / Math.max(0.01, atWide - atNarrow));
        setStyle({ size: tallest, stretch: NARROW + share * (WIDE - NARROW) });
      }
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    document.fonts?.ready.then(measure);
    return () => observer.disconnect();
  }, [text]);

  return (
    <span className="fit" ref={box}>
      <span
        key={text}
        className="fit-word"
        style={{ fontSize: style.size, fontStretch: `${style.stretch.toFixed(1)}%` }}
      >
        {text}
      </span>
      <span className="fit-probe" aria-hidden ref={narrow} style={{ fontStretch: `${NARROW}%` }}>
        {text}
      </span>
      <span className="fit-probe" aria-hidden ref={wide} style={{ fontStretch: `${WIDE}%` }}>
        {text}
      </span>
    </span>
  );
}
