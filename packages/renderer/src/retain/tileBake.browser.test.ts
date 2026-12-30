/**
 * Baked tiles against real WebGL2: content drawn into tiles at a power-of-two scale and drawn back as
 * tile quads under a fractional zoom matches the same content drawn live, seams included, and the
 * renderer's byte count follows what it holds.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { mat3, pathFromD, type GlMat3 } from '@weasel-js/geom';
import { WeaselRenderer } from '@weasel-js/renderer';
import type { DrawCommand } from '../DrawCommand';
import type { TileTexture } from './TileTextures';

const W = 96;
const H = 64;
/** Texels a side of a tile's own area; each is baked with a one-texel gutter past it. */
const TILE = 32;
const GUTTER = 1;

const open: WeaselRenderer[] = [];
afterEach(() => {
  for (const r of open.splice(0)) r.dispose();
});

function rendererOf(dpr = 1): { r: WeaselRenderer; gl: WebGL2RenderingContext } {
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const gl = canvas.getContext('webgl2', { stencil: true, preserveDrawingBuffer: true })!;
  const r = new WeaselRenderer({ gl, width: W / dpr, height: H / dpr, dpr });
  open.push(r);
  return { r, gl };
}

/** Content crossing every tile edge whose texels are the same in any tile: rects at fractional offsets over a gradient
 *  placed in world units. */
function rects(): DrawCommand[] {
  const out: DrawCommand[] = [{ kind: 'path', path: { kind: 'rect', x: -10, y: -10, width: 200, height: 200 }, fill: { paint: {
    kind: 'linear-gradient', units: 'world', from: { x: 0, y: 0 }, to: { x: 80, y: 60 }, stops: [{ offset: 0, color: '#204060' }, { offset: 1, color: '#e0c080' }],
  } } }];
  for (let i = 0; i < 12; i++) {
    out.push({
      kind: 'path', path: { kind: 'rect', x: i * 6.3 + 0.4, y: (i % 5) * 7.1 + 0.2, width: 9.5, height: 5.3 },
      fill: { paint: { color: `rgba(${(i * 50) & 255}, 200, ${(i * 90) & 255}, 0.8)` } },
    });
  }
  return out;
}

/** The rects with a circle and a stroke. SwiftShader snaps a vertex to 1/16 px, so a slanted edge may cover one sample
 *  more or less in one tile than in another. */
function world(): DrawCommand[] {
  return [
    ...rects(),
    { kind: 'path', path: pathFromD('M30 24 A11 11 0 1 1 29.99 24 Z'), fill: { paint: { color: '#ffcc00' } } },
    { kind: 'path', path: pathFromD('M-5 40 C 20 -5, 40 70, 80 8'), stroke: { paint: { color: '#ff3366' }, width: 1.3 } },
  ];
}

function read(gl: WebGL2RenderingContext, r: WeaselRenderer, commands: DrawCommand[], view: GlMat3): Uint8Array {
  r.render(commands, view);
  const px = new Uint8Array(W * H * 4);
  gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
  return px;
}

/** Bake the tile `x, y` at level `z` of a pyramid `TILE` texels a side. */
function bake(r: WeaselRenderer, z: number, x: number, y: number, content = world()): TileTexture {
  const k = 2 ** z, side = TILE / k;
  const toTexels = mat3.translated(mat3.scaled(mat3.identity(), k, k), -x * side + GUTTER / k, -y * side + GUTTER / k);
  return r.tiles.bake([{ kind: 'group', transform: toTexels, children: content }], TILE + 2 * GUTTER, toTexels)!;
}

/** The tile quads covering world `[0, 0]–[cols, rows]` tiles at level `z`. */
function quads(tiles: Map<string, TileTexture>, z: number, cols: number, rows: number): DrawCommand[] {
  const side = TILE / 2 ** z;
  const out: DrawCommand[] = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      out.push({
        kind: 'tile', tile: tiles.get(`${x}/${y}`)!, x: x * side, y: y * side, width: side, height: side,
        source: { x: GUTTER, y: GUTTER, width: TILE, height: TILE },
      });
    }
  }
  return out;
}

describe('baked tiles', () => {
  it('drawn under a fractional zoom match one texture of the whole area, seams included, and the content live', () => {
    const { r, gl } = rendererOf();
    // 1.37 CSS px a unit: level 1, two texels a unit, each covering 0.69 device pixels.
    const scale = 1.37;
    const view = mat3.translated(mat3.scaled(mat3.identity(), scale, scale), 0.3, 0.6);
    const z = 1, cols = 5, rows = 4, k = 2 ** z;
    const tiledOf = (content: DrawCommand[]) => {
      const tiles = new Map<string, TileTexture>();
      for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) tiles.set(`${x}/${y}`, bake(r, z, x, y, content));
      return read(gl, r, [{ kind: 'group', transform: view, children: quads(tiles, z, cols, rows) }], view);
    };
    // The same texels in one texture: any difference is a seam's.
    const side = cols * TILE;
    const toWhole = mat3.translated(mat3.scaled(mat3.identity(), k, k), GUTTER / k, GUTTER / k);
    const whole = r.tiles.bake([{ kind: 'group', transform: toWhole, children: rects() }], side + 2 * GUTTER, toWhole)!;
    const one = read(gl, r, [{ kind: 'group', transform: view, children: [{
      kind: 'tile', tile: whole, x: 0, y: 0, width: side / k, height: side / k, source: { x: GUTTER, y: GUTTER, width: side, height: side },
    }] }], view);
    const live = read(gl, r, [{ kind: 'group', transform: view, children: world() }], view);
    const stats = (a: Uint8Array, b: Uint8Array) => {
      let sum = 0, max = 0;
      for (let i = 0; i < a.length; i += 4) {
        let d = 0;
        for (let c = 0; c < 3; c++) d = Math.max(d, Math.abs(a[i + c]! - b[i + c]!));
        sum += d;
        max = Math.max(max, d);
      }
      return { mean: sum / (W * H), max };
    };
    const seams = stats(tiledOf(rects()), one);
    // SwiftShader's filtering differs by up to 4; a source rect half a texel out, by 25.
    expect(seams.max, `tiles against one texture: ${JSON.stringify(seams)}`).toBeLessThanOrEqual(8);
    // Resampled, not exact: a texel covering 0.69 device pixels softens an edge by a few levels.
    const resampled = stats(tiledOf(world()), live);
    expect(resampled.mean, JSON.stringify(resampled)).toBeLessThan(6);
  });

  it('reports the bytes it holds, and frees a tile into its pool', () => {
    const { r } = rendererOf();
    const size = TILE + 2 * GUTTER;
    const a = bake(r, 0, 0, 0), b = bake(r, 0, 1, 0);
    expect(r.tiles.count).toBe(2);
    const held = 2 * size * size * 4;
    expect(r.tiles.bytes).toBeGreaterThanOrEqual(held);
    r.tiles.release(a);
    expect(r.tiles.count).toBe(1);
    r.tiles.idle();
    // The released texture waits in the pool for the next bake, which reuses it.
    expect(r.tiles.bytes).toBe(held);
    bake(r, 0, 2, 0);
    r.tiles.idle();
    expect(r.tiles.bytes).toBe(held);
    r.tiles.release(b);
  });

  it('baked over several calls, each clipped to its part, matches the tile baked at once', () => {
    const { r, gl } = rendererOf();
    const size = TILE + 2 * GUTTER;
    const k = 2, toTexels = mat3.translated(mat3.scaled(mat3.identity(), k, k), GUTTER / k, GUTTER / k);
    const clipped = Array.from({ length: 7 }).reduce<DrawCommand[]>((children) =>
      [{ kind: 'group', clip: pathFromD('M0 0H16V16H0Z'), children }], world());
    const commands: DrawCommand[] = [{ kind: 'group', transform: toTexels, children: clipped }];
    const whole = r.tiles.bake(commands, size)!;
    const parts = r.tiles.begin(size)!;
    // An uneven split, so no edge falls on the middle.
    for (const [x0, y0, x1, y1] of [[0, 0, 13, 21], [13, 0, size, 21], [0, 21, 13, size], [13, 21, size, size]] as const) {
      parts.draw(commands, { x: x0, y: y0, width: x1 - x0, height: y1 - y0 });
    }
    const split = parts.finish()!;
    const at = mat3.identity();
    const show = (tile: TileTexture) => read(gl, r, [{ kind: 'tile', tile, x: 0, y: 0, width: size, height: size, source: { x: 0, y: 0, width: size, height: size } }], at);
    const a = show(whole), b = show(split);
    let max = 0;
    for (let i = 0; i < a.length; i++) max = Math.max(max, Math.abs(a[i]! - b[i]!));
    expect(max).toBeLessThanOrEqual(1);
    const before = r.tiles.bytes;
    r.tiles.begin(size)!.cancel();
    expect(r.tiles.bytes).toBe(before);
  });
});

it('matches a live CSS-pixel stroke when the native tile density is two', () => {
  const { r, gl } = rendererOf(2);
  const at = mat3.identity();
  const stroke: DrawCommand[] = [{ kind: 'path', path: pathFromD('M4 8H12'), stroke: { paint: { color: 'red' }, width: { px: 2 } } }];
  const live = read(gl, r, stroke, at);
  expect(live.some((v) => v !== 0)).toBe(true);
  const tile = r.tiles.bake(stroke, TILE, at, 2)!;
  expect(read(gl, r, [{ kind: 'tile', tile, x: 0, y: 0, width: TILE / 2, height: TILE / 2 }], at)).toEqual(live);
});
