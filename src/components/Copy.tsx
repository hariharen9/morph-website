import { useEffect, useState } from "react";

export function useCopy() {
  const [copied, setCopied] = useState<string | null>(null);
  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(null), 1800);
    return () => clearTimeout(t);
  }, [copied]);
  const copy = (text: string) =>
    navigator.clipboard?.writeText(text).then(
      () => setCopied(text),
      () => undefined,
    );
  return { copied, copy };
}

export function CopyIcon({ done }: { done: boolean }) {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" aria-hidden>
      {done ? (
        <path d="M3.5 9.5l3.7 3.7 7.3-8" strokeWidth="1.8" strokeLinecap="round" />
      ) : (
        <g strokeWidth="1.6" strokeLinejoin="round">
          <rect x="6.3" y="6.3" width="8.4" height="8.4" rx="1.6" />
          <path d="M11.7 3.3H4.9a1.6 1.6 0 0 0-1.6 1.6v6.8" strokeLinecap="round" />
        </g>
      )}
    </svg>
  );
}

/** A command with a button to copy it. */
export function Command({ children }: { children: string }) {
  const { copied, copy } = useCopy();
  return (
    <div className="command">
      <code>{children}</code>
      <button type="button" onClick={() => copy(children)}>
        <CopyIcon done={!!copied} />
        <span aria-live="polite">{copied ? "Copied" : "Copy"}</span>
      </button>
    </div>
  );
}
