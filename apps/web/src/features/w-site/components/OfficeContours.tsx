import type { CSSProperties } from 'react';

/** FNV-1a of the seed → a small deterministic PRNG (mulberry32). Same office, same drawing. */
function prng(seed: string): () => number {
  let h = 0x811c9dc5;
  for (const ch of seed) {
    h ^= ch.charCodeAt(0);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  let t = h;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

const POINTS = 40;
const f1 = (n: number) => Math.round(n * 10) / 10;

/**
 * One closed, smooth ring: radius modulated by two low harmonics, drawn as quadratic curves
 * through the midpoints of the sampled points (no corners, small markup).
 */
function ring(
  cx: number,
  cy: number,
  r: number,
  wobble: number,
  ph: readonly [number, number, number],
): string {
  const pts: [number, number][] = [];
  for (let i = 0; i < POINTS; i++) {
    const t = (i / POINTS) * Math.PI * 2;
    const k =
      1 +
      wobble * 0.55 * Math.sin(2 * t + ph[0]) +
      wobble * 0.3 * Math.sin(3 * t + ph[1]) +
      wobble * 0.15 * Math.sin(5 * t + ph[2]);
    pts.push([cx + Math.cos(t) * r * k * 1.18, cy + Math.sin(t) * r * k]);
  }
  const mid = (a: [number, number], b: [number, number]) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  const start = mid(pts[POINTS - 1]!, pts[0]!);
  let d = `M${f1(start[0]!)} ${f1(start[1]!)}`;
  for (let i = 0; i < POINTS; i++) {
    const p = pts[i]!;
    const m = mid(p, pts[(i + 1) % POINTS]!);
    d += `Q${f1(p[0])} ${f1(p[1])} ${f1(m[0]!)} ${f1(m[1]!)}`;
  }
  return `${d}Z`;
}

export interface OfficeContoursProps {
  /** Any stable string (the office id): each office gets its own terrain. */
  seed: string;
  className?: string;
  style?: CSSProperties;
}

/**
 * Topographic contour lines — the map motif of the platform, drawn in `currentColor`. Decorative
 * texture for the office site's brand surfaces (hero without a cover photo, 문의 band).
 */
export function OfficeContours({ seed, className, style }: OfficeContoursProps) {
  const rnd = prng(seed);
  const hills = [
    { cx: 760 + rnd() * 120, cy: 160 + rnd() * 80, rings: 11, step: 34 },
    { cx: 1080 + rnd() * 120, cy: 470 + rnd() * 60, rings: 8, step: 30 },
    { cx: 300 + rnd() * 160, cy: 560 + rnd() * 40, rings: 6, step: 36 },
  ];
  const paths: { d: string; o: number }[] = [];
  for (const h of hills) {
    const ph = [rnd() * 6.28, rnd() * 6.28, rnd() * 6.28] as const;
    for (let i = 0; i < h.rings; i++) {
      const r = 18 + i * h.step;
      // Inner rings are rounder and stronger, outer rings looser and fainter.
      paths.push({
        d: ring(h.cx, h.cy, r, 0.05 + i * 0.018, ph),
        o: i % 4 === 3 ? 1 : 0.55,
      });
    }
  }
  return (
    <svg
      className={className}
      style={style}
      viewBox="0 0 1440 640"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      focusable="false"
    >
      <g fill="none" stroke="currentColor" strokeWidth="1.1">
        {paths.map((p) => (
          <path key={p.d} d={p.d} opacity={p.o} vectorEffect="non-scaling-stroke" />
        ))}
      </g>
    </svg>
  );
}
