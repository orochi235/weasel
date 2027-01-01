import { splitCubicPoints } from '@weasel-js/geom';
import { describe, it, expect } from 'vitest';
import { bakeMesh, meshBounds, MESH_BAKE_SIZE } from './bake';
import { oklabToSrgbU8, srgbFloatToOklab, type ColorSpace } from '@weasel-js/paint';
import { patchPoints, type MeshPatch, type MeshPoint } from './surface';

function squarePatch(
  box = { x: 0, y: 0, width: 1, height: 1 },
  colors: MeshPatch['colors'] = ['#ff0000', '#00ff00', '#0000ff', '#ffff00'],
): MeshPatch {
  const corners: MeshPoint[] = [
    { x: box.x, y: box.y },
    { x: box.x + box.width, y: box.y },
    { x: box.x + box.width, y: box.y + box.height },
    { x: box.x, y: box.y + box.height },
  ];
  const points: MeshPoint[] = [];
  for (let i = 0; i < 4; i++) {
    const a = corners[i];
    const b = corners[(i + 1) % 4];
    points.push(
      a,
      { x: a.x + (b.x - a.x) / 3, y: a.y + (b.y - a.y) / 3 },
      { x: a.x + (2 * (b.x - a.x)) / 3, y: a.y + (2 * (b.y - a.y)) / 3 },
    );
  }
  return { points: patchPoints(points), colors };
}

/** The texel at a fraction across the bake, as 0..255 RGBA. */
function texel(baked: NonNullable<ReturnType<typeof bakeMesh>>, fx: number, fy: number): number[] {
  const x = Math.min(baked.size - 1, Math.floor(fx * baked.size));
  const y = Math.min(baked.size - 1, Math.floor(fy * baked.size));
  const k = (y * baked.size + x) * 4;
  return Array.from(baked.pixels.slice(k, k + 4));
}

type Edge = [MeshPoint, MeshPoint, MeshPoint, MeshPoint];

function seamPatch(edge: Edge, onLeft: boolean, color: string, reverse: boolean): MeshPatch {
  const [from, , , to] = edge;
  const points = [...squarePatch({
    x: onLeft ? 0 : from.x,
    width: onLeft ? from.x : 1 - from.x,
    y: from.y,
    height: to.y - from.y,
  }).points];
  // The horizontal ends follow the seam endpoints, which may have different x coordinates.
  const outer = onLeft ? 0 : 1;
  const topLeft = onLeft ? outer : to.x;
  const topRight = onLeft ? to.x : outer;
  points[6] = { x: topRight, y: to.y };
  points[7] = { x: (2 * topRight + topLeft) / 3, y: to.y };
  points[8] = { x: (topRight + 2 * topLeft) / 3, y: to.y };
  points[9] = { x: topLeft, y: to.y };
  if (onLeft) points.splice(3, 4, ...edge);
  else points.splice(9, 3, edge[3], edge[2], edge[1]);
  const walk = reverse ? [points[0], ...points.slice(1).reverse()] : points;
  return { points: patchPoints(walk), colors: [color, color, color, color] };
}

describe('a curved mesh junction', () => {
  it.each([
    [33, 0.5, false],
    [65, 0.37, true],
    [97, 0.72, false],
  ] as const)('joins split edges in a %s texel bake at %s', (size, split, reverse) => {
    const y = 1 / (size - 1);
    const grid = 24;
    const chord = (step: number) => {
      const a = Math.floor(y / step) * step;
      const b = a + step;
      return 0.4 * (a * (1 - a) + (y - a) / step * (b * (1 - b) - a * (1 - a)));
    };
    // Put a texel center strictly between the chords of the unsplit and split edges.
    const x = 0.5 - (chord(1 / grid) + chord(split / grid)) / 2;
    const whole: Edge = [
      { x, y: 0 }, { x: x + 0.4 / 3, y: 1 / 3 },
      { x: x + 0.4 / 3, y: 2 / 3 }, { x, y: 1 },
    ];
    const { left, right } = splitCubicPoints(...whole, split);
    for (const [color, alpha] of [['#f00', 255], ['#ff000080', 128]] as const) {
      const baked = bakeMesh([
        seamPatch(whole, true, color, reverse),
        seamPatch(left, false, color, !reverse),
        seamPatch(right, false, color, reverse),
      ], 'oklab', size)!;
      expect(Array.from(baked.pixels.filter((_, i) => i % 4 === 3).slice(size, -size)))
        .toEqual(Array.from({ length: (size - 2) * size }, () => alpha));
    }
  });
});

describe('meshBounds', () => {
  it('unions the patches', () => {
    const box = meshBounds([
      squarePatch({ x: 0, y: 0, width: 1, height: 1 }),
      squarePatch({ x: 2, y: -1, width: 1, height: 1 }),
    ]);
    expect(box).toMatchObject({
      x: expect.closeTo(0, 6), y: expect.closeTo(-1, 6),
      width: expect.closeTo(3, 6), height: expect.closeTo(2, 6),
    });
  });

  it('has nothing to bound when no patch is drawable', () => {
    expect(meshBounds([])).toBeNull();
    expect(meshBounds([{ points: [], colors: ['#000', '#000', '#000', '#000'] } as unknown as MeshPatch])).toBeNull();
  });
});

describe('bakeMesh', () => {
  it('declines an empty mesh rather than baking a blank square', () => {
    expect(bakeMesh([])).toBeNull();
  });

  it('samples the mesh center in a one-texel bake', () => {
    const red = squarePatch(undefined, ['#f00', '#f00', '#f00', '#f00']);
    expect(texel(bakeMesh([red], 'rgb', 1)!, 0, 0)).toEqual([255, 0, 0, 255]);
  });

  it('maps a four-corner OKLab blend to sRGB only at the final point', () => {
    const green = srgbFloatToOklab(0, 1, 0);
    const blue = srgbFloatToOklab(0, 0, 1);
    const red = srgbFloatToOklab(1, 0, 0);
    const midpoint = (i: number) => (green[i] + blue[i] + 2 * red[i]) / 4;
    const expected = oklabToSrgbU8(midpoint(0), midpoint(1), midpoint(2));
    const patch = squarePatch(undefined, ['#0f0', '#00f', '#f00', '#f00']);
    expect(texel(bakeMesh([patch], 'oklab', 33)!, 0.5, 0.5)).toEqual([...expected, 255]);
  });

  it('skips a document patch with a null corner color', () => {
    const valid = squarePatch();
    const invalid = squarePatch(
      { x: 2, y: 0, width: 1, height: 1 }, ['#f00', '#f00', '#f00', null as unknown as string],
    );
    expect(meshBounds([valid, invalid])).toEqual(meshBounds([valid]));
    expect(bakeMesh([valid, invalid])).toEqual(bakeMesh([valid]));
  });

  it('returns null when every patch has an invalid color', () => {
    const invalid = squarePatch(undefined, ['#f00', '#f00', '#f00', 'invalid-mesh-color']);
    expect(bakeMesh([invalid])).toBeNull();
  });

  it('blends a translucent outline over another patch interior', () => {
    const blue = squarePatch(undefined, ['#00f', '#00f', '#00f', '#00f']);
    const red = squarePatch(
      { x: 0.25, y: 0.25, width: 0.5, height: 0.5 },
      ['#ff000080', '#ff000080', '#ff000080', '#ff000080'],
    );
    expect(texel(bakeMesh([blue, red], 'rgb', 5)!, 0.25, 0.5)).toEqual([128, 0, 127, 255]);
  });

  it('rounds a fractional size up, so the bitmap and the size it names agree', () => {
    const half = squarePatch(undefined, ['#ff000080', '#ff000080', '#ff000080', '#ff000080']);
    expect(bakeMesh([half], 'rgb', 15.5)).toEqual(bakeMesh([half], 'rgb', 16));
  });

  it('bakes a square bitmap at the documented size', () => {
    const baked = bakeMesh([squarePatch()])!;
    expect(baked.size).toBe(MESH_BAKE_SIZE);
    expect(baked.pixels.length).toBe(MESH_BAKE_SIZE * MESH_BAKE_SIZE * 4);
  });

  it('puts each corner color in its own corner texel', () => {
    const baked = bakeMesh([squarePatch()])!;
    expect(texel(baked, 0, 0)).toEqual([255, 0, 0, 255]);            // corner 0
    expect(texel(baked, 1, 0)).toEqual([0, 255, 0, 255]);            // corner 1
    expect(texel(baked, 1, 1)).toEqual([0, 0, 255, 255]);            // corner 2
    expect(texel(baked, 0, 1)).toEqual([255, 255, 0, 255]);          // corner 3
  });

  it('covers the whole box with opaque texels for a square patch', () => {
    const baked = bakeMesh([squarePatch()])!;
    let transparent = 0;
    for (let i = 3; i < baked.pixels.length; i += 4) {
      if (baked.pixels[i] < 250) transparent++;
    }
    expect(transparent).toBe(0);
  });

  it('leaves the texels no patch reaches transparent', () => {
    // Two unit squares with a gap between them: the middle belongs to neither.
    const baked = bakeMesh([
      squarePatch({ x: 0, y: 0, width: 1, height: 1 }),
      squarePatch({ x: 3, y: 0, width: 1, height: 1 }),
    ])!;
    expect(texel(baked, 0.5, 0.5)[3]).toBe(0);
    expect(texel(baked, 0.02, 0.5)[3]).toBe(255);
  });

  it('blends the interior between the corners rather than banding', () => {
    const baked = bakeMesh([squarePatch(
      { x: 0, y: 0, width: 1, height: 1 },
      ['#000000', '#ffffff', '#ffffff', '#000000'],
    )])!;
    const mid = texel(baked, 0.5, 0.5);
    expect(mid[0]).toBeGreaterThan(100);
    expect(mid[0]).toBeLessThan(155);
    expect(texel(baked, 0.25, 0.5)[0]).toBeLessThan(mid[0]);
    expect(texel(baked, 0.75, 0.5)[0]).toBeGreaterThan(mid[0]);
  });

  it('takes the blend space, so a red-to-blue mesh can keep its chroma', () => {
    const patch = squarePatch({ x: 0, y: 0, width: 1, height: 1 }, ['#ff0000', '#0000ff', '#0000ff', '#ff0000']);
    const rgb = bakeMesh([patch], 'rgb')!;
    const lch = bakeMesh([patch], 'oklch')!;
    const a = texel(rgb, 0.5, 0.5);
    const b = texel(lch, 0.5, 0.5);
    expect(b).not.toEqual(a);
    // sRGB's midpoint is a dark purple; OKLCh's travels around and stays bright.
    expect(b[0] + b[1] + b[2]).toBeGreaterThan(a[0] + a[1] + a[2]);
  });

  describe('with a clear edge', () => {
    const clear = '#ff000000', blue = '#0000ff';
    /** `colors` around a square, baked at 64 texels a side. */
    const square = (space: ColorSpace, ...colors: MeshPatch['colors']) => bakeMesh([squarePatch(undefined, colors)], space, 64)!;
    const farthest = (a: readonly number[], b: readonly number[]): number => Math.max(...a.map((v, i) => Math.abs(v - b[i])));

    it.each(['oklch', 'hsl', 'oklab', 'rgb'] as const)('draws as its quarter turn does, in %s', (space) => {
      const along = square(space, clear, clear, blue, blue), across = square(space, clear, blue, blue, clear);
      for (const f of [0.1, 0.25, 0.5, 0.75, 0.9]) {
        expect(farthest(texel(along, 0.5, f), texel(across, f, 0.5)), `${f} of the way`).toBeLessThanOrEqual(1);
      }
    });

    it('keeps the texels a saved OKLCH mesh had in 2.1', () => {
      const edge = square('oklch', clear, clear, blue, blue);
      for (const [f, was] of [[0.25, [40, 0, 22, 65]], [0.5, [71, 0, 75, 130]], [0.75, [77, 0, 157, 194]], [0.9, [59, 0, 214, 231]]] as const) {
        expect(farthest(texel(edge, 0.5, f), was), `${f} of the way`).toBeLessThanOrEqual(2);
      }
      const corner = square('oklch', clear, '#00ff00', blue, '#ffff00');
      for (const [f, was] of [[0.25, [65, 61, 59, 65]], [0.5, [130, 123, 116, 130]], [0.75, [194, 186, 163, 194]]] as const) {
        expect(farthest(texel(corner, 0, f), was), `${f} of the way up the side of one clear corner`).toBeLessThanOrEqual(2);
      }
    });
  });

  it('bakes premultiplied texels, so a translucent corner keeps its color under bilinear sampling', () => {
    const baked = bakeMesh([squarePatch(undefined, ['#ff000080', '#ff000080', '#ff000080', '#ff000080'])], 'rgb', 16)!;
    const [r, g, b, a] = texel(baked, 0.5, 0.5);
    expect(a).toBeCloseTo(128, -1);
    expect(r).toBeCloseTo(a, -1);
    expect(g + b).toBe(0);
  });

  it('composites a translucent patch over the one beneath it, as painted in order', () => {
    const under = squarePatch({ x: 0, y: 0, width: 1, height: 1 }, ['#0000ff', '#0000ff', '#0000ff', '#0000ff']);
    const over = squarePatch({ x: 0, y: 0, width: 1, height: 1 }, ['#ff00004d', '#ff00004d', '#ff00004d', '#ff00004d']);
    const [r, g, b, a] = texel(bakeMesh([under, over], 'rgb', 32)!, 0.5, 0.5);
    expect(a).toBe(255);
    expect(r).toBeCloseTo(77, -1);
    expect(b).toBeCloseTo(178, -1);
    expect(g).toBe(0);
  });

  it('leaves no doubled seam where two translucent patches share an edge', () => {
    const color: MeshPatch['colors'] = ['#ff000080', '#ff000080', '#ff000080', '#ff000080'];
    const baked = bakeMesh([
      squarePatch({ x: 0, y: 0, width: 1, height: 1 }, color),
      squarePatch({ x: 1, y: 0, width: 1, height: 1 }, color),
    ], 'rgb', 33)!;
    const row = 16;
    for (let x = 0; x < baked.size; x++) {
      expect(baked.pixels[(row * baked.size + x) * 4 + 3]).toBeCloseTo(128, -1);
    }
  });

  const flat = (color: string): MeshPatch['colors'] => [color, color, color, color];
  /** The alpha of every texel, row by row. */
  const alphas = (baked: NonNullable<ReturnType<typeof bakeMesh>>) => Array.from(baked.pixels).filter((_, i) => i % 4 === 3);

  it('composites a translucent patch over an opaque one with the same outline, borders included', () => {
    const baked = bakeMesh([squarePatch(undefined, flat('#00f')), squarePatch(undefined, flat('#ff000080'))], 'rgb', 16)!;
    for (let k = 0; k < baked.pixels.length; k += 4) expect(Array.from(baked.pixels.slice(k, k + 4))).toEqual([128, 0, 127, 255]);
  });

  it('shows neither a hole nor a doubled seam where two translucent patches meet over an opaque one', () => {
    const baked = bakeMesh([
      squarePatch({ x: 0, y: 0, width: 2, height: 1 }, flat('#00f')),
      squarePatch({ x: 0, y: 0, width: 1, height: 1 }, flat('#ff000080')),
      squarePatch({ x: 1, y: 0, width: 1, height: 1 }, flat('#ff000080')),
    ], 'rgb', 17)!;
    for (let k = 0; k < baked.pixels.length; k += 4) expect(Array.from(baked.pixels.slice(k, k + 4))).toEqual([128, 0, 127, 255]);
  });

  it('paints four translucent patches meeting at a corner as one', () => {
    const quarters = [[0, 0], [1, 0], [0, 1], [1, 1]].map(([x, y]) => squarePatch({ x, y, width: 1, height: 1 }, flat('#ff000080')));
    expect(new Set(alphas(bakeMesh(quarters, 'rgb', 17)!))).toEqual(new Set([128]));
  });

  it('keeps the tip of a patch too thin there to reach any side of its texel', () => {
    const sliver = squarePatch(undefined, flat('#f00'));
    const p = (x: number, y: number) => ({ x, y });
    const corners = [p(0, 0), p(1, 0.02), p(1, 1), p(1, 0.03)];
    sliver.points = patchPoints(corners.flatMap((a, i) => {
      const b = corners[(i + 1) % 4];
      return [a, p(a.x + (b.x - a.x) / 3, a.y + (b.y - a.y) / 3), p(a.x + (2 * (b.x - a.x)) / 3, a.y + (2 * (b.y - a.y)) / 3)];
    }));
    expect(texel(bakeMesh([sliver], 'rgb', 17)!, 0, 0)).toEqual([255, 0, 0, 255]);
  });

  it('skips a patch whose color does not parse, or that has fewer than four colors, rather than throwing', () => {
    const bad = squarePatch({ x: 0, y: 0, width: 1, height: 1 }, ['red', 'red', 'red', 'bogus']);
    const short = { ...squarePatch({ x: 1, y: 0, width: 1, height: 1 }), colors: ['red', 'red', 'red'] } as unknown as MeshPatch;
    const good = squarePatch({ x: 2, y: 0, width: 1, height: 1 });
    const baked = bakeMesh([bad, short, good], 'rgb', 30)!;
    expect(baked.box).toEqual({ x: 2, y: 0, width: 1, height: 1 });
    expect(texel(baked, 0.1, 0.5)[3]).toBe(255);
    expect(baked.pixels).toEqual(bakeMesh([good], 'rgb', 30)!.pixels);
  });
});

describe('bakeMesh alpha', () => {
  it('blends a transparent corner the way a gradient blends a transparent stop', () => {
    // Transparent red to opaque blue: half-alpha blue at the middle, with no red in it.
    const baked = bakeMesh([squarePatch(undefined, ['#ff000000', '#0000ffff', '#0000ffff', '#ff000000'])], 'rgb', 64)!;
    const [r, , b, a] = texel(baked, 0.5, 0.5);
    expect(r).toBeLessThanOrEqual(2);
    expect(Math.abs(b - a)).toBeLessThanOrEqual(3);
    expect(Math.abs(a - 128)).toBeLessThanOrEqual(6);
  });
});

describe('meshBounds over patches it cannot evaluate', () => {
  it('leaves out a patch with a color that does not parse', () => {
    const bad = squarePatch({ x: 1, y: 0, width: 9, height: 1 }, ['red', 'red', 'red', 'bogus-corner']);
    expect(meshBounds([squarePatch(), bad])).toEqual({ x: 0, y: 0, width: 1, height: 1 });
  });

  it('bounds the valid patches alone', () => {
    const lost = { ...squarePatch({ x: 5, y: 0, width: 1, height: 1 }) };
    lost.points = patchPoints(lost.points.map((p) => ({ x: Number.NaN, y: p.y })));
    const listless = { colors: ['#000', '#000', '#000', '#000'] } as unknown as MeshPatch;
    expect(meshBounds([squarePatch(), lost, listless])).toEqual({ x: 0, y: 0, width: 1, height: 1 });
  });
});

describe('a patch collapsed to no area', () => {
  /** `squarePatch` with every point moved by `move`. */
  const moved = (move: (p: MeshPoint) => MeshPoint): MeshPatch => {
    const patch = squarePatch();
    return { ...patch, points: patchPoints(patch.points.map(move)) };
  };
  const tensor = (patch: MeshPatch, inner: MeshPoint[]): MeshPatch => ({ ...patch, points: patchPoints([...patch.points, ...inner]) });
  const [a, b, c, d] = [{ x: 9.1, y: 7.3 }, { x: 9.4, y: 8.9 }, { x: 10.3, y: 8.7 }, { x: 10.7, y: 7.9 }];
  const curve: MeshPatch = { ...squarePatch(), points: [a, b, c, d, d, d, d, c, b, a, a, a] };
  const collapsed: [string, MeshPatch][] = [
    ['a diagonal', moved((p) => ({ x: 9 + 0.7 * p.x + 0.2 * p.y, y: 7 + 0.3 * (0.7 * p.x + 0.2 * p.y) }))],
    ['a horizontal line', moved((p) => ({ x: 9 + p.x, y: 7 }))],
    ['a point', moved(() => ({ x: 9, y: 7 }))],
    ['a curve', curve],
    ['a curve, as a tensor patch', tensor(curve, [b, c, c, b])],
  ];

  it.each(collapsed)('is neither bounded nor baked: %s', (_, patch) => {
    expect(meshBounds([patch])).toBeNull();
    expect(bakeMesh([patch], 'rgb', 16)).toBeNull();
    const intact = squarePatch();
    expect(meshBounds([patch, intact])).toEqual(meshBounds([intact]));
    expect(bakeMesh([patch, intact], 'rgb', 16)).toEqual(bakeMesh([intact], 'rgb', 16));
  });

  it.each<[string, (p: MeshPoint) => MeshPoint]>([
    ['tiny', (p) => ({ x: p.x * 1e-9, y: p.y * 1e-9 })],
    ['tiny and far from the origin', (p) => ({ x: 1e6 + p.x * 1e-3, y: -1e6 + p.y * 1e-3 })],
    ['a thin diagonal sliver', (p) => ({ x: p.x, y: p.x + p.y * 1e-6 })],
    ['mirrored', (p) => ({ x: -p.x, y: p.y })],
  ])('is not one that is only %s', (_, move) => {
    expect(meshBounds([moved(move)])).not.toBeNull();
  });
});
