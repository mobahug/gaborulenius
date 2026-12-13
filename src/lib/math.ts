export const clamp = (x: number, lo = 0, hi = 1) =>
  Math.min(hi, Math.max(lo, x));
export function smooth(a: number, b: number, x: number) {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const mod = (x: number, m = 1) => ((x % m) + m) % m;
export const random = (seed: number) => () => {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
  return seed / 4294967296;
};

// Monotone cubic interpolation, including zero tangents at direction changes.
export function spline(path: number[][]) {
  const segments = path
    .slice(1)
    .map((b, i) =>
      b.slice(1).map((v, j) => (v - path[i][j + 1]) / (b[0] - path[i][0])),
    );
  const tangents = path.map((_, i) =>
    path[0].slice(1).map((_, j) => {
      const a = segments[i - 1]?.[j] ?? 0,
        b = segments[i]?.[j] ?? 0;
      return a * b > 0 ? (2 * a * b) / (a + b) : 0;
    }),
  );
  return (p: number) => {
    const k = path.findIndex((row) => row[0] > p);
    if (k < 1) return path[k < 0 ? path.length - 1 : 0].slice(1);
    const x = path[k - 1],
      y = path[k],
      span = y[0] - x[0],
      t = (p - x[0]) / span;
    return x
      .slice(1)
      .map(
        (v, j) =>
          mix(v, y[j + 1], smooth(0, 1, t)) +
          span *
            t *
            (1 - t) *
            ((1 - t) * tangents[k - 1][j] - t * tangents[k][j]),
      );
  };
}
