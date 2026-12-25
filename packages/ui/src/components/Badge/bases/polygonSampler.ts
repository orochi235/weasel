import type { BaseSampler, PerimeterPoint } from './types';
import { lerp, wrapPositive } from '@weasel-js/geom';

/** The most vertices a base samples its outline with, so a huge or infinite `samples` cannot hang a render. */
export const MAX_SAMPLES = 1024;

/**
 * Build a BaseSampler from a clockwise polygon's vertex list (viewBox 0..100). It reads a copy of `source`, so a later
 * edit to that list moves neither its path nor its perimeter.
 */
export function polygonSampler(source: readonly (readonly [number, number])[], boxW: number, boxH: number): BaseSampler {
  const verts = source.map(([x, y]): [number, number] => [x, y]);
  const sx = 100 / boxW;
  const sy = 100 / boxH;
  const cssLens: number[] = [];
  const cumulative: number[] = [0];
  for (let i = 0; i < verts.length; i++) {
    const a = verts[i];
    const b = verts[(i + 1) % verts.length];
    const dx = (b[0] - a[0]) / sx;
    const dy = (b[1] - a[1]) / sy;
    const len = Math.hypot(dx, dy);
    cssLens.push(len);
    cumulative.push(cumulative[cumulative.length - 1] + len);
  }
  const totalCss = cumulative[cumulative.length - 1];
  const breaks = sharpVertices(verts, sx, sy, cumulative);
  const bodyPath = `M ${verts[0][0]} ${verts[0][1]} ` +
    verts.slice(1).map(([x, y]) => `L ${x} ${y}`).join(' ') + ' Z';
  const perimeterAt = (s: number): PerimeterPoint => {
    // The start is the end of the last edge, so it is read, like every vertex, from the side arriving.
    const sm = wrapPositive(s, totalCss) || totalCss;
    for (let i = 0; i < cssLens.length; i++) {
      const segStart = cumulative[i];
      const segEnd = cumulative[i + 1];
      // A zero-length edge (two coincident vertices) has no direction to give a normal.
      if (cssLens[i] > 0 && sm <= segEnd + 1e-9) {
        const t = (sm - segStart) / cssLens[i];
        const a = verts[i];
        const b = verts[(i + 1) % verts.length];
        const x = lerp(a[0], b[0], t);
        const y = lerp(a[1], b[1], t);
        const ex = (b[0] - a[0]) / sx;
        const ey = (b[1] - a[1]) / sy;
        const el = Math.hypot(ex, ey) || 1;
        const nx = ey / el;
        const ny = -ex / el;
        return { x, y, nx, ny };
      }
    }
    return { x: verts[0][0], y: verts[0][1], nx: 0, ny: -1 };
  };
  return { bodyPath, perimeterAt, totalCss, breaks };
}

/** Below this sine of the turn at a vertex, with the edges still heading the same way, it is no corner. */
const SHARP_TURN = 0.05;

/** The arc lengths of the vertices where the outline turns sharply, in CSS px. */
function sharpVertices(verts: [number, number][], sx: number, sy: number, cumulative: readonly number[]): number[] {
  const dir = (i: number) => {
    const a = verts[i % verts.length];
    const b = verts[(i + 1) % verts.length];
    return { x: (b[0] - a[0]) / sx, y: (b[1] - a[1]) / sy };
  };
  const breaks: number[] = [];
  const totalCss = cumulative[cumulative.length - 1];
  for (let i = 0; i < verts.length; i++) {
    // The edges either side of vertex i, past any of no length.
    let back = (i - 1 + verts.length) % verts.length;
    while (back !== i && Math.hypot(dir(back).x, dir(back).y) === 0) back = (back - 1 + verts.length) % verts.length;
    let fwd = i;
    while (fwd !== back && Math.hypot(dir(fwd).x, dir(fwd).y) === 0) fwd = (fwd + 1) % verts.length;
    const a = dir(back);
    const b = dir(fwd);
    const la = Math.hypot(a.x, a.y);
    const lb = Math.hypot(b.x, b.y);
    if (la === 0 || lb === 0) continue;
    const sin = (a.x * b.y - a.y * b.x) / (la * lb);
    const cos = (a.x * b.x + a.y * b.y) / (la * lb);
    if ((Math.abs(sin) > SHARP_TURN || cos < 0) && cumulative[i] < totalCss) breaks.push(cumulative[i]);
  }
  return [...new Set(breaks)].sort((x, y) => x - y);
}
