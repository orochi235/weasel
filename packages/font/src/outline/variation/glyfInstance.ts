/** A variable TrueType font's glyphs at one instance: their points, components and metrics with `gvar`'s deltas in. */

import { ARGS_ARE_XY, type Bounds, type Glyph, readGlyphs, USE_MY_METRICS } from './glyf';
import { gvarReader } from './tupleVariations';

/** How far each side of a glyph's metrics moves, unrounded. */
export interface PhantomDeltas { left: number; right: number; top: number; bottom: number }

export interface GlyfInstance {
  count: number;
  /** The glyph at the instance, coordinates in whole font units; the default instance's when its deltas are damaged,
   *  and `null` when its own record is. */
  glyph(gid: number): Glyph | null;
  /** The bounds the default instance's record states, which `hmtx` and `vmtx` place the phantom points from. */
  defaultBounds(gid: number): Bounds;
  phantoms(gid: number): PhantomDeltas;
  /** How much further the glyph moves the pen, unrounded. */
  advanceDelta(gid: number): number;
}

const STILL: PhantomDeltas = { left: 0, right: 0, top: 0, bottom: 0 };

/** How deep composites may nest before one is damage: a glyph whose components name it would nest forever. */
const MAX_DEPTH = 16;

/** The instance of `sfnt` at normalized `coords`, or `null` when its outlines are not in `glyf`. Without a `gvar` that
 *  can be read its glyphs are the default instance's. `spend` hears how many deltas each glyph asked for takes. */
export function glyfInstance(
  sfnt: ArrayBuffer, coords: readonly number[], spend: (deltas: number) => void = () => {},
): GlyfInstance | null {
  const glyphs = readGlyphs(sfnt);
  const deltasOf = gvarReader(sfnt, coords, spend);
  if (!glyphs) return null;

  const varied = (gid: number): { glyph: Glyph | null; phantoms: PhantomDeltas | null } => {
    const glyph = glyphs.read(gid);
    const points = glyph?.kind === 'simple' ? glyph.points : null;
    const count = points ? points.xs.length : glyph?.kind === 'composite' ? glyph.components.length : 0;
    const deltas = glyph && deltasOf?.(gid, count, points);
    const at = deltas && moved(glyph, deltas.dx, deltas.dy);
    if (!at || !isWritable(at)) return { glyph, phantoms: null };
    const { dx, dy } = deltas;
    return {
      glyph: at,
      phantoms: { left: dx[count]!, right: dx[count + 1]!, top: dy[count + 2]!, bottom: dy[count + 3]! },
    };
  };

  const phantomsOf = (gid: number, depth: number): PhantomDeltas => {
    const { glyph, phantoms } = varied(gid);
    const lender = glyph?.kind === 'composite' && glyph.components.filter((c) => c.flags & USE_MY_METRICS).at(-1);
    if (lender) return depth < MAX_DEPTH ? phantomsOf(lender.gid, depth + 1) : STILL;
    return phantoms ?? STILL;
  };

  return {
    count: glyphs.count,
    glyph: (gid) => varied(gid).glyph,
    defaultBounds: glyphs.boundsOf,
    phantoms: (gid) => phantomsOf(gid, 0),
    advanceDelta: (gid) => {
      const { left, right } = phantomsOf(gid, 0);
      return right - left;
    },
  };
}

const isInt16 = (n: number): boolean => n >= -32768 && n <= 32767;

/** Does a glyph's record have room for `glyph`'s coordinates? Deltas that take one further are damage. */
function isWritable(glyph: Glyph): boolean {
  if (glyph.kind === 'empty') return true;
  if (glyph.kind === 'composite') return glyph.components.every((c) => c.args.every(isInt16) || !(c.flags & ARGS_ARE_XY));
  return [glyph.points.xs, glyph.points.ys].every((values) =>
    values.every((v, i) => isInt16(v) && isInt16(v - (i > 0 ? values[i - 1]! : 0))));
}

/** `glyph` with a delta added to each point, or to each component placed by an offset. */
function moved(glyph: Glyph, dx: Float64Array, dy: Float64Array): Glyph {
  if (glyph.kind === 'empty') return glyph;
  if (glyph.kind === 'simple') {
    const { xs, ys, on, ends } = glyph.points;
    const add = (values: Float64Array, deltas: Float64Array) => values.map((v, i) => Math.round(v + deltas[i]!));
    return { ...glyph, points: { xs: add(xs, dx), ys: add(ys, dy), on, ends } };
  }
  return {
    ...glyph,
    components: glyph.components.map((c, i) => (c.flags & ARGS_ARE_XY
      ? { ...c, args: [Math.round(c.args[0] + dx[i]!), Math.round(c.args[1] + dy[i]!)] }
      : c)),
  };
}
