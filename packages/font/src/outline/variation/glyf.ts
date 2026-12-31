/**
 * Glyph records of a TrueType `glyf` table, read into points and components and written back. Reading throws a
 * `RangeError` on a record that runs past the table, which `readGlyphs` answers as `null`.
 */

import { tableOf } from '../container/sfnt';
import { inRange } from './inRange';

/** Outline points in font units; `on[i]` is 1 for a point on the curve. */
export interface Points {
  xs: Float64Array;
  ys: Float64Array;
  on: Uint8Array;
  /** The index of each contour's last point, ascending. */
  ends: number[];
}

/** One component of a composite glyph. */
export interface Component {
  flags: number;
  gid: number;
  /** The two arguments: an offset when `flags` has {@link ARGS_ARE_XY}, else the point numbers to match. */
  args: [number, number];
  /** `xScale, scale01, scale10, yScale`, 1 being 16384. */
  matrix: [number, number, number, number];
}

/** One `glyf` record as read: empty, a simple outline with its points, or a composite of other glyphs. */
export type Glyph =
  | { kind: 'empty' }
  | { kind: 'simple'; points: Points; instructions: Uint8Array }
  | { kind: 'composite'; components: Component[]; instructions: Uint8Array };

/** A glyph's bounds, in the order its record states them. */
export interface Bounds { xMin: number; yMin: number; xMax: number; yMax: number }

const ARGS_ARE_WORDS = 0x0001;
export const ARGS_ARE_XY = 0x0002;
const HAS_SCALE = 0x0008;
const MORE_COMPONENTS = 0x0020;
const HAS_XY_SCALE = 0x0040;
const HAS_MATRIX = 0x0080;
const HAS_INSTRUCTIONS = 0x0100;
const hasInstructions = (components: readonly Component[]): boolean =>
  components.some(({ flags }) => (flags & HAS_INSTRUCTIONS) !== 0);
export const USE_MY_METRICS = 0x0200;
const OVERLAP_COMPOUND = 0x0400;

const ON_CURVE = 0x01;
const X_SHORT = 0x02;
const Y_SHORT = 0x04;
const REPEAT = 0x08;
const X_SAME = 0x10;
const Y_SAME = 0x20;
const OVERLAP_SIMPLE = 0x40;

/** A font's glyph records by id. */
export interface GlyphReader {
  count: number;
  /** `null` for a glyph whose record cannot be read. */
  read(gid: number): Glyph | null;
  /** The bounds a glyph's record states; zeros for an empty glyph or one that cannot be read. */
  boundsOf(gid: number): Bounds;
}

/** The glyphs of `sfnt`, or `null` when it has no `glyf`, `loca`, `head` and `maxp` to find them by. */
export function readGlyphs(sfnt: ArrayBuffer): GlyphReader | null {
  const [glyf, loca, head, maxp] = ['glyf', 'loca', 'head', 'maxp'].map((tag) => tableOf(sfnt, tag));
  if (!glyf || !loca || !head || !maxp || head.byteLength < 52 || maxp.byteLength < 6) return null;
  const count = maxp.getUint16(4);
  const long = head.getInt16(50) !== 0;
  const offsetAt = (i: number) => (long ? loca.getUint32(i * 4) : loca.getUint16(i * 2) * 2);
  /** The record's bytes, throwing on one outside the table. */
  const record = (gid: number) => {
    const start = offsetAt(gid);
    const end = offsetAt(gid + 1);
    if (gid >= count || end > glyf.byteLength && gid !== count - 1) {
      throw new RangeError('a glyph runs past the glyf table');
    }
    return new DataView(glyf.buffer, glyf.byteOffset + start, Math.min(end, glyf.byteLength) - start);
  };
  return {
    count,
    read: (gid) => inRange(() => parseGlyph(record(gid))),
    boundsOf: (gid) => inRange(() => {
      const v = record(gid);
      return v.byteLength === 0 ? null
        : { xMin: v.getInt16(2), yMin: v.getInt16(4), xMax: v.getInt16(6), yMax: v.getInt16(8) };
    }) ?? { xMin: 0, yMin: 0, xMax: 0, yMax: 0 },
  };
}

function parseGlyph(v: DataView): Glyph {
  if (v.byteLength === 0) return { kind: 'empty' };
  const contours = v.getInt16(0);
  if (contours < 0) return parseComposite(v);
  return parseSimple(v, contours);
}

const bytesAt = (v: DataView, at: number, length: number): Uint8Array => {
  if (at + length > v.byteLength) throw new RangeError('a glyph runs past its end');
  return new Uint8Array(v.buffer, v.byteOffset + at, length);
};

function parseSimple(v: DataView, contours: number): Glyph {
  const ends = Array.from({ length: contours }, (_, i) => v.getUint16(10 + i * 2));
  if (ends.some((end, i) => i > 0 && end <= ends[i - 1]!)) throw new RangeError('a glyph\'s contours are out of order');
  let at = 10 + contours * 2;
  const instructions = contours === 0 && v.byteLength === at
    ? new Uint8Array(0) : bytesAt(v, at + 2, v.getUint16(at));
  at += 2 + instructions.length;
  const count = (ends.at(-1) ?? -1) + 1;
  const flags = new Uint8Array(count);
  for (let i = 0; i < count;) {
    const flag = v.getUint8(at++);
    const run = flag & REPEAT ? v.getUint8(at++) + 1 : 1;
    if (i + run > count) throw new RangeError('a glyph\'s flags repeat past its last point');
    flags.fill(flag, i, i + run);
    i += run;
  }
  const coordinates = (short: number, same: number) => {
    const out = new Float64Array(count);
    let value = 0;
    for (let i = 0; i < count; i++) {
      const flag = flags[i]!;
      if (flag & short) value += flag & same ? v.getUint8(at++) : -v.getUint8(at++);
      else if (!(flag & same)) { value += v.getInt16(at); at += 2; }
      out[i] = value;
    }
    return out;
  };
  const xs = coordinates(X_SHORT, X_SAME);
  const ys = coordinates(Y_SHORT, Y_SAME);
  return { kind: 'simple', points: { xs, ys, on: flags.map((f) => f & ON_CURVE), ends }, instructions };
}

function parseComposite(v: DataView): Glyph {
  const components: Component[] = [];
  let at = 10;
  let flags: number;
  do {
    flags = v.getUint16(at);
    const gid = v.getUint16(at + 2);
    at += 4;
    const xy = (flags & ARGS_ARE_XY) !== 0;
    const arg = () => {
      const wide = flags & ARGS_ARE_WORDS;
      const n = wide ? (xy ? v.getInt16(at) : v.getUint16(at)) : xy ? v.getInt8(at) : v.getUint8(at);
      at += wide ? 2 : 1;
      return n;
    };
    const args: [number, number] = [arg(), arg()];
    const scale = () => { at += 2; return v.getInt16(at - 2); };
    let matrix: Component['matrix'] = [16384, 0, 0, 16384];
    if (flags & HAS_SCALE) { const s = scale(); matrix = [s, 0, 0, s]; }
    else if (flags & HAS_XY_SCALE) matrix = [scale(), 0, 0, scale()];
    else if (flags & HAS_MATRIX) matrix = [scale(), scale(), scale(), scale()];
    components.push({ flags, gid, args, matrix });
  } while (flags & MORE_COMPONENTS);
  const instructions = hasInstructions(components) ? bytesAt(v, at + 2, v.getUint16(at)) : new Uint8Array(0);
  return { kind: 'composite', components, instructions };
}

/**
 * A glyph's record under `bounds`, its coordinates whole numbers. Its first point, or component, is flagged as
 * overlapping: a variable font's contours may cross, and a rasterizer may otherwise clear where they do.
 */
export function writeGlyph(glyph: Glyph, bounds: Bounds): Uint8Array {
  if (glyph.kind === 'empty') return new Uint8Array(0);
  const out: number[] = [];
  const u16 = (n: number) => out.push((n >> 8) & 0xff, n & 0xff);
  u16(glyph.kind === 'simple' ? glyph.points.ends.length : -1);
  for (const n of [bounds.xMin, bounds.yMin, bounds.xMax, bounds.yMax]) u16(n);
  if (glyph.kind === 'simple') {
    for (const end of glyph.points.ends) u16(end);
    u16(glyph.instructions.length);
    for (const b of glyph.instructions) out.push(b);
    writePoints(glyph.points, out);
  } else {
    glyph.components.forEach((c, i) => {
      u16(c.flags | ARGS_ARE_WORDS | (i === 0 ? OVERLAP_COMPOUND : 0));
      u16(c.gid);
      u16(c.args[0]);
      u16(c.args[1]);
      const [xx, xy, yx, yy] = c.matrix;
      const scales = c.flags & HAS_SCALE ? [xx] : c.flags & HAS_XY_SCALE ? [xx, yy] : c.flags & HAS_MATRIX ? [xx, xy, yx, yy] : [];
      for (const s of scales) u16(s);
    });
    if (hasInstructions(glyph.components)) {
      u16(glyph.instructions.length);
      for (const b of glyph.instructions) out.push(b);
    }
  }
  return new Uint8Array(out);
}

/** The flags and coordinates of `points`, each coordinate the step from the one before in as few bytes as it fits. */
function writePoints({ xs, ys, on }: Points, out: number[]): void {
  const flags: number[] = [];
  const steps: number[][] = [[], []];
  const step = (values: Float64Array, i: number, short: number, same: number, to: number[]): number => {
    const d = values[i]! - (i > 0 ? values[i - 1]! : 0);
    if (d === 0) return same;
    if (Math.abs(d) < 256) { to.push(Math.abs(d)); return d > 0 ? short | same : short; }
    to.push((d >> 8) & 0xff, d & 0xff);
    return 0;
  };
  for (let i = 0; i < xs.length; i++) {
    flags.push(on[i]! | (i === 0 ? OVERLAP_SIMPLE : 0)
      | step(xs, i, X_SHORT, X_SAME, steps[0]!) | step(ys, i, Y_SHORT, Y_SAME, steps[1]!));
  }
  for (let i = 0; i < flags.length;) {
    let run = 1;
    while (run < 256 && flags[i + run] === flags[i]) run++;
    if (run > 1) out.push(flags[i]! | REPEAT, run - 1);
    else out.push(flags[i]!);
    i += run;
  }
  for (const bytes of steps) for (const b of bytes) out.push(b);
}
