/**
 * The shapes a built-in tile is made of, as data.
 *
 * One description, two renderers: `patterns-builtin` strokes/fills these to
 * an `OffscreenCanvas` to build the GL texture, and `@weasel-js/svg` maps
 * them to `<pattern>` children. Duplicating the tile drawing in the
 * serializer would let the raster and vector forms drift apart silently.
 */

import { tryParseColorAlpha, type TilePatternSpec } from '@weasel-js/paint';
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

type Drawn<S> = S extends { bg?: string } ? Required<Omit<S, 'bg'>> & { bg?: string } : Required<S>;

/** `spec` with every field it leaves out but `bg` filled in and its size as drawn, so two specs that draw one tile
 *  agree. */
export function drawnTileSpec(spec: TilePatternSpec): Drawn<TilePatternSpec> {
  const size = tileSize(spec);
  switch (spec.kind) {
    case 'hatch': return { ...spec, size, lineWidth: spec.lineWidth ?? 1 };
    case 'crosshatch': return { ...spec, size, lineWidth: spec.lineWidth ?? 0.8 };
    case 'dots': return { ...spec, size, radius: spec.radius ?? 1 };
    case 'chunks': return {
      ...spec, size, density: spec.density ?? 0.35, chunkSize: spec.chunkSize ?? 3, seed: spec.seed ?? 42,
    };
    default: return spec;
  }
}

/** The most chunks one tile scatters, or translucent copies of a line or dot it stacks, whatever its fields. */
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
export function tileGeometry(given: TilePatternSpec): TileGeometry {
  const s = tileSize(given);
  const spec = drawnTileSpec(given);
  const { color } = spec;
  if (!(s >= 1 && s < Infinity)) return { size: s, shapes: [] };

  switch (spec.kind) {
    case 'hatch':
      return { size: s, shapes: diagonals(s, spec.lineWidth, color, false) };
    case 'crosshatch': {
      const width = spec.lineWidth;
      return {
        size: s,
        shapes: [...diagonals(s, width, color, false), ...diagonals(s, width, color, true)],
      };
    }
    case 'dots':
      return { size: s, shapes: dots(s, spec.radius, color) };
    case 'chunks': {
      const chunkSize = spec.chunkSize;
      const rand = mulberry32(spec.seed);
      const wanted = Math.round((s * s * spec.density) / (chunkSize * chunkSize));
      // No more chunks than the tile has pixels, nor than MAX_CHUNKS: past that a scatter covers nothing more,
      // and only hangs.
      const count = chunkSize > 0 && Number.isFinite(wanted) ? Math.min(wanted, s * s, MAX_CHUNKS) : 0;
      const shapes: TileShape[] = [];
      if (spec.bg !== undefined) {
        shapes.push({ kind: 'rect', x: 0, y: 0, width: s, height: s, color: spec.bg });
      }
      const tile: TileShape = { kind: 'rect', x: 0, y: 0, width: s, height: s, color };
      const opaque = count > 0 && isOpaque(color);
      for (let i = 0; i < count && shapes.length < MAX_CHUNKS; i++) {
        const cx = rand() * s;
        const cy = rand() * s;
        const rx = chunkSize * (0.5 + rand()) / 2;
        const ry = chunkSize * (0.5 + rand()) / 2;
        const rotation = rand() * Math.PI;
        const inner = Math.min(rx, ry);
        if (opaque && coversTile(cx, cy, inner, s)) return { size: s, shapes: [tile] };
        const reach = Math.max(rx, ry);
        const xs = wraps(cx, reach, s, MAX_CHUNKS);
        for (const oy of wraps(cy, reach, s, MAX_CHUNKS)) {
          for (const ox of xs) {
            if (shapes.length === MAX_CHUNKS) break;
            const x = cx + ox, y = cy + oy;
            shapes.push(coversTile(x, y, inner, s) ? tile : { kind: 'ellipse', cx: x, cy: y, rx, ry, rotation, color });
          }
          if (shapes.length === MAX_CHUNKS) break;
        }
      }
      return { size: s, shapes };
    }
    default:
      return { size: s, shapes: [] };
  }
}

/** A dot of radius `r` at the tile's middle, and every copy of it a whole number of tiles away that reaches into
 *  the tile. Translucent copies stack where they overlap, as they do in the plane: a copy covering the whole tile
 *  is the tile's rect, and there are at most {@link MAX_CHUNKS}; an opaque dot covering it is the only shape. */
function dots(s: number, r: number, color: string): TileShape[] {
  // A canvas arc throws on a negative or NaN radius.
  if (!(r >= 0)) return [];
  const tile: TileShape = { kind: 'rect', x: 0, y: 0, width: s, height: s, color };
  if (r >= s * Math.SQRT1_2 && isOpaque(color)) return [tile];
  const c = s / 2, offsets = wraps(c, r, s, MAX_CHUNKS), shapes: TileShape[] = [];
  for (const oy of offsets) {
    for (const ox of offsets) {
      if (shapes.length >= MAX_CHUNKS) return shapes;
      const cx = c + ox, cy = c + oy;
      const far = Math.hypot(Math.max(Math.abs(cx), Math.abs(cx - s)), Math.max(Math.abs(cy), Math.abs(cy - s)));
      shapes.push(far <= r ? tile : { kind: 'circle', cx, cy, r, color });
    }
  }
  return shapes;
}

function coversTile(x: number, y: number, radius: number, size: number): boolean {
  if (radius < size * Math.SQRT1_2) return false;
  const dx = Math.max(Math.abs(x), Math.abs(size - x)), dy = Math.max(Math.abs(y), Math.abs(size - y));
  return dx * dx + dy * dy <= radius * radius;
}

/** The offsets, whole periods of a tile `s` wide, that place a copy of something at `c` reaching `r` either
 *  side wherever a copy reaches into the tile: 0 first, and no more than `limit`. */
function wraps(c: number, r: number, s: number, limit = Infinity): number[] {
  const out = [0];
  if (!(s > 0) || !Number.isFinite(r)) return out;
  for (let o = s; c + o - r < s && out.length < limit; o += s) out.push(o);
  for (let o = -s; c + o + r > 0 && out.length < limit; o -= s) out.push(o);
  return out;
}

/** Whether `color` hides what it is drawn over, so copies of a shape stacked on one point look like one. A color
 *  the paint package cannot read counts as translucent. */
function isOpaque(color: string): boolean {
  return tryParseColorAlpha(color) === 1;
}

/** Every copy of one family of diagonals reaching into the tile: those where `x + y` (forward, `/`) or `x - y`
 *  (backward, `\`) is a whole number of tiles, each run a pixel past the tile so its butt caps clear it.
 *  Translucent copies stack where they overlap, as they do in the plane: a copy covering the whole tile is the
 *  tile's rect, and there are at most {@link MAX_CHUNKS}. Opaque ones wide enough to touch cover the plane, and are
 *  the tile's rect alone: drawn one by one, their antialiased edges would leave seams. None for a width that is
 *  not positive, which a canvas ignores, stroking at the last width it was given, nor for an infinite one, which puts
 *  the ends at infinity. */
function diagonals(s: number, width: number, color: string, backward: boolean): TileShape[] {
  if (!(width > 0 && width < Infinity)) return [];
  // `c` is the copy's `x + y` (or `x - y`), which runs from `lo` to `hi` across the tile; it reaches `half`
  // either side.
  const lo = backward ? -s : 0, hi = lo + 2 * s, half = width * Math.SQRT1_2;
  const tile: TileShape = { kind: 'rect', x: 0, y: 0, width: s, height: s, color };
  if (2 * half >= s && isOpaque(color)) return [tile];
  const shapes: TileShape[] = [];
  for (let m = Math.ceil((lo - half) / s); m * s < hi + half && shapes.length < MAX_CHUNKS; m++) {
    const c = m * s;
    if (Math.max(c - lo, hi - c) <= half) {
      shapes.push(tile);
      continue;
    }
    // The ends sit where the other diagonal coordinate is a pixel past the tile.
    const a = backward ? -1 : -(s + 1), b = backward ? 2 * s + 1 : s + 1;
    shapes.push(backward
      ? { kind: 'line', x1: (a + c) / 2, y1: (a - c) / 2, x2: (b + c) / 2, y2: (b - c) / 2, width, color }
      : { kind: 'line', x1: (c + a) / 2, y1: (c - a) / 2, x2: (c + b) / 2, y2: (c - b) / 2, width, color });
  }
  return shapes;
}

/** Draw a tile's shapes to a 2D context — the raster half of the pair. Paints only the tile's `0,0,size,size`
 *  square, and leaves the context's state and current path as they were. */
export function drawTileShapes(
  oc: CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D, geometry: TileGeometry,
): void {
  const { size, shapes } = geometry;
  if (shapes.length === 0) return;
  oc.save();
  try {
    // `save` keeps no current path, so nothing here may begin one.
    const tile = new Path2D();
    tile.rect(0, 0, size, size);
    oc.clip(tile);
    oc.setLineDash([]);
    oc.lineCap = 'butt';
    for (const shape of shapes) {
      if (shape.kind === 'rect') {
        oc.fillStyle = shape.color;
        oc.fillRect(shape.x, shape.y, shape.width, shape.height);
        continue;
      }
      const path = new Path2D();
      if (shape.kind === 'line') {
        path.moveTo(shape.x1, shape.y1);
        path.lineTo(shape.x2, shape.y2);
        oc.strokeStyle = shape.color;
        oc.lineWidth = shape.width;
        oc.stroke(path);
        continue;
      }
      if (shape.kind === 'circle') path.arc(shape.cx, shape.cy, shape.r, 0, Math.PI * 2);
      else path.ellipse(shape.cx, shape.cy, shape.rx, shape.ry, shape.rotation, 0, Math.PI * 2);
      oc.fillStyle = shape.color;
      oc.fill(path);
    }
  } finally {
    oc.restore();
  }
}
