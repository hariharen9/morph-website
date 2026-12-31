import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { kindId, kinds, names, paintKind } from "@/lib/morph";

type Props = {
  title: string;
  value: string;
  /** Formats to offer; the others are left out. */
  allowed: (format: string) => boolean;
  suggested?: string[];
  onPick: (format: string) => void;
  onClose: () => void;
};

export function Picker({ title, value, allowed, suggested = [], onPick, onClose }: Props) {
  const [query, setQuery] = useState("");
  const root = useRef<HTMLDivElement>(null);

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase().replace(/^\./, "");
    const match = (f: string) =>
      allowed(f) && (!q || f.startsWith(q) || names[f].toLowerCase().includes(q));
    const all = kinds
      .map((k) => ({ id: k.id, title: k.title, formats: k.formats.filter(match) }))
      .filter((k) => k.formats.length);
    // An exact name comes first, so typing "ts" and pressing Enter gives ts and not mts.
    if (q) all.sort((a, b) => +b.formats.includes(q) - +a.formats.includes(q));
    const top = suggested.filter(match);
    return top.length && !q ? [{ id: "", title: "Suggested", formats: top }, ...all] : all;
  }, [query, allowed, suggested]);

  useEffect(() => {
    const outside = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) onClose();
    };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [onClose]);

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Escape") {
      e.stopPropagation();
      onClose();
      return;
    }
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    const typing = document.activeElement instanceof HTMLInputElement;
    if (!step || (typing && e.key !== "ArrowDown")) return;
    e.preventDefault();
    const items = [...root.current!.querySelectorAll<HTMLElement>("input, [data-format]")];
    const next = items.indexOf(document.activeElement as HTMLElement) + step;
    items[Math.max(0, Math.min(items.length - 1, next))]?.focus();
  };

  const q = query.trim().toLowerCase().replace(/^\./, "");
  const first = groups[0]?.formats.find((f) => f === q) ?? groups[0]?.formats[0];

  return (
    <div className="picker" role="dialog" aria-label={title} ref={root} onKeyDown={onKeyDown}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (first) onPick(first);
        }}
      >
        <input
          autoFocus
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search, for example excel"
          aria-label={title}
          autoComplete="off"
          spellCheck={false}
        />
        <button type="button" onClick={onClose}>
          Close
        </button>
      </form>
      <div className="picker-list">
        {groups.map((g) => (
          <section key={g.title}>
            <h3>{g.title}</h3>
            <div className="picker-formats">
              {g.formats.map((f) => (
                <button
                  key={f}
                  type="button"
                  data-format={f}
                  title={names[f]}
                  aria-pressed={f === value}
                  style={{
                    background: paintKind(kindId(f)).base,
                    color: paintKind(kindId(f)).ink,
                  }}
                  onClick={() => onPick(f)}
                >
                  {f}
                </button>
              ))}
            </div>
          </section>
        ))}
        {!groups.length && <p>No format matches “{query}”.</p>}
      </div>
    </div>
  );
}
