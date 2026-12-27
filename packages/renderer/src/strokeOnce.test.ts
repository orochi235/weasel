/** A stroke that runs over itself paints each pixel once, whatever was drawn before it. */
import { describe, expect, it } from 'vitest';
import { pathFromD, polygonFromPoints } from '@weasel-js/geom';
import type { CommandStroke } from '@weasel-js/paint';
import type { DrawCommand } from './DrawCommand';
import { dispatch, flushBatch } from './draw';
import { createRecorderCtx, isBatchBuild } from './testing/recorderCtx';

const EIGHT = pathFromD('M 0 0 L 100 100 L 100 0 L 0 100');
const ZIGZAG = pathFromD('M 0 0 L 100 20 L 0 40 L 100 60');
const RAMP = [1, 0, 0, 1, 0, 1, 0, 1, 0, 0, 1, 1, 1, 1, 0, 1];
const before: DrawCommand = { kind: 'path', path: { kind: 'rect', x: 200, y: 0, width: 5, height: 5 }, fill: { paint: { color: '#00f' } } };

const stroked = (path: typeof EIGHT, stroke: Partial<CommandStroke>): DrawCommand =>
  ({ kind: 'path', path, stroke: { width: 8, paint: { color: '#ff0000' }, ...stroke } }) as DrawCommand;

/** How many draws the batch made of `commands`, and the stencil operation of every other one. */
function draws(commands: DrawCommand[], withClips = true): { batched: number; own: string[] } {
  const { ctx, calls, gl } = createRecorderCtx();
  if (!withClips) Object.defineProperty(ctx.batchVariants!, 'trimClip', { value: false });
  for (const cmd of commands) dispatch(ctx, cmd);
  flushBatch(ctx);
  const names = new Map<number, string>([[gl.REPLACE, 'mark'], [gl.INVERT, 'paint once'], [gl.KEEP, 'paint']]);
  let program: unknown, on = false, pass = 'paint', batched = 0;
  const own: string[] = [];
  for (const { name, args } of calls) {
    if (name === 'useProgram') program = args[0];
    if ((name === 'enable' || name === 'disable') && args[0] === gl.STENCIL_TEST) on = name === 'enable';
    if (name === 'stencilOp') pass = names.get(args[2] as number) ?? String(args[2]);
    if (name !== 'drawElements') continue;
    if (isBatchBuild(ctx, program)) batched++;
    else own.push(on ? pass : 'paint');
  }
  return { batched, own };
}

describe('a stroke that crosses itself', () => {
  it.each<[string, Partial<CommandStroke>]>([
    ['translucent', { paint: { color: '#ff0000', opacity: 0.5 } }],
    ['with vertex colors', { vertexColors: RAMP }],
    ['trimmed', { paint: { color: '#ff0000', opacity: 0.5 }, trim: { end: 0.99 } }],
  ])('is marked and painted once, alone and after another draw: %s', (_name, stroke) => {
    for (const withClips of [true, false]) {
      const alone = draws([stroked(EIGHT, stroke)], withClips);
      expect(alone.batched).toBe(0);
      expect(new Set(alone.own)).toEqual(new Set(['mark', 'paint once']));
      expect(draws([before, stroked(EIGHT, stroke)], withClips).own).toEqual(alone.own);
    }
  });

  it('is marked under a group that fades it, and batched where it is opaque', () => {
    expect(draws([{ kind: 'group', alpha: 0.5, children: [stroked(EIGHT, {})] }]).own).toContain('mark');
    expect(draws([before, stroked(EIGHT, {})])).toEqual({ batched: 1, own: [] });
  });
});

it('batches a translucent stroke that never crosses itself with what is around it', () => {
  const stroke = { paint: { color: '#ff0000', opacity: 0.5 } };
  expect(draws([before, stroked(ZIGZAG, stroke), before])).toEqual({ batched: 1, own: [] });
  expect(draws([before, stroked(ZIGZAG, { vertexColors: RAMP }), before])).toEqual({ batched: 1, own: [] });
});

describe('an aligned stroke whose cut is too large for a run', () => {
  /** A closed ring of 48 corners, every other one at `dent` of the radius. */
  const ring = (dent: number) => polygonFromPoints(Array.from({ length: 48 }, (_, k) => {
    const r = k % 2 ? dent : 1, a = (k * Math.PI) / 24;
    return { x: 48 + 36 * r * Math.cos(a), y: 40 + 31 * r * Math.sin(a) };
  }));
  const stroke: Partial<CommandStroke> = { width: 5, align: 'outer', join: 'miter', paint: { color: '#ff0000', opacity: 0.5 } };

  it('draws once, unmarked, where its ribbon never runs over itself', () => {
    expect(draws([before, stroked(ring(1), stroke)])).toEqual({ batched: 1, own: ['paint'] });
  });

  it('is marked where its ribbon runs over itself', () => {
    expect(draws([before, stroked(ring(0.8), stroke)])).toEqual({ batched: 1, own: ['mark', 'paint once'] });
  });
});
