import { describe, it, expect, vi } from 'vitest';
import { createGLRecorder } from './testing/glRecorder';
import { WeaselRenderer } from './WeaselRenderer';
import type { DrawCommand } from './DrawCommand';
import { stencilledEvenOdd } from './testing/stencilledEvenOdd';

const rect = (x: number): DrawCommand => ({
  kind: 'path',
  path: { kind: 'rect', x, y: 0, width: 10, height: 10 },
  fill: { paint: { kind: 'solid', color: '#f00' } },
});

/** An even-odd fill too costly to resolve never joins the solid batch, so it draws where it stands,
 *  through the stencil — and closes any run staged before it. */
const ownDrawFill = {
  kind: 'path',
  path: stencilledEvenOdd({
    kind: 'polygon',
    commands: new Uint8Array([0, 1, 1, 3]),
    coords: new Float32Array([0, 0, 10, 0, 0, 10]),
  }),
  fill: { paint: { color: '#f00' } },
} as unknown as DrawCommand;

function drawCallsIn(rec: ReturnType<typeof createGLRecorder>): number {
  return rec.calls.filter((c) => c.name === 'drawElements' || c.name === 'drawArrays').length;
}

describe('WeaselRenderer frame stats', () => {
  it('counts every GL draw the frame issued', () => {
    const rec = createGLRecorder();
    const r = new WeaselRenderer({ gl: rec.gl, width: 100, height: 100, dpr: 1 });
    rec.reset();
    r.render([rect(0), ownDrawFill, rect(20)]);
    const drawn = drawCallsIn(rec);
    expect(drawn).toBeGreaterThan(1);
    expect(r.lastFrameStats().drawCalls).toBe(drawn);
    expect(r.lastFrameStats().ms).toBeGreaterThanOrEqual(0);
  });

  it('starts every frame from zero', () => {
    const rec = createGLRecorder();
    const r = new WeaselRenderer({ gl: rec.gl, width: 100, height: 100, dpr: 1 });
    r.render([rect(0), ownDrawFill]);
    rec.reset();
    r.render([rect(0)]);
    expect(r.lastFrameStats().drawCalls).toBe(drawCallsIn(rec));
  });

  it('splits the count across spans, a staged run counting toward the span that closes it', () => {
    const rec = createGLRecorder();
    const r = new WeaselRenderer({ gl: rec.gl, width: 100, height: 100, dpr: 1 });
    rec.reset();
    r.render([rect(0), ownDrawFill, rect(20)], undefined, {
      spans: [
        { id: 'staged', start: 0, end: 1 },
        { id: 'closer', start: 1, end: 2 },
        { id: 'tail', start: 2, end: 3 },
      ],
    });
    const stats = r.lastFrameStats();
    const byId = Object.fromEntries(stats.spans.map((s) => [s.id, s.drawCalls]));
    // The rect only stages; the fill flushes it and then draws itself.
    expect(byId.staged).toBe(0);
    expect(byId.closer).toBeGreaterThanOrEqual(2);
    // The last rect is drawn by the end-of-stream flush, inside the last span.
    expect(byId.tail).toBe(1);
    expect(byId.staged + byId.closer + byId.tail).toBe(stats.drawCalls);
  });

  it('counts the closing flush toward the span of the last command, not an empty span after it', () => {
    const rec = createGLRecorder();
    const r = new WeaselRenderer({ gl: rec.gl, width: 100, height: 100, dpr: 1 });
    r.render([rect(0)], undefined, {
      spans: [{ id: 'rect', start: 0, end: 1 }, { id: 'empty', start: 1, end: 1 }],
    });
    const byId = Object.fromEntries(r.lastFrameStats().spans.map((s) => [s.id, s.drawCalls]));
    expect(byId).toEqual({ rect: 1, empty: 0 });
  });

  it('draws a frame whose span reaches past its last command, cutting the span to it', () => {
    const rec = createGLRecorder();
    const r = new WeaselRenderer({ gl: rec.gl, width: 100, height: 100, dpr: 1 });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    rec.reset();
    r.render([rect(0)], undefined, { spans: [{ id: 'stale', start: 0, end: 2 }] });
    expect(drawCallsIn(rec)).toBe(1);
    expect(r.lastFrameStats().spans).toEqual([expect.objectContaining({ id: 'stale', drawCalls: 1 })]);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('"stale" ends at 2'));
    warn.mockRestore();
  });

  it('reports no spans when none were asked for', () => {
    const rec = createGLRecorder();
    const r = new WeaselRenderer({ gl: rec.gl, width: 100, height: 100, dpr: 1 });
    r.render([rect(0)]);
    expect(r.lastFrameStats().spans).toEqual([]);
  });
});

describe('WeaselRenderer retained surfaces', () => {
  const group = (): DrawCommand => ({ kind: 'group', retain: 'g', children: [rect(0)] });

  it('invalidates a retained surface when the pixel tolerance value changes', () => {
    const rec = createGLRecorder();
    const tolerance = { px: 4 };
    const r = new WeaselRenderer({ gl: rec.gl, width: 100, height: 100, dpr: 1, flattenTolerance: tolerance });
    const cmds = [group()];
    r.render(cmds);
    r.setFlattenTolerance({ px: 4 });
    r.render(cmds);
    expect(r.lastFrameStats().retained.composited).toBe(1);
    r.setFlattenTolerance(tolerance);
    r.render(cmds);
    tolerance.px = 0.25;
    r.setFlattenTolerance(tolerance);
    r.render(cmds);
    expect(r.lastFrameStats().retained.redrawn).toBe(1);
  });

  it('draws a retained group again after the image minification changes', () => {
    const rec = createGLRecorder();
    const r = new WeaselRenderer({ gl: rec.gl, width: 100, height: 100, dpr: 1, imageMinification: 'auto' });
    const cmds = [group()];
    r.render(cmds);
    r.render(cmds);
    expect(r.lastFrameStats().retained.composited).toBe(1);
    r.setImageMinification('linear');
    r.render(cmds);
    expect(r.lastFrameStats().retained.redrawn).toBe(1);
  });

  it('draws a retained group again once a tile among its children is released', () => {
    const rec = createGLRecorder();
    const r = new WeaselRenderer({ gl: rec.gl, width: 100, height: 100, dpr: 1 });
    const tile = r.tiles.bake([rect(0)], 16)!;
    const cmds: DrawCommand[] = [{ kind: 'group', retain: 't', children: [{ kind: 'tile', tile, x: 0, y: 0, width: 16, height: 16 }] }];
    r.render(cmds);
    r.render(cmds);
    expect(r.lastFrameStats().retained.composited).toBe(1);
    r.tiles.release(tile);
    r.render(cmds);
    expect(r.lastFrameStats().retained.redrawn).toBe(1);
  });

  it('draws a retained group again once a bitmap among its children is closed', () => {
    const rec = createGLRecorder();
    const r = new WeaselRenderer({ gl: rec.gl, width: 100, height: 100, dpr: 1 });
    const bitmap = { width: 4, height: 4 };
    const image = bitmap as unknown as ImageBitmap;
    const cmds: DrawCommand[] = [{ kind: 'group', retain: 'i', children: [{ kind: 'image', image, x: 0, y: 0, width: 4, height: 4 }] }];
    r.render(cmds);
    r.render(cmds);
    expect(r.lastFrameStats().retained.composited).toBe(1);
    bitmap.width = bitmap.height = 0;
    r.render(cmds);
    expect(r.lastFrameStats().retained.redrawn).toBe(1);
  });
});
