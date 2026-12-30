import { afterEach, describe, expect, it } from 'vitest';
import { polygonFromPoints, polylineFromPoints } from '@weasel-js/geom';
import type { DrawCommand } from '../DrawCommand';
import { dispatch } from '../draw';
import { registerPaintDrawKind } from '../paintKinds';
import { VERT_SRC } from '../shaders/pathFill';
import { createRecorderCtx } from '../testing/recorderCtx';
import { createGLRecorder } from '../testing/glRecorder';
import { WeaselRenderer } from '../WeaselRenderer';
import { glProgramHandle } from '../gpu/webgl/GlProgram';

/** Longer than a batch run takes, so the stroke draws from its clipped ribbon. */
const zigzag = polylineFromPoints(Array.from({ length: 1200 }, (_, k) => ({ x: k, y: (k % 2) * 3 })));

const stroke = (fields: object): DrawCommand => ({
  kind: 'path', path: zigzag, stroke: { width: 4, trim: { end: 0.5 }, ...fields },
} as unknown as DrawCommand);

type Calls = ReturnType<typeof createRecorderCtx>['calls'];

/** The program and vertex attribute locations of each draw. */
function draws(calls: Calls): { program: unknown; locations: number[]; at: number }[] {
  let program: unknown = null;
  let vao: unknown = null;
  const enabled = new Map<unknown, number[]>();
  const out: { program: unknown; locations: number[]; at: number }[] = [];
  calls.forEach((c, at) => {
    if (c.name === 'useProgram') program = c.args[0];
    if (c.name === 'bindVertexArray') vao = c.args[0];
    if (c.name === 'enableVertexAttribArray') enabled.set(vao, [...(enabled.get(vao) ?? []), c.args[0] as number]);
    if (c.name === 'drawElements') out.push({ program, locations: enabled.get(vao) ?? [], at });
  });
  return out;
}

describe('a stroke drawn from its clipped ribbon', () => {
  const dispose: (() => void)[] = [];
  afterEach(() => { for (const d of dispose.splice(0)) d(); });

  it("draws a registered kind from positions alone, whatever its name ends in, and clears the trim's mark after it", () => {
    dispose.push(registerPaintDrawKind({
      id: 'app-gradient',
      programs: { 'app-gradient': { glsl: { vert: VERT_SRC, frag: '#version 300 es\nprecision highp float;\nout vec4 o;\nvoid main() { discard; }' } } },
      bind: () => ({ program: 'app-gradient' }),
    } as Parameters<typeof registerPaintDrawKind>[0]));
    const { ctx, calls, gl } = createRecorderCtx();
    dispatch(ctx, stroke({ paint: { kind: 'app-gradient' } }));
    const all = draws(calls);
    const body = all.filter((d) => d.program === all[all.length - 1].program);
    expect(body[0].locations).toEqual([0]);
    const clear = calls.findIndex((c, i) => i > all[all.length - 1].at && c.name === 'clear' && c.args[0] === gl.STENCIL_BUFFER_BIT);
    expect(clear).toBeGreaterThan(0);
  });

  it.each([[0.25], [1], [2]])('stops the shader a device pixel short of a cut at %d device pixels to the CSS pixel', (dpr) => {
    const recorder = createGLRecorder();
    const r = new WeaselRenderer({ gl: recorder.gl, width: 1400, height: 40, dpr });
    const line = polylineFromPoints(Array.from({ length: 1200 }, (_, k) => ({ x: k, y: 10 })));
    r.render([{ kind: 'path', path: line, stroke: { width: 8, paint: { color: '#fff' }, trim: { end: { length: 642.6 } } } }]);
    r.dispose();
    const cuts = recorder.calls.filter((c) => c.name === 'uniform2f').map((c) => c.args[2] as number);
    expect(cuts.some((to) => Math.abs(to - (642.6 - 1 / dpr)) < 1e-3)).toBe(true);
  });

  it('batches a closed vertex-colored stroke whose tessellation fits without the open ribbon variant', () => {
    const segments = Array.from({ length: 35 }, (_, i) => i * 10);
    const points = [
      ...segments.map((x) => ({ x, y: 0 })),
      ...segments.map((y) => ({ x: 350, y })),
      ...segments.map((x) => ({ x: 350 - x, y: 350 })),
      ...segments.map((y) => ({ x: 0, y: 350 - y })),
    ];
    const { ctx, calls } = createRecorderCtx();
    dispatch(ctx, {
      kind: 'path', path: { kind: 'rect', x: 20, y: 20, width: 10, height: 10 },
      fill: { paint: { color: '#000' } },
    });
    const before = ctx.drawBatch.length;
    dispatch(ctx, {
      kind: 'path', path: polygonFromPoints(points),
      stroke: { width: 4, paint: { color: '#fff' }, vertexColors: points.flatMap((_, i) => [i % 2, 0, 0, 1]) },
    });
    expect(draws(calls)).toHaveLength(0);
    expect(ctx.drawBatch.length).toBeGreaterThan(before);
  });

  it('covers a vertex-colored trim in stroke order from start through body to end', () => {
    const { ctx, calls } = createRecorderCtx();
    const vertexColors = Array.from({ length: 1200 }, (_, i) => [i % 2, 0, 0, 1]).flat();
    dispatch(ctx, stroke({ paint: { color: '#fff' }, vertexColors, trim: { start: 0.1, end: 0.5 } }));
    const clipped = glProgramHandle(ctx.batchVariants!.trimmedRibbon(true));
    const cutEnd = glProgramHandle(ctx.pathFillVColor);
    expect(draws(calls).slice(-3).map((draw) => draw.program)).toEqual([cutEnd, clipped, cutEnd]);
  });

  it('colors per vertex through the clip, so what the trim hides paints nothing', () => {
    const { ctx, calls } = createRecorderCtx();
    const vertexColors = Array.from({ length: 1200 }, (_, k) => [k % 2, 0, 0, 1]).flat();
    dispatch(ctx, stroke({ paint: { color: '#fff' }, vertexColors }));
    const clipped = glProgramHandle(ctx.batchVariants!.trimmedRibbon(true));
    const ribbon = draws(calls).filter((d) => d.locations.includes(1) && d.locations.length === 3);
    expect(ribbon).toHaveLength(2);
    for (const d of ribbon) expect(d.program).toBe(clipped);
  });
});
