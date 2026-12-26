/**
 * fast-check arbitraries shared by p-touch's property tests: labels of commands the `.lbx` writer states as
 * objects. Test-only: nothing in the package imports it.
 */
import * as fc from 'fast-check';
import { mat3, PathBuilder } from '@weasel-js/geom';
import type { DrawCommand } from '@weasel-js/renderer';
import type { ResolvedRun } from '@weasel-js/text';
import type { BrushConfig, LabelObject, PenConfig } from 'bil-lbx';
import { TAPES } from './tape';

/** `{ numRuns: n }`, or the count in `WEASEL_PBT_RUNS` when it is a whole number above `n`: a deep run on the fleet
 *  raises every property's at once, from a fresh seed. A lower count is ignored, since each property's coverage floors were set for its own. */
export function runs(n: number): { numRuns: number; seed?: number } {
  const deep = Number(globalThis.process?.env?.WEASEL_PBT_RUNS);
  return Number.isSafeInteger(deep) && deep > n ? { numRuns: deep, seed: (Math.random() * 2 ** 32) | 0 } : { numRuns: n };
}

/** A test timeout for a property costing about `msPerRun` a run, at the count {@link runs} settles on. */
export function timeoutFor(n: number, msPerRun: number): number {
  return Math.max(5_000, runs(n).numRuns * msPerRun);
}

export const tape = fc.constantFrom(...TAPES);

/** A finite coordinate, small, huge, or fractional. */
export const coord = fc.oneof(
  fc.double({ min: -500, max: 500, noNaN: true, noDefaultInfinity: true }),
  fc.integer({ min: -200, max: 200 }),
  fc.double({ min: -1e9, max: 1e9, noNaN: true, noDefaultInfinity: true }),
);
/** A coordinate past a label's start: most shapes at one stay on the label, so the writer states them as objects. */
const onLabel = fc.double({ min: 10, max: 400, noNaN: true });
const extent = fc.oneof(fc.double({ min: 0.01, max: 300, noNaN: true }), fc.integer({ min: 1, max: 100 }));

/** Text as a label holds it: XML's specials, line breaks of every kind, controls, astral and lone surrogates. */
export const labelText = fc.oneof(
  { weight: 3, arbitrary: fc.string({ unit: 'grapheme', maxLength: 10 }) },
  { weight: 2, arbitrary: fc.string({ unit: 'binary', maxLength: 10 }) },
  {
    weight: 3,
    arbitrary: fc.array(fc.constantFrom('a', '<', '>', '&', '"', "'", '&amp;', ']]>', '\n', '\r', '\r\n', '\t', '\u0001', '\u2028', '😀', '\ud800', ' ', '  '), { maxLength: 8 })
      .map((a) => a.join('')),
  },
);

const color = fc.constantFrom('#000000', '#ffffff', 'red', '#123456', 'rgb(10, 200, 30)');

export const solidRect: fc.Arbitrary<DrawCommand> = fc.record({
  x: fc.oneof(coord, onLabel), y: coord, width: fc.oneof(extent, extent.map((e) => -e)), height: fc.oneof(extent, extent.map((e) => -e)),
  fill: fc.option(color, { nil: undefined }), stroke: fc.option(fc.tuple(color, extent), { nil: undefined }),
}).filter((r) => r.fill !== undefined || r.stroke !== undefined).map((r) => ({
  kind: 'path',
  path: { kind: 'rect', x: r.x, y: r.y, width: r.width, height: r.height },
  ...(r.fill ? { fill: { paint: { color: r.fill } } } : {}),
  ...(r.stroke ? { stroke: { paint: { color: r.stroke[0] }, width: r.stroke[1] } } : {}),
}));

export const polyline: fc.Arbitrary<DrawCommand> = fc.record({
  points: fc.oneof(
    fc.array(fc.tuple(coord, coord), { minLength: 2, maxLength: 5 }),
    fc.tuple(fc.tuple(coord, coord), fc.tuple(coord, coord)),
    fc.tuple(fc.tuple(onLabel, coord), fc.tuple(onLabel, coord)),
  ),
  color, width: fc.oneof(fc.double({ min: 0.01, max: 8, noNaN: true }), fc.integer({ min: 1, max: 8 })), cap: fc.constantFrom('butt' as const, 'round' as const, 'square' as const),
  join: fc.constantFrom('miter' as const, 'miter' as const, 'round' as const, 'bevel' as const),
  miterLimit: fc.option(fc.double({ min: 1, max: 1e4, noNaN: true }), { nil: undefined }),
}).map(({ points, color, width, cap, join, miterLimit }) => {
  const b = new PathBuilder().moveTo(points[0]![0], points[0]![1]);
  for (const [x, y] of points.slice(1)) b.lineTo(x, y);
  return { kind: 'path', path: b.build(), stroke: { paint: { color }, width, cap, join, miterLimit } };
});

const run = (text: string, over: Partial<ResolvedRun>): ResolvedRun => ({
  text, fontFamily: 'Helvetica', fontSize: 12, fontWeight: 400, fontStyle: 'normal',
  fill: { paint: { color: '#000000' } }, letterSpacing: 0, underline: false, strikethrough: false,
  overline: false, baselineShift: 0, ...over,
} as ResolvedRun);

export const textBox: fc.Arbitrary<DrawCommand> = fc.record({
  texts: fc.array(labelText, { minLength: 1, maxLength: 3 }),
  family: fc.oneof(fc.constantFrom('Helvetica', 'Noto Sans "CJK"', 'A&B <Mono>', ''), labelText),
  size: extent, weight: fc.constantFrom(400, 700, 300), italic: fc.boolean(), underline: fc.boolean(),
  x: coord, y: coord, width: extent, height: extent, wrap: fc.boolean(), color, strikethrough: fc.boolean(),
  align: fc.constantFrom('left', 'center', 'right', 'justify', 'start', 'end'),
  verticalAlign: fc.constantFrom('top' as const, 'center' as const, 'bottom' as const),
}).map((t) => ({
  kind: 'text',
  x: t.x, y: t.y, width: t.width, height: t.height, maxWidth: t.wrap ? t.width : Infinity,
  style: {}, align: t.align as never, verticalAlign: t.verticalAlign,
  runs: t.texts.map((text) => run(text, {
    fontFamily: t.family, fontSize: t.size, fontWeight: t.weight, fontStyle: t.italic ? 'italic' : 'normal', underline: t.underline,
    strikethrough: t.strikethrough,
    fill: { paint: { color: t.color } },
  })),
} as DrawCommand));

/** An axis-aligned map with no flip: what the writer places objects through. */
export const axisGroup = (children: fc.Arbitrary<DrawCommand[]>): fc.Arbitrary<DrawCommand> =>
  fc.record({ sx: fc.double({ min: 0.1, max: 10, noNaN: true }), tx: coord, ty: coord, children })
    .map(({ sx, tx, ty, children }) => ({ kind: 'group', transform: mat3.scaled(mat3.translated(mat3.identity(), tx, ty), sx, sx), children }));

export const objectCommand: fc.Arbitrary<DrawCommand> = fc.oneof(
  solidRect, polyline, textBox, axisGroup(fc.array(fc.oneof(solidRect, polyline, textBox), { maxLength: 3 })),
);

/** A pen as a file holds it: none for one that draws nothing, which reads back as none, and the serializer's
 *  widths and color where it leaves them out. */
const pen = (v: PenConfig | undefined): PenConfig | undefined =>
  !v || v.style === 'NULL' ? undefined : { widthX: 0.5, widthY: 0.5, color: '#000000', ...v };
const brush = (v: BrushConfig | undefined): BrushConfig | undefined =>
  !v || v.style === 'NULL' ? undefined : { color: '#000000', ...v };

/**
 * What of an object a P-touch round trip has to keep: the whole object, so a field the writer gains is compared
 * without being listed here. Only what differs after parsing for no fault of the writer's is normalized: a field
 * either side leaves out is given the value the file holds for it (the serializer's default, which the parser drops
 * or reads back), and a pen or brush that draws nothing is none.
 */
export function shape(o: LabelObject): Record<string, unknown> {
  const p = o.position;
  const common = {
    position: { ...p, angle: p.angle ?? 0, anchor: p.anchor ?? 'TOPLEFT', flip: p.flip ?? 'NONE' },
    pen: pen(o.pen), brush: brush(o.brush), objectName: o.objectName ?? '',
  };
  switch (o.type) {
    case 'text':
      return {
        ...o, ...common, lock: o.lock ?? 0,
        font: { width: 0, charSet: 0, pitchAndFamily: 2, ...o.font, weight: o.font.weight ?? 400, italic: !!o.font.italic },
        textStyle: { effect: 'NOEFFECT', underline: 0, strikeout: 0, color: '#000000', ...o.textStyle },
        control: o.control ?? 'AUTOLEN', horizontalAlignment: o.horizontalAlignment ?? 'LEFT',
        verticalAlignment: o.verticalAlignment ?? 'CENTER', inLineAlignment: o.inLineAlignment ?? 'BASELINE',
        lineSpace: o.lineSpace ?? 0, charSpace: o.charSpace ?? 0, vertical: !!o.vertical,
        // The serializer writes an omitted `shrink` as true and the parser drops a false one, so neither side's
        // omission names one value; the writer states it, and an omission is read as the parser reads it.
        shrink: !!o.shrink, autoLF: !!o.autoLF,
      };
    case 'rect':
      return { ...o, ...common, lock: o.lock ?? 2, shape: o.shape ?? 'RECTANGLE', roundnessX: o.roundnessX ?? 0, roundnessY: o.roundnessY ?? 0 };
    case 'line':
      // The parser drops a `NONE` end, and the writer states every end.
      return { ...o, ...common, lock: o.lock ?? 2, arrowBegin: o.arrowBegin ?? 'NONE', arrowEnd: o.arrowEnd ?? 'NONE' };
    case 'image': {
      // The serializer names the bitmap's file for its place in the label, which the writer does not choose.
      const { originalName: _named, ...image } = o;
      return {
        ...image, ...common, lock: o.lock ?? 2, effect: o.effect ?? 'MONO', monoOperation: o.monoOperation ?? 'ERRORDIFFUSION',
        ditherKind: o.ditherKind ?? 'MESH', brightness: o.brightness ?? 50, contrast: o.contrast ?? 50, threshold: o.threshold ?? 128,
        transparent: o.transparent?.flag ? o.transparent : undefined,
      };
    }
    default:
      return { ...o, ...common, lock: o.lock ?? 0 };
  }
}

export const finiteDeep = (v: unknown): boolean =>
  typeof v === 'number' ? Number.isFinite(v)
  : Array.isArray(v) ? v.every(finiteDeep)
  : v !== null && typeof v === 'object' && !(v instanceof Uint8Array) ? Object.values(v).every(finiteDeep)
  : true;
