/**
 * The convex hull a mark is cut under, and the clipping of its ink to a nested viewport first. A mark with a notch
 * (the space between a dollar's bar and its S, the inside of a check) would otherwise cut the subject along that
 * notch, and a subject stroke ending inside it survives as a scrap between two of the mark's parts.
 */

import { lerp } from '@weasel-js/geom';

export type Pt = readonly [number, number];

const cross = (o: Pt, p: Pt, q: Pt) => (p[0] - o[0]) * (q[1] - o[1]) - (p[1] - o[1]) * (q[0] - o[0]);

/** The convex hull, counterclockwise on screen, by Andrew's monotone chain. */
export function hull(points: readonly Pt[]): Pt[] {
  const ps = [...points].sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  if (ps.length < 3) return ps;
  const half = (seq: Pt[]) => {
    const h: Pt[] = [];
    for (const p of seq) {
      while (h.length >= 2 && cross(h[h.length - 2]!, h[h.length - 1]!, p) <= 1e-9) h.pop();
      h.push(p);
    }
    h.pop();
    return h;
  };
  return [...half(ps), ...half(ps.slice().reverse())];
}

/** `ring` clipped to the convex polygon `clip`, either winding, by Sutherland–Hodgman. */
export function clipRing(ring: readonly Pt[], clip: readonly Pt[]): Pt[] {
  let area = 0;
  for (let i = 0; i < clip.length; i++) area += cross([0, 0], clip[i]!, clip[(i + 1) % clip.length]!);
  if (area === 0) return [];
  const sign = Math.sign(area);
  let out: Pt[] = [...ring];
  for (let i = 0; i < clip.length && out.length; i++) {
    const [a, b] = [clip[i]!, clip[(i + 1) % clip.length]!];
    const side = (p: Pt) => sign * cross(a, b, p);
    const input = out;
    out = [];
    for (let j = 0; j < input.length; j++) {
      const [prev, cur] = [input[(j + input.length - 1) % input.length]!, input[j]!];
      const [sp, sc] = [side(prev), side(cur)];
      const t = sp / (sp - sc);
      const meet: Pt = [lerp(prev[0], cur[0], t), lerp(prev[1], cur[1], t)];
      if (sc >= 0) {
        if (sp < 0) out.push(meet);
        out.push(cur);
      } else if (sp >= 0) out.push(meet);
    }
  }
  return out;
}
