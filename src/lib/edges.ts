/**
 * The edge between two formats. Every kind of file has its own outline: a waveform for audio,
 * cells for data, a folded corner for documents. Where two fields meet, the edge starts in the
 * shape of the source and ends in the shape of the target.
 */
const mod = (v: number, n: number) => ((v % n) + n) % n;
const triangle = (v: number, period: number) => 1 - 4 * Math.abs(mod(v / period, 1) - 0.5);
const steps = (v: number, size: number, levels: number[]) =>
  levels[mod(Math.floor(v / size), levels.length)];
const scallop = (v: number, period: number) => Math.abs(Math.sin((Math.PI * v) / period)) * 2 - 1;

const OUTLINES: Record<string, (v: number) => number> = {
  document: (v) => {
    const m = mod(v, 132);
    return m < 96 ? -0.8 : -0.8 + ((m - 96) / 36) * 1.8;
  },
  ebook: (v) => scallop(v, 84),
  data: (v) => steps(v, 26, [1, -1, 0.2, -1]),
  image: (v) => scallop(v, 36),
  raw: (v) => scallop(v, 20),
  audio: (v) =>
    Math.sin(v * 0.42) * (0.25 + 0.75 * Math.abs(Math.sin(v * 0.031) * Math.sin(v * 0.0131 + 1.2))),
  video: (v) => (mod(v, 44) < 22 ? -1 : 1),
  subtitle: (v) => (mod(v, 38) < 10 ? -1 : steps(v, 38, [1, 0.3, 0.8, -0.1, 0.6])),
  "3d": (v) => {
    const points = [-1, 0.7, -0.2, 1, -0.6, 0.3];
    const at = v / 46;
    const a = points[mod(Math.floor(at), 6)];
    const b = points[mod(Math.floor(at) + 1, 6)];
    return a + (b - a) * mod(at, 1);
  },
  font: (v) => Math.sin((2 * Math.PI * v) / 280),
  archive: (v) => Math.max(-1, Math.min(1, triangle(v, 34) * 2.4)),
  code: (v) => steps(v, 24, [-1, -0.3, 0.4, 0.4, 1, 0.4, -0.3, -1]),
  web: (v) => Math.sin(v / 13) * 0.6 + Math.sin(v / 31) * 0.4,
};

const STEP = 1;

export function outline(from: string, to: string, length: number): number[] {
  const a = OUTLINES[from] ?? OUTLINES.document;
  const b = OUTLINES[to] ?? OUTLINES.document;
  // A clean change of shape halfway. Mixing the two only looks torn.
  const points: number[] = [];
  for (let v = 0; v <= length + STEP; v += STEP) points.push(v < length / 2 ? a(v) : b(v));
  return points;
}

/** The region on the far side of the edge, as an SVG path. */
export function regionPath(
  points: number[],
  o: { vertical: boolean; at: number; width: number; height: number; depth: number },
): string {
  const point = (p: number, along: number) => {
    const across = (o.at + p * o.depth).toFixed(1);
    return o.vertical ? `${across} ${along}` : `${along} ${across}`;
  };
  const line = points
    .map((p, i) => {
      const before = points[i - 1] ?? p;
      // Steps need two points at the same place, or they come out slanted.
      const square = Math.abs(p - before) > 0.5 ? `${point(before, i * STEP)}L` : "";
      return square + point(p, i * STEP);
    })
    .join("L");
  return o.vertical
    ? `M${line}L${o.width} ${o.height + STEP}L${o.width} 0Z`
    : `M${line}L${o.width + STEP} ${o.height}L0 ${o.height}Z`;
}
