import { afterEach, describe, expect, it } from 'vitest';
import { mat3, PATH_L, PATH_M, PATH_Z } from '@weasel-js/geom';
import type { ColorRamp, GradientPaint, Paint } from '@weasel-js/paint';
import { buildGradientRamp } from '../cache/GradientRampAtlas';
import type { DrawCommand } from '../DrawCommand';
import { registerPaintDrawKind } from '../paintKinds';
import { createGLRecorder } from '../testing/glRecorder';
import { stencilledEvenOdd } from '../testing/stencilledEvenOdd';
import { WeaselRenderer } from '../WeaselRenderer';
import type { DrawContext } from './drawContext';
import { batchPaint } from './gradient';

type Blend = Pick<GradientPaint, 'stops' | 'interpolate' | 'hue'>;

const PLAIN: Blend = { stops: [{ offset: 0, color: '#f00' }, { offset: 1, color: '#00f' }], interpolate: 'hsl' };
const LONGER: Blend = { ...PLAIN, hue: 'longer' };
const EASED: Blend = { ...PLAIN, stops: [PLAIN.stops[0]!, { offset: 1, color: '#00f', ease: { steps: 3 } }] };
const RAMPS = [PLAIN, LONGER, EASED];

const gradient = (blend: Blend) => ({ kind: 'linear-gradient', units: 'world', from: { x: 0, y: 0 }, to: { x: 10, y: 0 }, ...blend }) as const;

/** Kept out of the batch by its even-odd rule. */
const SQUARE = stencilledEvenOdd({
  kind: 'polygon', commands: new Uint8Array([PATH_M, PATH_L, PATH_L, PATH_L, PATH_Z]), coords: new Float32Array([0, 0, 10, 0, 10, 10, 0, 10]),
});

const TEXELS = RAMPS.map((ramp) => new Uint8Array(buildGradientRamp(ramp)));

/** The ramps a frame of `commands` bakes, as texels in the order they were written. A frame that throws leaves in
 *  `recorder` what it wrote before it did. */
function baked(commands: DrawCommand[], recorder = createGLRecorder()): Uint8Array[] {
  const r = new WeaselRenderer({ gl: recorder.gl, width: 100, height: 100, dpr: 1 });
  recorder.reset();
  r.render(commands);
  return rowsWritten(recorder);
}

function rowsWritten(recorder: ReturnType<typeof createGLRecorder>): Uint8Array[] {
  return recorder.calls.filter((c) => c.name === 'texSubImage2D' && c.args[4] === 256 && c.args[5] === 1).map((c) => new Uint8Array(c.args[8] as Uint8Array));
}

describe('a gradient\'s hue direction and easings', () => {
  let unregister = (): void => {};
  afterEach(() => unregister());

  it('reach the ramp a batched fill samples', () => {
    const fills = RAMPS.map((ramp): DrawCommand => ({ kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 10, height: 10 }, fill: { paint: gradient(ramp) } }));
    expect(baked(fills)).toEqual(TEXELS);
  });

  it('reach the ramp a fill drawn on its own samples', () => {
    const fills = RAMPS.map((ramp): DrawCommand => ({ kind: 'path', path: SQUARE, fill: { paint: gradient(ramp) } }));
    expect(baked(fills)).toEqual(TEXELS);
  });

  it('reach the ramp a registered paint kind asks for, each at a row of its own', () => {
    const rows: number[] = [];
    unregister = registerPaintDrawKind({
      id: 'ramp-probe',
      bind: (ctx) => { rows.push(...RAMPS.map((ramp) => ctx.ramp(ramp).v)); return null; },
    });
    const texels = baked([{ kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 10, height: 10 }, fill: { paint: { kind: 'ramp-probe' } as unknown as Paint } } as DrawCommand]);
    expect(texels).toEqual(TEXELS);
    expect(new Set(rows).size).toBe(RAMPS.length);
  });
});

it('stages a gradient paint as its own ramp, with nothing copied', () => {
  const ctx = { state: { transform: mat3.identity(), paintFrame: mat3.identity() } } as unknown as DrawContext;
  const paint = gradient(PLAIN);
  expect((batchPaint(ctx, paint, false) as { ramp: ColorRamp }).ramp).toBe(paint);
});

it('names a color it cannot read, writing no row for the ramp', () => {
  const recorder = createGLRecorder();
  const fill = (color: string) => ({ paint: gradient({ stops: [{ offset: 0, color }, { offset: 1, color: '#fff' }] }) });
  const draw = (color: string) => baked([{ kind: 'path', path: { kind: 'rect', x: 0, y: 0, width: 10, height: 10 }, fill: fill(color) }], recorder);
  expect(() => draw('var(--a)')).toThrow(/var\(--a\)/);
  expect(rowsWritten(recorder)).toEqual([]);
  expect(draw('#f00')).toHaveLength(1);
});
