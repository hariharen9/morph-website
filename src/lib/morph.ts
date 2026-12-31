import data from "@/data/formats.json";

export type Kind = { id: string; title: string; formats: string[] };
/** quality, tools used, tools it can fall back to, formats in between */
type Route = [number, number[], number[], string[]];
export type Routes = {
  tools: string[];
  qualities: string[];
  routes: Record<string, Record<string, Route>>;
};

export const stats = data.stats;
export const kinds = data.kinds as Kind[];
export const names = data.names as Record<string, string>;
export const suggested = data.suggested as Record<string, string[]>;

const kindOf = new Map(kinds.flatMap((k) => k.formats.map((f) => [f, k.id] as const)));
export const kindId = (format: string) => kindOf.get(format) ?? "document";

/** All 12,000 or so conversions, exported from morph itself (scripts/export_routes.py). */
export const loadRoutes = () =>
  import("@/data/routes.json").then((m) => m.default as unknown as Routes);

const WHITE = "#ffffff";
const INK = "#0e1116";

/** Each kind of file has its own colour. `alt` tells source and target apart within one kind. */
const PAINT: Record<string, { base: string; alt: string; ink: string }> = {
  document: { base: "#2447e8", alt: "#1730a8", ink: WHITE },
  ebook: { base: "#007a78", alt: "#00585a", ink: WHITE },
  data: { base: "#19b56b", alt: "#7ddba9", ink: INK },
  image: { base: "#ff6f91", alt: "#ffb0c2", ink: INK },
  raw: { base: "#f7a5c8", alt: "#fbd0e2", ink: INK },
  audio: { base: "#ff8b1a", alt: "#ffbd7a", ink: INK },
  video: { base: "#d9202b", alt: "#a3121c", ink: WHITE },
  subtitle: { base: "#ffd40a", alt: "#ffe978", ink: INK },
  "3d": { base: "#9fb4ff", alt: "#cdd7ff", ink: INK },
  font: { base: "#20242d", alt: "#454b59", ink: WHITE },
  archive: { base: "#c98f5a", alt: "#e4bf9a", ink: INK },
  code: { base: "#b5e048", alt: "#d8f093", ink: INK },
  web: { base: "#5ac8f5", alt: "#a9e2fa", ink: INK },
};
export const paint = (format: string) => PAINT[kindId(format)] ?? PAINT.document;
export const paintKind = (id: string) => PAINT[id] ?? PAINT.document;

const STEMS: Record<string, string> = {
  document: "report",
  ebook: "book",
  data: "orders",
  image: "photo",
  raw: "IMG_2041",
  audio: "song",
  video: "talk",
  subtitle: "movie",
  "3d": "model",
  font: "brand",
  archive: "backup",
  code: "script",
};
const EXTENSIONS: Record<string, string> = {
  latex: "tex",
  typst: "typ",
  docbook: "dbk",
  mediawiki: "wiki",
  slides: "slides.html",
};

const FROM_VIDEO_LINKS = new Set(["video", "audio", "subtitle"]);

export const sampleFile = (format: string, to = "") =>
  format === "url"
    ? to === "gif" || FROM_VIDEO_LINKS.has(kindId(to))
      ? "https://youtu.be/aqz-KE-bpKQ"
      : "https://example.com"
    : `${STEMS[kindId(format)] ?? "file"}.${EXTENSIONS[format] ?? format}`;

export type Plan = { quality: string; tools: string[]; fallbacks: string[]; steps: string[] };

export function plan(routes: Routes, from: string, to: string): Plan | null {
  const route = routes.routes[from]?.[to];
  if (!route) return null;
  const [quality, used, others, steps] = route;
  return {
    quality: routes.qualities[quality],
    tools: used.map((i) => routes.tools[i]),
    fallbacks: others.map((i) => routes.tools[i]),
    steps,
  };
}

export const list = (items: string[], word = "and") =>
  items.length < 2
    ? (items[0] ?? "")
    : `${items.slice(0, -1).join(", ")} ${word} ${items[items.length - 1]}`;
