/**
 * The shapes a built-in tile is made of, as data.
 *
 * One description, two renderers: `patterns-builtin` strokes/fills these to
 * an `OffscreenCanvas` to build the GL texture, and `@weasel-js/svg` maps
 * them to `<pattern>` children. Duplicating the tile drawing in the
 * serializer would let the raster and vector forms drift apart silently.
 */

import type { TilePatternSpec } from '@weasel-js/paint';
import { MAX_TILE_SIZE } from './rasterizeTile';

/** One primitive within a pattern tile, in tile-local coordinates. */
export type TileShape =
  | { kind: 'line'; x1: number; y1: number; x2: number; y2: number; width: number; color: string }
  | { kind: 'circle'; cx: number; cy: number; r: number; color: string }
  | { kind: 'ellipse'; cx: number; cy: number; rx: number; ry: number; rotation: number; color: string }
  | { kind: 'rect'; x: number; y: number; width: number; height: number; color: string };

/** A built-in tile's shapes plus the edge length they're drawn within. */
export interface TileGeometry {
  size: number;
  shapes: TileShape[];
}

/** Defaults per tile kind, matching each factory's signature. A given `size` rounds to whole pixels, since
 *  the raster tile can only hold whole ones and the vector tile has to repeat at the same period, and is held
 *  to the raster tile's largest. An infinite one stays infinite: like `createTilePattern`'s, it draws no tile. */
export function tileSize(spec: TilePatternSpec): number {
  const { size } = spec;
  if (size !== undefined) return Number.isFinite(size) ? Math.min(Math.round(size), MAX_TILE_SIZE) : size;
  switch (spec.kind) {
    case 'hatch': return 5;
    case 'crosshatch': return 6;
    case 'dots': return 6;
    case 'chunks': return 48;
    default: return 8;
  }
}

/** The most chunks one tile scatters, whatever its size and density. */
export const MAX_CHUNKS = 1 << 18;

/** Seeded PRNG (mulberry32) — `chunks` places its scatter with this, so the
 *  same `seed` yields the same tile in both the raster and vector paths. */
function mulberry32(seed: number): () => number {
  let s = seed | 0;
  return () => {
    s = (s + 0x6D2B79F5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Resolve a pattern spec to the shapes that make up one tile. Consumers that
 *  want to draw a pattern swatch themselves — a picker, an SVG export — read
 *  this rather than rasterizing a texture. A size holding no whole pixel, or an infinite one, has no shapes. */
export function tileGeometry(spec: TilePatternSpec): TileGeometry {
  const s = tileSize(spec);
  const { color } = spec;
  if (!(s >= 1 && s < Infinity)) return { size: s, shapes: [] };

  switch (spec.kind) {
    case 'hatch': {
      const width = spec.lineWidth ?? 1;
      return { size: s, shapes: forwardDiagonals(s, width, color) };
    }
    case 'crosshatch': {
      const width = spec.lineWidth ?? 0.8;
      return {
        size: s,
        shapes: [...forwardDiagonals(s, width, color), ...backwardDiagonals(s, width, color)],
      };
    }
    case 'dots': {
      const r = spec.radius ?? 1;
      if (!(r >= 0)) return { size: s, shapes: [] };
      if (r >= s * Math.SQRT1_2) return { size: s, shapes: [{ kind: 'rect', x: 0, y: 0, width: s, height: s, color }] };
      const c = s / 2, shapes: TileShape[] = [];
      for (const oy of wraps(c, r, s)) {
        for (const ox of wraps(c, r, s)) shapes.push({ kind: 'circle', cx: c + ox, cy: c + oy, r, color });
      }
      return { size: s, shapes };
    }
    case 'chunks': {
      const density = spec.density ?? 0.35;
      const chunkSize = spec.chunkSize ?? 3;
      const rand = mulberry32(spec.seed ?? 42);
      const wanted = Math.round((s * s * density) / (chunkSize * chunkSize));
      // No more chunks than the tile has pixels, nor than MAX_CHUNKS: past that a scatter covers nothing more,
      // and only hangs.
      const count = chunkSize > 0 && Number.isFinite(wanted) ? Math.min(wanted, s * s, MAX_CHUNKS) : 0;
      const shapes: TileShape[] = [];
      if (spec.bg !== undefined) {
        shapes.push({ kind: 'rect', x: 0, y: 0, width: s, height: s, color: spec.bg });
      }
      for (let i = 0; i < count; i++) {
        const cx = rand() * s;
        const cy = rand() * s;
        const w = chunkSize * (0.5 + rand());
        const h = chunkSize * (0.5 + rand());
        const rotation = rand() * Math.PI;
        // A chunk this wide covers the tile from anywhere in it, and copying it at every period it reaches
        // would only multiply shapes.
        if (Math.min(w, h) / 2 >= s * Math.SQRT2) {
          shapes.push({ kind: 'rect', x: 0, y: 0, width: s, height: s, color });
          continue;
        }
        // A chunk crossing an edge is drawn again past the opposite one, so
        // the tile repeats without cutting it off at the seam.
        const reach = Math.max(w, h) / 2;
        for (const oy of wraps(cy, reach, s)) {
          for (const ox of wraps(cx, reach, s)) {
            shapes.push({ kind: 'ellipse', cx: cx + ox, cy: cy + oy, rx: w / 2, ry: h / 2, rotation, color });
          }
        }
      }
      return { size: s, shapes };
    }
    default:
      return { size: s, shapes: [] };
  }
}

/** The offsets, whole periods of a tile `s` wide, that place a copy of something at `c` reaching `r` either
 *  side wherever a copy reaches into the tile: 0 first. */
function wraps(c: number, r: number, s: number): number[] {
  const out = [0];
  if (!(s > 0) || !Number.isFinite(r)) return out;
  for (let o = s; c + o - r < s; o += s) out.push(o);
  for (let o = -s; c + o + r > 0; o -= s) out.push(o);
  return out;
}

/** How far past the tile a diagonal and its stubs run: far enough that a butt cap clears the corner its
 *  line's width reaches across, which takes `width / (2√2)`. */
const overrun = (width: number): number => Math.max(1, width / 2);

/** The forward (`/`) diagonal, plus the two corner stubs that make it tile
 *  seamlessly across the edges. None for a width that is not positive, which a
 *  canvas ignores, stroking at the last width it was given, nor for an infinite one, which puts the ends at
 *  infinity. */
function forwardDiagonals(s: number, width: number, color: string): TileShape[] {
  if (!(width > 0 && width < Infinity)) return [];
  const e = overrun(width);
  return [
    { kind: 'line', x1: -e, y1: s + e, x2: s + e, y2: -e, width, color },
    { kind: 'line', x1: -e, y1: e, x2: e, y2: -e, width, color },
    { kind: 'line', x1: s - e, y1: s + e, x2: s + e, y2: s - e, width, color },
  ];
}

/** The backward (`\`) diagonal and its two stubs. */
function backwardDiagonals(s: number, width: number, color: string): TileShape[] {
  if (!(width > 0 && width < Infinity)) return [];
  const e = overrun(width);
  return [
    { kind: 'line', x1: -e, y1: -e, x2: s + e, y2: s + e, width, color },
    { kind: 'line', x1: s - e, y1: -e, x2: s + e, y2: e, width, color },
    { kind: 'line', x1: -e, y1: s - e, x2: e, y2: s + e, width, color },
  ];
}

/** Draw a tile's shapes to a 2D context — the raster half of the pair. */
export function drawTileShapes(oc: CanvasRenderingContext2D, geometry: TileGeometry): void {
  for (const shape of geometry.shapes) {
    if (shape.kind === 'line') {
      oc.strokeStyle = shape.color;
      oc.lineWidth = shape.width;
      oc.beginPath();
      oc.moveTo(shape.x1, shape.y1);
      oc.lineTo(shape.x2, shape.y2);
      oc.stroke();
      continue;
    }
    oc.fillStyle = shape.color;
    if (shape.kind === 'rect') {
      oc.fillRect(shape.x, shape.y, shape.width, shape.height);
      continue;
    }
    oc.beginPath();
    if (shape.kind === 'circle') {
      oc.arc(shape.cx, shape.cy, shape.r, 0, Math.PI * 2);
    } else {
      oc.ellipse(shape.cx, shape.cy, shape.rx, shape.ry, shape.rotation, 0, Math.PI * 2);
    }
    oc.fill();
  }
}
