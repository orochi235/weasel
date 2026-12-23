import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PATH_C as C, PATH_M as M, PATH_Z as Z } from '@weasel-js/geom';
import type { DrawCommand } from './DrawCommand';
import { createGLRecorder } from './testing/glRecorder';
import { WeaselRenderer } from './WeaselRenderer';

const resolved = vi.hoisted(() => [] as number[]);
vi.mock('./draw/flattenTolerance', async (importOriginal) => {
  const real = await importOriginal<typeof import('./draw/flattenTolerance')>();
  return {
    ...real,
    worldFlattenTolerance: (...args: Parameters<typeof real.worldFlattenTolerance>) => {
      const tolerance = real.worldFlattenTolerance(...args);
      resolved.push(tolerance);
      return tolerance;
    },
  };
});

const CURVE: DrawCommand = {
  kind: 'group', pickId: 1, children: [{
    kind: 'path',
    path: {
      kind: 'polygon', commands: new Uint8Array([M, C, Z]),
      coords: new Float32Array([0, 0, 40, -40, 80, 60, 90, 50]), fillRule: 'nonzero',
    },
    fill: { paint: { kind: 'solid', color: '#000' } },
  }],
};

describe('a pixel flatten tolerance on a tile whose edges round', () => {
  beforeEach(() => { resolved.length = 0; });

  // 101 CSS px at dpr 1.25 is 126 device px from x = 0 and 127 from x = 1.
  it.each([[0, 126], [1, 127]])('stays within the error asked for at x = %s, in color and id frames', (x, width) => {
    const { gl } = createGLRecorder({ drawingBufferWidth: 400, drawingBufferHeight: 400 });
    const px = 1.25;
    const r = new WeaselRenderer({ gl, width: 101, height: 100, dpr: 1.25, flattenTolerance: { px } });
    r.setTarget({ origin: { x, y: 0 } });
    r.render([CURVE]);
    const inColor = resolved.length;
    r.renderIds([CURVE]);
    expect(inColor).toBeGreaterThan(0);
    expect(resolved.length).toBeGreaterThan(inColor);
    for (const tolerance of resolved) expect(tolerance * (width / 101)).toBeLessThanOrEqual(px);
  });
});
