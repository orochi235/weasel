/**
 * The values a mark's markup declares, read as the SVG renderer reads them: transforms, lengths, paint, dashes and
 * viewport mappings. A reader answers undefined, or an inexact result, for a value it cannot resolve.
 */
import { identity, multiply, rotate, scale, translate, type Affine } from '@weasel-js/geom';
import { getOwn } from '@weasel-js/registry';

/** A width and height to resolve a percentage against. */
export interface Viewport {
  w: number;
  h: number;
}

/** A transform, and whether every part of it was read. A part that was not stands as identity. */
export interface ReadTransform {
  m: Affine;
  exact: boolean;
}

const NUMBER = /^([-+]?(?:\d*\.\d+|\d+\.?)(?:e[-+]?\d+)?)([a-z%]*)$/i;
const ANGLE: Readonly<Record<string, number>> = { '': Math.PI / 180, deg: Math.PI / 180, rad: 1, grad: Math.PI / 200, turn: 2 * Math.PI };

/** A number with an optional unit, or undefined when it is not one. */
function dimension(v: string): { n: number; unit: string } | undefined {
  const m = NUMBER.exec(v.trim());
  return m ? { n: Number(m[1]), unit: m[2]!.toLowerCase() } : undefined;
}

/** A length in user units: plain or `px`, or a percentage of `ref`. Undefined for any other unit or no number. */
export function length(v: string | undefined, ref: number): number | undefined {
  if (v === undefined) return undefined;
  const d = dimension(v);
  if (!d) return undefined;
  if (d.unit === '' || d.unit === 'px') return d.n;
  return d.unit === '%' ? (d.n / 100) * ref : undefined;
}

/** The length a percentage of no particular axis is taken of: the viewport's normalized diagonal. */
export const diagonal = ({ w, h }: Viewport) => Math.sqrt((w * w + h * h) / 2);

/** An opacity: a number or a percentage, clamped to [0, 1]; 1 when it cannot be read, as the renderer drops it. */
export function opacity(v: string | undefined): number {
  const d = v === undefined ? undefined : dimension(v);
  if (!d || (d.unit !== '' && d.unit !== '%')) return 1;
  return Math.min(1, Math.max(0, d.unit === '%' ? d.n / 100 : d.n));
}

/** Whether a fill or stroke value puts down paint. */
export const paints = (v: string | undefined): boolean => {
  const p = v?.trim().toLowerCase();
  return p !== undefined && p !== 'none' && p !== 'transparent';
};

const fn = (name: string, a: readonly number[], len: (i: number) => number, ang: (i: number) => number): Affine | undefined => {
  switch (name) {
    case 'matrix': return a.length === 6 ? [a[0]!, a[1]!, a[2]!, a[3]!, a[4]!, a[5]!] : undefined;
    case 'translate': return a.length <= 2 ? translate(len(0), a.length > 1 ? len(1) : 0) : undefined;
    case 'translatex': return translate(len(0), 0);
    case 'translatey': return translate(0, len(0));
    case 'scale': return a.length <= 2 ? scale(a[0]!, a[1] ?? a[0]!) : undefined;
    case 'scalex': return scale(a[0]!, 1);
    case 'scaley': return scale(1, a[0]!);
    case 'rotate': {
      if (a.length === 1) return rotate(ang(0));
      if (a.length !== 3) return undefined;
      return multiply(translate(a[1]!, a[2]!), multiply(rotate(ang(0)), translate(-a[1]!, -a[2]!)));
    }
    case 'skewx': return [1, 0, Math.tan(ang(0)), 1, 0, 0];
    case 'skewy': return [1, Math.tan(ang(0)), 0, 1, 0, 0];
    case 'skew': return a.length <= 2 ? [1, Math.tan(a.length > 1 ? ang(1) : 0), Math.tan(ang(0)), 1, 0, 0] : undefined;
    default: return undefined;
  }
};

/**
 * A `transform` attribute or CSS `transform` as one affine. Lengths are plain or `px` and angles plain or in deg,
 * rad, grad or turn; a percentage, a 3D function or anything else unread leaves the result inexact.
 */
export function readTransform(v: string | undefined): ReadTransform {
  let m = identity();
  if (v === undefined || v.trim() === '' || v.trim().toLowerCase() === 'none') return { m, exact: true };
  let exact = true;
  let rest = v;
  for (const call of v.matchAll(/([a-zA-Z0-9]+)\s*\(([^)]*)\)/g)) {
    rest = rest.replace(call[0], ' ');
    const args = call[2]!.trim().split(/\s*,\s*|\s+/).filter((s) => s !== '').map(dimension);
    if (args.some((d) => d === undefined)) { exact = false; continue; }
    const ds = args as { n: number; unit: string }[];
    const len = (i: number) => {
      const d = ds[i]!;
      if (d.unit === '' || d.unit === 'px') return d.n;
      exact = false;
      return 0;
    };
    const ang = (i: number) => {
      const k = getOwn(ANGLE, ds[i]!.unit);
      if (k !== undefined) return ds[i]!.n * k;
      exact = false;
      return 0;
    };
    const name = call[1]!.toLowerCase();
    const plain = name === 'matrix' || name.startsWith('scale');
    if (ds.length === 0 || (plain && ds.some((d) => d.unit !== ''))) { exact = false; continue; }
    const step = fn(name, ds.map((d) => d.n), len, ang);
    if (step) m = multiply(m, step);
    else exact = false;
  }
  if (!/^[\s,]*$/.test(rest)) exact = false;
  return { m, exact };
}

/** `transform-origin` applied to `t`, read when it is two plain or `px` lengths; otherwise inexact. */
export function aboutOrigin(t: ReadTransform, origin: string | undefined): ReadTransform {
  if (origin === undefined) return t;
  const parts = origin.trim().split(/\s+/);
  const [x, y] = parts.map((p) => length(p, NaN));
  if (parts.length > 3 || x === undefined || y === undefined || !Number.isFinite(x) || !Number.isFinite(y)) {
    return { m: t.m, exact: false };
  }
  return { m: multiply(translate(x, y), multiply(t.m, translate(-x, -y))), exact: t.exact };
}

/** The affine a nested viewport's `viewBox` and `preserveAspectRatio` put its content through, onto `w` × `h`. */
export function viewBoxMap(vb: readonly number[], w: number, h: number, par: string | undefined): Affine {
  const [vx, vy, vw, vh] = vb as [number, number, number, number];
  const [align = 'xMidYMid', mode = 'meet'] = (par ?? '').trim().split(/\s+/).filter((s) => s !== 'defer');
  let [sx, sy] = [w / vw, h / vh];
  if (align !== 'none') sx = sy = mode === 'slice' ? Math.max(sx, sy) : Math.min(sx, sy);
  const shift = (key: string, room: number) => (align.includes(`${key}Mid`) ? room / 2 : align.includes(`${key}Max`) ? room : 0);
  const tx = align === 'none' ? 0 : shift('x', w - vw * sx);
  const ty = align === 'none' ? 0 : shift('Y', h - vh * sy);
  return [sx, 0, 0, sy, tx - vx * sx, ty - vy * sy];
}

/**
 * A `stroke-dasharray` as the renderer draws it: undefined for a solid stroke (none, all zero, or an invalid list),
 * an odd list repeated, and `null` for a list holding a length that cannot be read.
 */
export function dashArray(v: string | undefined, ref: number): number[] | undefined | null {
  if (v === undefined || v.trim().toLowerCase() === 'none') return undefined;
  const parts = v.trim().split(/\s*,\s*|\s+/).filter((s) => s !== '');
  const ls = parts.map((p) => length(p, ref));
  if (ls.some((l) => l === undefined)) return null;
  const ns = ls as number[];
  if (ns.some((n) => n < 0 || !Number.isFinite(n)) || ns.every((n) => n === 0)) return undefined;
  return ns.length % 2 ? [...ns, ...ns] : ns;
}

/** How far `m` shrinks a unit length in the direction it shrinks most, and stretches one where it stretches most. */
export function stretches(m: Affine): { min: number; max: number } {
  const [a, b, c, d] = m;
  const p = Math.hypot((a + d) / 2, (b - c) / 2);
  const q = Math.hypot((a - d) / 2, (b + c) / 2);
  return { min: Math.abs(p - q), max: p + q };
}
