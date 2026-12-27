import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import { mat3, pathFromD, rectPath, type GlMat3, type Path } from '@weasel-js/geom';
import type { Stroke } from '@weasel-js/paint';
import { scaleVertexWidth } from '@weasel-js/paint';
import { markerHeads, registerMarker, ribbonAligns } from '@weasel-js/stroke';
import { getMesh } from './cache/cache';
import { strokeMesh } from './cache/strokeMeshCache';
import { SPRITE_STRIDE } from './DrawCommand';
import { pathBox, paintedBox, type ScreenBox } from './paintedBounds';
import { resolveStrokeLengths, type StrokedPathCommand } from './strokeLengths';
import { affine, anyPath, eighth, meshPoints, runs, spread, stroke, tally, timeoutFor, type Pt } from './pbt.fixture';

const PAINT = { kind: 'solid' as const, color: '#000' };

/** What the renderer tessellates for `stroke` on `path` under `m`: the ribbon, or for an inner or outer stroke it
 *  cannot shift, the centered one twice as wide that it cuts to its side. */
function ribbonPoints(path: Path, s: Stroke, m: GlMat3): Pt[] {
  const raw = { kind: 'path', path, stroke: { ...s, paint: PAINT } } as StrokedPathCommand;
  const { cmd, spaces } = resolveStrokeLengths(m, raw);
  let st: Stroke = cmd.stroke;
  const align = st.align ?? 'center';
  if (align !== 'center' && !ribbonAligns(path, st, spaces.ribbon?.metric)) {
    st = {
      ...st, width: (st.width as number) * 2, align: 'center',
      ...(st.vertexWidths ? { vertexWidths: st.vertexWidths.map((w) => scaleVertexWidth(w, 2)) } : {}),
    };
  }
  return meshPoints(strokeMesh(path, st, undefined, spaces));
}

function within(box: ScreenBox, x: number, y: number, slack: number): boolean {
  return x >= box.minX - slack && x <= box.maxX + slack && y >= box.minY - slack && y <= box.maxY + slack;
}

/** Float32 mesh vertices, carried through `m`: the slack their rounding can move them on screen. */
function slackOf(box: ScreenBox, m: GlMat3): number {
  const big = Math.max(Math.abs(box.minX), Math.abs(box.maxX), Math.abs(box.minY), Math.abs(box.maxY), 1);
  return 1e-5 * big + 1e-4 * (Math.abs(m[0]) + Math.abs(m[1]) + Math.abs(m[3]) + Math.abs(m[4]));
}

describe('pathBox, property', () => {
  it('holds every vertex of the fill and of the ribbon the renderer tessellates, under any transform', async () => {
    const t = tally();
    await fc.assert(fc.property(anyPath, stroke, affine, (path, s, m) => {
      const box = pathBox(path, s, m);
      if (box === null) return;
      const slack = slackOf(box, m);
      const ribbon = ribbonPoints(path, s, m);
      t.count(ribbon.length > 0 ? `${path.kind}:${s.align}` : 'no ribbon');
      const out = [...meshPoints(getMesh(path)), ...ribbon]
        .map((p) => mat3.transformPoint(m, p.x, p.y)).find(([x, y]) => !within(box, x, y, slack));
      expect(out, `${out} outside ${JSON.stringify(box)}`).toBeUndefined();
    }), runs(200));
    for (const k of ['rect:center', 'rect:outer', 'rect:inner', 'polygon:center', 'polygon:outer', 'polygon:inner']) t.atLeast(k, 8);
  }, timeoutFor(200, 50));

  it('holds a pixel-sized miter and head as the renderer snaps them, however far either multiplies the drift', async () => {
    const dispose = registerMarker({ id: 'pbt-long-head', reads: [], path: ({ size }) => rectPath(0, -size, 30 * size, 2 * size) });
    const t = tally();
    const px = spread(0.25, 8);
    const spike = pathFromD('M0 0L100 1L0 2');
    const size = fc.oneof(px.map((v) => ({ px: v })), fc.constant(undefined), fc.constant(3));
    try {
      await fc.assert(fc.property(px, size, fc.constantFrom('center' as const, 'outer' as const), affine, fc.boolean(), (w, head, align, m, uniform) => {
        if (uniform) m = mat3.fromAffine([m[0], m[1], -m[1], m[0], m[6], m[7]]);
        const s: Stroke = { paint: PAINT, width: { px: w }, miterLimit: 100, align, markerEnd: { key: 'pbt-long-head', size: head } };
        const raw = { kind: 'path', path: spike, stroke: s } as StrokedPathCommand;
        const { cmd, spaces } = resolveStrokeLengths(m, raw);
        const heads = markerHeads(spike, cmd.stroke, cmd.stroke.width as number, undefined, spaces);
        const box = pathBox(spike, s, m)!;
        const slack = slackOf(box, m);
        t.count(heads.length > 0 ? uniform ? 'uniform' : 'stretched' : 'no head');
        const out = [...ribbonPoints(spike, s, m), ...heads.flatMap((h) => meshPoints(getMesh(h.path)))]
          .map((p) => mat3.transformPoint(m, p.x, p.y)).find(([x, y]) => !within(box, x, y, slack));
        expect(out, `${out} outside ${JSON.stringify(box)}`).toBeUndefined();
      }), runs(300));
    } finally {
      dispose();
    }
    for (const k of ['uniform', 'stretched']) t.atLeast(k, 50);
  }, timeoutFor(300, 50));

  it('moves with a translation applied after the transform', async () => {
    await fc.assert(fc.property(anyPath, fc.option(stroke, { nil: undefined }), affine, eighth(1000), eighth(1000), (path, s, m, tx, ty) => {
      const moved = mat3.fromAffine([m[0], m[1], m[3], m[4], m[6] + tx, m[7] + ty]);
      const a = pathBox(path, s, m)!, b = pathBox(path, s, moved)!;
      const tol = 1e-9 * (1 + Math.abs(tx) + Math.abs(ty) + Math.abs(a.minX) + Math.abs(a.maxX) + Math.abs(a.minY) + Math.abs(a.maxY));
      expect(Math.abs(b.minX - a.minX - tx)).toBeLessThanOrEqual(tol);
      expect(Math.abs(b.maxX - a.maxX - tx)).toBeLessThanOrEqual(tol);
      expect(Math.abs(b.minY - a.minY - ty)).toBeLessThanOrEqual(tol);
      expect(Math.abs(b.maxY - a.maxY - ty)).toBeLessThanOrEqual(tol);
    }), runs(300));
  });

  it('grows with the stroke: no stroke bounds no more than any stroke', async () => {
    await fc.assert(fc.property(anyPath, stroke, affine, (path, s, m) => {
      const bare = pathBox(path, undefined, m)!, stroked = pathBox(path, s, m)!;
      expect(stroked.minX).toBeLessThanOrEqual(bare.minX);
      expect(stroked.minY).toBeLessThanOrEqual(bare.minY);
      expect(stroked.maxX).toBeGreaterThanOrEqual(bare.maxX);
      expect(stroked.maxY).toBeGreaterThanOrEqual(bare.maxY);
    }), runs(300));
  });
});

describe('paintedBox, property', () => {
  it('holds an image quad\'s corners, and every sprite\'s, under any transform', async () => {
    const quad = fc.tuple(eighth(), eighth(), eighth(100), eighth(100));
    await fc.assert(fc.property(quad, fc.array(quad, { maxLength: 5 }), affine, ([x, y, width, height], sprites, m) => {
      const image = paintedBox({ kind: 'image', x, y, width, height } as never, m)!;
      const data = new Float32Array(sprites.length * SPRITE_STRIDE);
      sprites.forEach((q, i) => data.set(q, i * SPRITE_STRIDE));
      const sheet = paintedBox({ kind: 'sprites', sprites: data } as never, m)!;
      if (sprites.length === 0) expect(sheet.minX).toBe(Infinity);
      const check = (box: ScreenBox, [qx, qy, qw, qh]: readonly number[]): void => {
        for (const [px, py] of [[qx, qy], [qx + qw, qy], [qx + qw, qy + qh], [qx, qy + qh]] as const) {
          const [sx, sy] = mat3.transformPoint(m, px!, py!);
          expect(within(box, sx, sy, 1e-9 * (1 + Math.abs(sx) + Math.abs(sy)))).toBe(true);
        }
      };
      check(image, [x, y, width, height]);
      for (const q of sprites) check(sheet, q);
    }), runs(300));
  });
});
