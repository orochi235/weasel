/**
 * A stroke's markers are drawn by the renderer, sized against the scale the
 * stroke is drawn under — so a `{ px }` head holds its screen size through a
 * zoom, and the ribbon stops short of it by the same resolved size.
 *
 * Both ribbon and head join the solid batch, whose vertices carry the group
 * transform baked in: extents read off them are screen pixels. The head is a
 * test marker painted its own color, so its vertices can be told apart.
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { pathFromD, transformPath, withCorner, type PolygonPath } from '@weasel-js/geom';
import type { Stroke } from '@weasel-js/paint';
import { createGLRecorder } from './testing/glRecorder';
import { WeaselRenderer } from './WeaselRenderer';
import type { DrawCommand } from './DrawCommand';
import { mat3 } from '@weasel-js/geom';
import { FLOATS_PER_VERTEX } from './drawBatch';
import { _resetStrokeMeshCacheForTests } from './cache/strokeMeshCache';
import { registerMarker } from '@weasel-js/stroke';
import { placedMarkerCommands } from './markerCommands';
import type { ResolvedCommandStroke } from './strokeLengths';

const M = 0, L = 1;

function horizontalLine(): PolygonPath {
  return {
    kind: 'polygon',
    commands: new Uint8Array([M, L]),
    coords: new Float32Array([0, 50, 200, 50]),
    fillRule: 'nonzero',
  };
}

/** The built-in arrow's shape and inset, filled green. */
const HEAD = 'test-green-arrow';
const LINE_PAINT = { color: '#ff0000' };

type Recorder = ReturnType<typeof createGLRecorder>;

interface Extent { minX: number; maxX: number; height: number }

/** Screen extents of the batched vertices, split by whether they are green. */
function extents(rec: Recorder): { head: Extent; ribbon: Extent } {
  const boxes = { head: [Infinity, -Infinity, Infinity, -Infinity], ribbon: [Infinity, -Infinity, Infinity, -Infinity] };
  for (const call of rec.calls) {
    if (call.name !== 'bufferSubData') continue;
    const data = call.args[2];
    const count = call.args[4];
    if (!(data instanceof Float32Array) || typeof count !== 'number') continue;
    for (let i = 0; i + FLOATS_PER_VERTEX <= count; i += FLOATS_PER_VERTEX) {
      const b = data[i + 3] > 0.5 ? boxes.head : boxes.ribbon;
      b[0] = Math.min(b[0], data[i]); b[1] = Math.max(b[1], data[i]);
      b[2] = Math.min(b[2], data[i + 1]); b[3] = Math.max(b[3], data[i + 1]);
    }
  }
  const ext = (b: number[]): Extent => ({ minX: b[0], maxX: b[1], height: b[3] - b[2] });
  return { head: ext(boxes.head), ribbon: ext(boxes.ribbon) };
}

describe('renderer — stroke markers', () => {
  let recorder: Recorder;
  let r: WeaselRenderer;
  let dispose: () => void;

  beforeEach(() => {
    _resetStrokeMeshCacheForTests();
    recorder = createGLRecorder();
    r = new WeaselRenderer({ gl: recorder.gl, width: 800, height: 600, dpr: 1 });
    dispose = registerMarker({
      id: HEAD,
      inset: 3,
      fill: { color: '#00ff00' },
      path: ({ size }) => ({
        kind: 'polygon',
        commands: new Uint8Array([M, L, L, 4]),
        coords: new Float32Array([0, 0, -3 * size, -1.5 * size, -3 * size, 1.5 * size]),
        fillRule: 'nonzero',
      }),
    });
  });
  afterEach(() => dispose());

  const frame = (stroke: Stroke, s: number) => {
    recorder.reset();
    r.render([{
      kind: 'group',
      transform: mat3.scaled(mat3.identity(), s, s),
      children: [{ kind: 'path', path: horizontalLine(), stroke }],
    } as DrawCommand]);
    return extents(recorder);
  };

  it('draws the head of a stroke that carries one', () => {
    const { head } = frame({ width: 0.5, paint: LINE_PAINT, markerEnd: { key: HEAD, size: 4 } }, 1);
    expect(head.height).toBeCloseTo(12, 3);
    expect(head.maxX).toBeCloseTo(200, 3);
  });

  it('holds a { px } head at its screen size through a zoom', () => {
    const stroke: Stroke = { width: 0.5, paint: LINE_PAINT, markerEnd: { key: HEAD, size: { px: 8 } } };
    expect(frame(stroke, 1).head.height).toBeCloseTo(24, 3);
    expect(frame(stroke, 4).head.height).toBeCloseTo(24, 3);
  });

  it('stops the ribbon short of a { px } head by its resolved size', () => {
    const stroke: Stroke = { width: 0.5, paint: LINE_PAINT, markerEnd: { key: HEAD, size: { px: 8 } } };
    expect(frame(stroke, 1).ribbon.maxX).toBeCloseTo(200 - 24, 3);
    expect(frame(stroke, 4).ribbon.maxX).toBeCloseTo(800 - 24, 3);
  });

  it('draws neither ribbon nor head for a stroke of no width, whatever its per-vertex widths and head size', () => {
    for (const width of [0, { px: 0 }]) {
      const { head, ribbon } = frame({
        width, paint: LINE_PAINT, vertexWidths: [4, 4], markerEnd: { key: HEAD, size: 4 },
      }, 1);
      expect(head.minX).toBe(Infinity);
      expect(ribbon.minX).toBe(Infinity);
    }
  });

  it('sizes a default head from a { px } stroke width resolved at that scale', () => {
    const stroke: Stroke = { width: { px: 2 }, paint: LINE_PAINT, markerEnd: HEAD };
    expect(frame(stroke, 1).head.height).toBeCloseTo(6, 3);
    expect(frame(stroke, 4).head.height).toBeCloseTo(6, 3);
  });

  it('draws the head of a stroke that paints no line, and no ribbon', () => {
    const { head, ribbon } = frame({ width: 0.5, markerEnd: { key: HEAD, size: 4 } }, 1);
    expect(head.height).toBeCloseTo(12, 3);
    expect(head.maxX).toBeCloseTo(200, 3);
    expect(ribbon.minX).toBe(Infinity);
  });

  describe('a mid head on a rounded elbow', () => {
    const elbow = withCorner(pathFromD('M0 0 L100 0 L100 100') as PolygonPath, 1, { shape: 'round', radius: 20 });
    const key = (x: number, y: number) => `${x.toFixed(1)},${y.toFixed(1)}`;

    /** The green vertices the last frame drew, each once. */
    const headPoints = (): Set<string> => {
      const out = new Set<string>();
      for (const call of recorder.calls) {
        if (call.name !== 'bufferSubData') continue;
        const data = call.args[2];
        const count = call.args[4];
        if (!(data instanceof Float32Array) || typeof count !== 'number') continue;
        for (let i = 0; i + FLOATS_PER_VERTEX <= count; i += FLOATS_PER_VERTEX) {
          if (data[i + 3] > 0.5) out.add(key(data[i], data[i + 1]));
        }
      }
      return out;
    };

    /** Where `placedMarkerCommands` puts the heads' corners. */
    const placedPoints = (stroke: ResolvedCommandStroke): Set<string> => {
      const out = new Set<string>();
      for (const cmd of placedMarkerCommands(elbow, stroke, 0.5, undefined)) {
        if (cmd.kind !== 'group') throw new Error('Expected the head in a group that places it');
        const m = cmd.transform!;
        for (const child of cmd.children) {
          if (child.kind !== 'path') continue;
          const placed = transformPath(child.path, [m[0], m[1], m[3], m[4], m[6], m[7]]) as PolygonPath;
          const ox = placed.origin?.x ?? 0, oy = placed.origin?.y ?? 0;
          for (let i = 0; i + 1 < placed.coords.length; i += 2) out.add(key(placed.coords[i] + ox, placed.coords[i + 1] + oy));
        }
      }
      return out;
    };

    it.each([
      ['a painted stroke', { paint: LINE_PAINT }],
      ['a stroke that paints no line', {}],
      ['a trimmed stroke', { paint: LINE_PAINT, trim: { start: 0.05, end: 0.95 } }],
    ])('draws one head on %s, where placedMarkerCommands puts it', (_, extra) => {
      const stroke: ResolvedCommandStroke = { width: 0.5, markerMid: { key: HEAD, size: 4 }, ...extra };
      recorder.reset();
      r.render([{ kind: 'path', path: elbow, stroke }]);
      const want = placedPoints(stroke);
      expect(want.size).toBe(3);
      expect(headPoints()).toEqual(want);
    });
  });

  it('draws nothing for a head painted the line\'s color on a stroke that paints no line', () => {
    const lineColored = 'test-line-colored-arrow';
    const unregister = registerMarker({
      id: lineColored,
      fill: 'line',
      path: ({ size }) => ({
        kind: 'polygon',
        commands: new Uint8Array([M, L, L, 4]),
        coords: new Float32Array([0, 0, -3 * size, -1.5 * size, -3 * size, 1.5 * size]),
        fillRule: 'nonzero',
      }),
    });
    try {
      const { head, ribbon } = frame({ width: 0.5, markerEnd: { key: lineColored, size: 4 } }, 1);
      expect(head.minX).toBe(Infinity);
      expect(ribbon.minX).toBe(Infinity);
    } finally {
      unregister();
    }
  });
});

