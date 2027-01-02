/**
 * A mesh paint baked into one RGBA bitmap: each patch is subdivided into small
 * quads and rasterized forward, once per paint, into a texture the shader then
 * samples. Inverting a bicubic per fragment would be Newton iteration.
 *
 * The bitmap is premultiplied RGBA; the fragment shader only scales it by
 * opacity.
 */

import { tryParseColor } from '@weasel-js/paint';
import { warnOnce } from '../warnOnce';
import { lerpPremultiplied, perceptualColumnBlender, type ColorSpace } from '@weasel-js/paint';
import { evalPatch, hasArea, isValidPatch, patchBounds, type MeshPatch, type MeshPoint } from './surface';
import { PatchRaster, type PatchVertex } from './patchRaster';
import { rasterPatchGrid } from './rasterPatchGrid';
import { sharedBoundaries } from './sharedBoundary';
import type { Rect } from '@weasel-js/geom';

/** Texels on a side of a bake when the caller names no size. The renderer
 *  sizes each bake from how large the paint draws — see `meshBakeSize`. */
export const MESH_BAKE_SIZE = 256;

/** Texels a rasterized cell spans at most. The rasterizer interpolates color
 *  linearly inside a cell and draws a curved edge as its chord, so this is
 *  what keeps a perceptual blend perceptual and an edge curved at any size. */
const TEXELS_PER_CELL = 10;

/** Quads per patch on a side, never fewer than 24. */
function gridFor(size: number): number {
  return Math.max(24, Math.ceil(size / TEXELS_PER_CELL));
}

/** The box a bake covers, in the paint's own space. */
export type MeshRect = Rect;

/** The bitmap `bakeMesh` produces, and the paint-space box it covers. */
export interface BakedMesh {
  /** `size` × `size` texels, premultiplied RGBA, so a bilinear sample across a patch's edge keeps its color. */
  pixels: Uint8ClampedArray;
  /** RGBA8 coverage in alpha, or absent when color alpha already gives coverage. */
  coverage?: Uint8ClampedArray;
  /** Texels on a side: `MESH_BAKE_SIZE`, or the size the caller asked for, rounded up to a whole texel. */
  size: number;
  /** Where the bitmap sits in paint space, which is what the shader maps a
   *  fragment through. */
  box: MeshRect;
}

type Rgba = readonly [number, number, number, number];
type PatchColors = [Rgba, Rgba, Rgba, Rgba];

/** `patch`'s corner colors, or `null` for a patch that is not drawn: one that cannot be evaluated, one
 *  collapsed to no area, or one with a color that does not parse, which warns once. */
function drawableColors(patch: MeshPatch): PatchColors | null {
  if (!isValidPatch(patch)) return null;
  const corners: Rgba[] = [];
  for (const color of patch.colors) {
    const rgba = typeof color === 'string' ? tryParseColor(color) : null;
    if (!rgba) {
      const label = typeof color === 'string' ? color : typeof color;
      warnOnce(`mesh-color:${label}`, `weasel: a mesh patch's color '${label}' does not parse; the patch is not drawn`);
      return null;
    }
    corners.push(rgba);
  }
  return hasArea(patch) ? corners as PatchColors : null;
}

/** The union of the bounds of every patch that is drawn, or `null` when none is. */
export function meshBounds(patches: readonly MeshPatch[]): MeshRect | null {
  return boundsOfDrawable(patches);
}

function boundsOfDrawable(
  patches: readonly MeshPatch[],
  visit?: (patch: MeshPatch, rgba: PatchColors, bounds: Rect) => void,
): MeshRect | null {
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const patch of patches) {
    const rgba = drawableColors(patch);
    if (!rgba) continue;
    const b = patchBounds(patch);
    visit?.(patch, rgba, b);
    minX = Math.min(minX, b.x);
    minY = Math.min(minY, b.y);
    maxX = Math.max(maxX, b.x + b.width);
    maxY = Math.max(maxY, b.y + b.height);
  }
  if (!Number.isFinite(minX) || maxX <= minX || maxY <= minY) return null;
  return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
}

/**
 * `patch` at the corners of its `grid` × `grid` cells, column by column. Its corner colors are blended in `space`,
 * premultiplied as a gradient's stops blend: along both edges, then between them, rather than by four weights, because
 * a perceptual space has no meaningful four-way mix. OKLCh's hue is an arc, which only two endpoints define.
 */
function gridOf(patch: MeshPatch, corners: PatchColors, grid: number, space: ColorSpace, toTexel: (p: MeshPoint) => MeshPoint): PatchVertex[][] {
  if (space === 'oklab' || space === 'oklch') return perceptualGridOf(patch, corners, grid, space, toTexel);
  return Array.from({ length: grid + 1 }, (_, i) => {
    const u = i / grid;
    const bottom = lerpPremultiplied(corners[0], corners[1], u, space);
    const top = lerpPremultiplied(corners[3], corners[2], u, space);
    return Array.from({ length: grid + 1 }, (__, j) => {
      const v = j / grid;
      return { at: toTexel(evalPatch(patch, u, v)), color: lerpPremultiplied(bottom, top, v, space) };
    });
  });
}

function perceptualGridOf(
  patch: MeshPatch, corners: PatchColors, grid: number, space: 'oklab' | 'oklch', toTexel: (p: MeshPoint) => MeshPoint,
): PatchVertex[][] {
  const column = perceptualColumnBlender(corners, space);
  return Array.from({ length: grid + 1 }, (_, i) => {
    const u = i / grid;
    const blend = column(u);
    return Array.from({ length: grid + 1 }, (__, j) => {
      const v = j / grid;
      return { at: toTexel(evalPatch(patch, u, v)), color: blend(v) };
    });
  });
}

function boundaryColor(corners: PatchColors, space: ColorSpace): (u: number, v: number) => number[] {
  if (space === 'oklab' || space === 'oklch') {
    const column = perceptualColumnBlender(corners, space);
    return (u, v) => column(u)(v);
  }
  return (u, v) => {
    const bottom = lerpPremultiplied(corners[0], corners[1], u, space);
    const top = lerpPremultiplied(corners[3], corners[2], u, space);
    return lerpPremultiplied(bottom, top, v, space);
  };
}

/**
 * Rasterize `patches` into a square bitmap covering their union, or `null`
 * when no patch is drawable. `size` is rounded up to a whole number, one at least.
 */
export function bakeMesh(
  patches: readonly MeshPatch[],
  space: ColorSpace = 'rgb',
  size: number = MESH_BAKE_SIZE,
): BakedMesh | null {
  const drawable: MeshPatch[] = [];
  const colors: PatchColors[] = [];
  const bounds: Rect[] = [];
  const box = boundsOfDrawable(patches, (patch, rgba, b) => {
    drawable.push(patch);
    colors.push(rgba);
    bounds.push(b);
  });
  if (!box) return null;
  size = Math.max(1, Math.ceil(size));
  const raster = new PatchRaster(size);
  const grid = gridFor(size);
  // The box maps onto texel *centers*, not texel edges: a corner of the mesh
  // lands at the center of the corner texel, so the outermost row and column
  // are covered rather than half-missed by a rasterizer testing centers.
  const span = Math.max(1, size - 1);
  const offset = (size - span) / 2;
  const toTexel = (p: { x: number; y: number }): { x: number; y: number } => ({
    x: ((p.x - box.x) / box.width) * span + offset,
    y: ((p.y - box.y) / box.height) * span + offset,
  });

  const seams = sharedBoundaries(drawable, grid);
  for (let i = 0; i < drawable.length; i += 1) {
    const rgba = colors[i];
    const points = gridOf(drawable[i], rgba, grid, space, toTexel);
    const sides = seams.get(i);
    rasterPatchGrid(raster, points, grid, sides && { sides, toTexel, color: boundaryColor(rgba, space) });
    const b = bounds[i];
    const lo = toTexel({ x: b.x, y: b.y });
    const hi = toTexel({ x: b.x + b.width, y: b.y + b.height });
    raster.compositePatch({
      minX: Math.max(0, Math.floor(lo.x) - 1), minY: Math.max(0, Math.floor(lo.y) - 1),
      maxX: Math.min(size - 1, Math.ceil(hi.x) + 1), maxY: Math.min(size - 1, Math.ceil(hi.y) + 1),
    });
  }

  return { pixels: raster.pixels, coverage: meshCoverage(raster), size, box };
}

function meshCoverage({ covered, pixels }: PatchRaster): Uint8ClampedArray | undefined {
  if (!covered.some((claim, i) => claim !== 0 && pixels[4 * i + 3] !== 255)) return undefined;
  const coverage = new Uint8ClampedArray(pixels.length);
  covered.forEach((claim, i) => { coverage[4 * i + 3] = claim === 0 ? 0 : 255; });
  return coverage;
}
