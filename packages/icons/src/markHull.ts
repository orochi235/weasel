/**
 * The convex hull of a mark's ink, read from its markup. A mark with a notch (the space between a
 * dollar's bar and its S, the inside of a check) would otherwise cut the subject along that notch,
 * and a subject stroke ending inside it survives as a scrap between two of the mark's parts.
 */

type Pt = readonly [number, number];

/** Points on a curve or arc per segment; an arc of radius 6 sampled this finely is off its curve by under 0.03. */
const STEPS = 32;
/** Sides of the polygon standing in for a round cap or join; drawn about the circle, so it never falls short. */
const SIDES = 32;

const num = (v: string | undefined, fallback = 0) => {
  const n = v === undefined ? NaN : Number.parseFloat(v);
  return Number.isFinite(n) ? n : fallback;
};

function arcPoints(cx: number, cy: number, rx: number, ry: number, phi: number, from: number, sweep: number): Pt[] {
  const [c, s] = [Math.cos(phi), Math.sin(phi)];
  return Array.from({ length: STEPS + 1 }, (_, i) => {
    const t = from + (sweep * i) / STEPS;
    const [x, y] = [rx * Math.cos(t), ry * Math.sin(t)];
    return [cx + c * x - s * y, cy + s * x + c * y] as const;
  });
}

/** An SVG arc segment from `p0` to `p1`, by the endpoint-to-center conversion of the SVG spec (F.6.5). */
function endpointArc(p0: Pt, p1: Pt, rx0: number, ry0: number, deg: number, large: boolean, sweepFlag: boolean): Pt[] {
  let [rx, ry] = [Math.abs(rx0), Math.abs(ry0)];
  if (rx === 0 || ry === 0 || (p0[0] === p1[0] && p0[1] === p1[1])) return [p0, p1];
  const phi = (deg * Math.PI) / 180;
  const [c, s] = [Math.cos(phi), Math.sin(phi)];
  const [dx, dy] = [(p0[0] - p1[0]) / 2, (p0[1] - p1[1]) / 2];
  const [x1, y1] = [c * dx + s * dy, -s * dx + c * dy];
  const grow = (x1 * x1) / (rx * rx) + (y1 * y1) / (ry * ry);
  if (grow > 1) [rx, ry] = [rx * Math.sqrt(grow), ry * Math.sqrt(grow)];
  const num2 = rx * rx * ry * ry - rx * rx * y1 * y1 - ry * ry * x1 * x1;
  const k = (large === sweepFlag ? -1 : 1) * Math.sqrt(Math.max(0, num2 / (rx * rx * y1 * y1 + ry * ry * x1 * x1)));
  const [cxp, cyp] = [(k * rx * y1) / ry, (-k * ry * x1) / rx];
  const [cx, cy] = [c * cxp - s * cyp + (p0[0] + p1[0]) / 2, s * cxp + c * cyp + (p0[1] + p1[1]) / 2];
  const angle = (ux: number, uy: number) => Math.atan2(uy, ux);
  const from = angle((x1 - cxp) / rx, (y1 - cyp) / ry);
  let sweep = angle((-x1 - cxp) / rx, (-y1 - cyp) / ry) - from;
  if (sweepFlag && sweep < 0) sweep += 2 * Math.PI;
  if (!sweepFlag && sweep > 0) sweep -= 2 * Math.PI;
  return arcPoints(cx, cy, rx, ry, phi, from, sweep);
}

const bezier = (ps: readonly Pt[]): Pt[] =>
  Array.from({ length: STEPS + 1 }, (_, i) => {
    const t = i / STEPS;
    let row = ps.slice();
    // Weighted rather than stepped from one end, so t = 1 lands on the end point exactly.
    while (row.length > 1) row = row.slice(1).map((p, j) => [row[j]![0] * (1 - t) + p[0] * t, row[j]![1] * (1 - t) + p[1] * t] as const);
    return row[0]!;
  });

/** Every point a path's outline passes through, curves and arcs sampled. Undefined for data it cannot read. */
export function pathPoints(d: string): Pt[] | undefined {
  let i = 0;
  const space = () => { while (i < d.length && /[\s,]/.test(d[i]!)) i++; };
  const number = (): number | undefined => {
    space();
    const m = /^[-+]?(?:\d*\.\d+|\d+\.?)(?:[eE][-+]?\d+)?/.exec(d.slice(i));
    if (!m) return undefined;
    i += m[0].length;
    return Number(m[0]);
  };
  const flag = (): boolean | undefined => {
    space();
    const f = d[i];
    if (f !== '0' && f !== '1') return undefined;
    i++;
    return f === '1';
  };
  const out: Pt[] = [];
  let cur: Pt = [0, 0];
  let start: Pt = [0, 0];
  let ctrl: Pt | undefined;
  let cmd = '';
  for (space(); i < d.length; space()) {
    if (/[a-zA-Z]/.test(d[i]!)) cmd = d[i++]!;
    else if (!cmd || /[zZ]/.test(cmd)) return undefined;
    if (!out.length && cmd.toUpperCase() !== 'M') return undefined;
    const rel = cmd === cmd.toLowerCase();
    const at = (x: number, y: number): Pt => (rel ? [cur[0] + x, cur[1] + y] : [x, y]);
    const pair = (): Pt | undefined => {
      const x = number();
      const y = number();
      return x === undefined || y === undefined ? undefined : at(x, y);
    };
    const C = cmd.toUpperCase();
    let next: Pt | undefined;
    let nextCtrl: Pt | undefined;
    if (C === 'Z') {
      next = start;
    } else if (C === 'M' || C === 'L' || C === 'T') {
      next = pair();
      if (next && C === 'T') {
        const q: Pt = ctrl ? [2 * cur[0] - ctrl[0], 2 * cur[1] - ctrl[1]] : cur;
        out.push(...bezier([cur, q, next]));
        nextCtrl = q;
      }
      if (C === 'M') { start = next ?? start; cmd = rel ? 'l' : 'L'; }
    } else if (C === 'H' || C === 'V') {
      const v = number();
      if (v !== undefined) next = C === 'H' ? [rel ? cur[0] + v : v, cur[1]] : [cur[0], rel ? cur[1] + v : v];
    } else if (C === 'C' || C === 'S' || C === 'Q') {
      const reflected: Pt = ctrl ? [2 * cur[0] - ctrl[0], 2 * cur[1] - ctrl[1]] : cur;
      const ps = C === 'S' ? [reflected, pair(), pair()] : C === 'Q' ? [pair(), pair()] : [pair(), pair(), pair()];
      if (ps.every(Boolean)) {
        next = ps.at(-1)!;
        nextCtrl = ps.at(-2)!;
        out.push(...bezier([cur, ...(ps as Pt[])]));
      }
    } else if (C === 'A') {
      const [rx, ry, deg] = [number(), number(), number()];
      const [large, sweep] = [flag(), flag()];
      const end = pair();
      if (rx !== undefined && ry !== undefined && deg !== undefined && large !== undefined && sweep !== undefined && end) {
        out.push(...endpointArc(cur, end, rx, ry, deg, large, sweep));
        next = end;
      }
    } else {
      return undefined;
    }
    if (!next) return undefined;
    if (C !== 'M') out.push(cur);
    out.push(next);
    cur = next;
    ctrl = /[CSQT]/.test(C) ? nextCtrl : undefined;
  }
  return out;
}

/** The outline points of one drawing element, from its attributes; undefined for an element it cannot read. */
export function shapePoints(tag: string, a: Readonly<Record<string, string>>): Pt[] | undefined {
  switch (tag) {
    case 'path': return a.d === undefined ? undefined : pathPoints(a.d);
    case 'circle': return arcPoints(num(a.cx), num(a.cy), num(a.r), num(a.r), 0, 0, 2 * Math.PI);
    case 'ellipse': return arcPoints(num(a.cx), num(a.cy), num(a.rx), num(a.ry), 0, 0, 2 * Math.PI);
    case 'line': return [[num(a.x1), num(a.y1)], [num(a.x2), num(a.y2)]];
    case 'polyline':
    case 'polygon': {
      const v = (a.points ?? '').trim().split(/[\s,]+/).map(Number);
      if (v.length % 2 || v.some((n) => !Number.isFinite(n))) return undefined;
      return Array.from({ length: v.length / 2 }, (_, j) => [v[2 * j]!, v[2 * j + 1]!] as const);
    }
    case 'rect': {
      const [x, y, w, h] = [num(a.x), num(a.y), num(a.width), num(a.height)];
      const rx = Math.min(w / 2, num(a.rx, num(a.ry)));
      const ry = Math.min(h / 2, num(a.ry, num(a.rx)));
      if (rx <= 0 || ry <= 0) return [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
      const corner = (cx: number, cy: number, from: number) => arcPoints(cx, cy, rx, ry, 0, from, Math.PI / 2);
      return [...corner(x + w - rx, y + ry, -Math.PI / 2), ...corner(x + w - rx, y + h - ry, 0), ...corner(x + rx, y + h - ry, Math.PI / 2), ...corner(x + rx, y + ry, Math.PI)];
    }
    default: return undefined;
  }
}

/** The convex hull, counterclockwise on screen, by Andrew's monotone chain. */
export function hull(points: readonly Pt[]): Pt[] {
  const ps = [...points].sort((p, q) => p[0] - q[0] || p[1] - q[1]);
  if (ps.length < 3) return ps;
  const cross = (o: Pt, p: Pt, q: Pt) => (p[0] - o[0]) * (q[1] - o[1]) - (p[1] - o[1]) * (q[0] - o[0]);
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

/** `points` grown by `r` in every direction: the hull of a round pen of radius `r` drawn through them. */
export function inflate(points: readonly Pt[], r: number): Pt[] {
  if (r <= 0) return [...points];
  const R = r / Math.cos(Math.PI / SIDES);
  return hull(points).flatMap(([x, y]) =>
    Array.from({ length: SIDES }, (_, j) => [x + R * Math.cos((2 * Math.PI * j) / SIDES), y + R * Math.sin((2 * Math.PI * j) / SIDES)] as const));
}
