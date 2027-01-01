import { describe, it, expect, beforeEach } from 'vitest';
import type { Stroke } from '@weasel-js/paint';
import type { LaidOutGroup } from '@weasel-js/text';
import { outlineGroupMesh, outlineGroupStrokeMesh } from './glyphOutlineMesh';
import { _resetOutlineStrokeMeshCacheForTests } from './cache/outlineStrokeMeshCache';
import { mat3, type GlMat3 } from '@weasel-js/geom';

const SQUARE = 'M0 -0.5L0.5 -0.5L0.5 0L0 0Z';

function extent(stroke: Stroke, scale = 100, transform: GlMat3 = mat3.identity(), rotate = 0): [number, number, number, number] {
  const group = {
    family: 'squares', weight: 400, style: 'normal', synthetic: { bold: false, italic: false },
    source: 'outline', page: 0, fill: null, quadData: [], quads: [],
    stroke: { paint: { kind: 'solid', color: '#000' }, ...stroke },
    glyphs: [{ d: SQUARE, key: `stroke-lengths-${scale}`, x: 0, baselineY: 0, scale, rotate }],
  } as unknown as LaidOutGroup;
  const mesh = outlineGroupStrokeMesh(group, 0, 0, transform)!;
  const xs: number[] = [], ys: number[] = [];
  for (let k = 0; k < mesh.vertices.length; k += 2) { xs.push(mesh.vertices[k]); ys.push(mesh.vertices[k + 1]); }
  return [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)].map((n) => Math.round(n * 1e3) / 1e3) as never;
}

describe('glyph outline stroke lengths', () => {
  beforeEach(() => _resetOutlineStrokeMeshCacheForTests());

  it('reads vertexWidths in world units, as it reads width', () => {
    // `width` is quantized in em and `vertexWidths` are not, hence the tolerance.
    for (const scale of [100, 50]) {
      const tapered = extent({ width: 1, vertexWidths: [4, 4, 4, 4, 4] }, scale);
      extent({ width: 4 }, scale).forEach((v, k) => { expect(tapered[k]).toBeCloseTo(v, 1); });
    }
  });

  it('measures a { px } dash in screen pixels at a scale the width snaps away from', () => {
    // 140 px per em snaps to 128 for a 1 px width. The square's top edge is 70 px, so a
    // 100 px dash turns down its right edge and stops 30 px below the top, at y = -40.
    expect(extent({ width: { px: 1 }, dash: [100, 1000] }, 140)[3]).toBeCloseTo(-40, 2);
  });

  it('ends an aligned { px } stroke under a stretch where its length trim says, as a centered one does', () => {
    // The square's top edge runs 50 world units from x = 0, so a 25-unit trim stops halfway along it
    // whichever side of the edge the stroke sits, however the view stretches the glyph.
    const stretch: GlMat3 = Float64Array.from([1, 0, 0, 0, 4, 0, 0, 0, 1]);
    const trimmed = (align: 'center' | 'inner'): number =>
      extent({ width: { px: 2 }, align, trim: { end: { length: 25 } } }, 100, stretch)[1];
    expect(trimmed('center')).toBeCloseTo(25, 1);
    expect(trimmed('inner')).toBeCloseTo(25, 1);
  });

  it.each([4, { px: 4 }])('keeps the authored nib direction for a rotated glyph at width %j', (width) => {
    for (const align of ['center', 'outer'] as const) {
      const stroke = { width, align, nib: { angle: 0, ratio: 0.25 } };
      const upright = extent(stroke);
      const turned = extent(stroke, 100, mat3.identity(), 90);
      const expected = [upright[0], upright[1], upright[2] + 50, upright[3] + 50];
      turned.forEach((value, index) => expect(value).toBeCloseTo(expected[index], 3));
    }
  });

  it('reads a trim edge given as a length in world units', () => {
    // The square is 50 world units a side, so 50 along it is a quarter of the way round.
    expect(extent({ width: 2, trim: { end: { length: 50 } } })).toEqual(extent({ width: 2, trim: { end: 0.25 } }));
  });
});

describe('glyph outline placement', () => {
  it('places a glyph whose contour lies far from the pen at its authored offset', () => {
    const group = {
      family: 'far', weight: 400, style: 'normal', synthetic: { bold: false, italic: false },
      source: 'outline', page: 0, fill: null, quadData: [], quads: [], stroke: null,
      glyphs: [{ d: 'M20000 0L20001 0L20001 1Z', key: 'far-contour', x: 5, baselineY: 0, scale: 1 }],
    } as unknown as LaidOutGroup;
    const mesh = outlineGroupMesh(group, 0, 0)!;
    const xs = Array.from(mesh.vertices.filter((_, k) => k % 2 === 0));
    expect(Math.min(...xs)).toBeCloseTo(20005, 3);
    expect(Math.max(...xs)).toBeCloseTo(20006, 3);
  });
});
