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

export function outline(from: string, to: string, length: number, step = STEP): number[] {
  const a = OUTLINES[from] ?? OUTLINES.document;
  const b = OUTLINES[to] ?? OUTLINES.document;
  // A clean change of shape halfway. Mixing the two only looks torn.
  const points: number[] = [];
  for (let v = 0; v <= length + step; v += step) {
    points.push(v < length / 2 ? a(v) : b(v));
  }
  return points;
}

export type RegionShape = {
  vertical: boolean;
  at: number;
  width: number;
  height: number;
  depth: number;
  step?: number;
  /** Cursor position along the seam axis (px). */
  pointerAlong?: number;
  /** Signed displacement at the cursor (px). Positive bends into the far side. */
  bulge?: number;
  /** Width (sigma, px) of the elastic bend. */
  spread?: number;
  /** Optional travelling pulse amplitude (px) & position (px). */
  pulse?: number;
  pulseAt?: number;
};

/** The region on the far side of the edge, as an SVG path. */
export function regionPath(points: number[], o: RegionShape): string {
  const step = o.step ?? STEP;
  const bulge = o.bulge ?? 0;
  const spread = o.spread ?? 160;
  const invTwoSigmaSq = 1 / (2 * spread * spread);
  const pointerAlong = o.pointerAlong ?? 0;
  const pulse = o.pulse ?? 0;
  const pulseAt = o.pulseAt ?? 0;

  const bendAt = (along: number) => {
    let d = 0;
    if (bulge !== 0) {
      const dist = along - pointerAlong;
      d += bulge * Math.exp(-(dist * dist) * invTwoSigmaSq);
    }
    if (pulse !== 0) {
      const dist = along - pulseAt;
      d += pulse * Math.sin(dist * 0.045) * Math.exp(-(dist * dist) / (2 * 140 * 140));
    }
    return d;
  };

  const point = (p: number, along: number) => {
    const across = (o.at + p * o.depth + bendAt(along)).toFixed(1);
    return o.vertical ? `${across} ${along}` : `${along} ${across}`;
  };
  const line = points
    .map((p, i) => {
      const before = points[i - 1] ?? p;
      const along = i * step;
      // Steps need two points at the same place, or they come out slanted.
      const square = Math.abs(p - before) > 0.5 ? `${point(before, along)}L` : "";
      return square + point(p, along);
    })
    .join("L");
  return o.vertical
    ? `M${line}L${o.width} ${o.height + step}L${o.width} 0Z`
    : `M${line}L${o.width + step} ${o.height}L0 ${o.height}Z`;
}
