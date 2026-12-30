/**
 * The `mesh-gradient` paint kind — PDF's shading types 6 and 7 as a registered
 * paint: a set of curved quadrilateral patches, each with a color at every
 * corner.
 *
 * It uses only the slots `registerPaintKind` gives a consumer, so whatever it
 * can do, a consumer's own kind can do too.
 */

import type { GradStop } from '@weasel-js/paint';
import { DEG_TO_RAD, mat3, trimNumber, maxOf, minOf, type Rect } from '@weasel-js/geom';
import type { PaintBindContext, PaintBinding, PaintDrawKind, PaintResources, PaintTexture } from '../paintKinds';
import { placedStops, rampBlend, rgbaToHex, tryParseColor } from '@weasel-js/paint';
import { oklabToOklch, oklabToSrgbU8, oklchToOklab, srgbFloatToOklab } from '@weasel-js/paint';
import type { ColorRamp, ColorSpace, Paint, PaintUnits } from '@weasel-js/paint';
import { bakeMesh, meshBounds, type MeshRect } from './bake';
import { MeshBakeCache, meshBakeSize } from './bakeCache';
import { isValidPatch, patchPoints, type MeshPatch, type MeshPoint } from './surface';
import { MESH_FRAG_SRC, MESH_PROGRAM_ID, MESH_VERT_SRC } from './meshShader';
import { MESH_WGSL } from '../gpu/webgpu/wgsl/meshPaint';
import { escapeAttr } from '@weasel-js/registry';
import { meshRampEdgeColor, meshRampInteriorStops } from './meshRampEdge';

export type { MeshPatch, MeshPoint } from './surface';

/**
 * A mesh gradient paint.
 *
 * `patches` are in the space `units` names, the same way a gradient's
 * geometry is — under `'bounds'` every point is a fraction of the painted
 * node's box, which is what lets the paint survive a resize.
 *
 * `interpolate` is the space corner colors blend through, matching the three
 * gradients.
 *
 * A paint must not be changed once drawn: the renderer keeps its bake keyed by
 * the paint object, so new patches or a new `interpolate` go in a new paint,
 * as `moveMeshHandle` returns one.
 */
export interface MeshGradientPaint {
  readonly kind: 'mesh-gradient';
  readonly patches: readonly MeshPatch[];
  readonly units?: PaintUnits;
  readonly interpolate?: ColorSpace;
  readonly opacity?: number;
}

/** The kind's id, as `Paint['fill']` carries it. */
export const MESH_GRADIENT_KIND = 'mesh-gradient';

/** Expose the mesh fields without reopening the closed `Paint.kind` union. */
export function isMeshGradientPaint(fill: Paint | null | undefined): fill is Paint & Omit<MeshGradientPaint, 'kind'> {
  // `Paint`'s discriminant stays closed over the built-in kinds — see
  // `asPaint` — so a registered kind reads it widened.
  return fill != null && (fill.kind as string | undefined) === MESH_GRADIENT_KIND;
}

function asMesh(fill: Paint): MeshGradientPaint {
  return fill as unknown as MeshGradientPaint;
}

/** `mesh`'s patches, none for a mesh read from a document with its list missing. */
export function patchesOf(mesh: MeshGradientPaint): readonly MeshPatch[] {
  return (mesh.patches as typeof mesh.patches | undefined) ?? [];
}

// `asPaint`'s cast, kept local: this module must import nothing from the
// registry, whose state the lazy kind's self-contained copy would duplicate.
function asFill(mesh: MeshGradientPaint): Paint {
  return mesh as unknown as Paint;
}

/**
 * `color` moved in OKLCh — lightness, chroma and hue by the given deltas, with
 * its alpha kept. The seed's corners come from one color, and they have to
 * differ enough to read as a mesh rather than as a flat fill.
 */
function shifted(color: string, dL: number, cScale: number, dHueDeg: number): string {
  const rgba = tryParseColor(color);
  if (!rgba) return color;
  const [r, g, b, a] = rgba;
  const [L, A, B] = srgbFloatToOklab(r, g, b);
  const [, C, h] = oklabToOklch(L, A, B);
  const [nL, nA, nB] = oklchToOklab(
    Math.min(1, Math.max(0, L + dL)),
    Math.max(0, C * cScale),
    h + dHueDeg * DEG_TO_RAD,
  );
  const [nr, ng, nb] = oklabToSrgbU8(nL, nA, nB);
  return rgbaToHex([nr / 255, ng / 255, nb / 255, a]);
}

/** A one-patch square covering the unit box, its four corners four readings of
 *  `color` — a mesh seeded from a solid has to show *something* curved, or
 *  switching kind looks like nothing happened. */
export function seedMeshPatch(color: string): MeshGradientPaint {
  const corners: MeshPoint[] = [
    { x: 0, y: 0 }, { x: 1, y: 0 }, { x: 1, y: 1 }, { x: 0, y: 1 },
  ];
  const points: MeshPoint[] = [];
  for (let i = 0; i < 4; i++) {
    const a = corners[i];
    const b = corners[(i + 1) % 4];
    // Bow each edge outward by an eighth, so the seed is a patch and not a
    // rectangle wearing one's clothes.
    const nx = (b.y - a.y) * 0.125;
    const ny = -(b.x - a.x) * 0.125;
    points.push(
      a,
      { x: a.x + (b.x - a.x) / 3 + nx, y: a.y + (b.y - a.y) / 3 + ny },
      { x: a.x + (2 * (b.x - a.x)) / 3 + nx, y: a.y + (2 * (b.y - a.y)) / 3 + ny },
    );
  }
  return {
    kind: MESH_GRADIENT_KIND,
    patches: [{
      points: patchPoints(points),
      colors: [
        color,
        shifted(color, 0.14, 0.85, 0),
        shifted(color, -0.06, 1.1, 38),
        shifted(color, -0.16, 1.0, -22),
      ],
    }],
    units: 'bounds',
  };
}

/** The straight-edged patch covering `[x0, x1] × [0, 1]`, in walk order. */
function bandPatch(x0: number, x1: number, left: string, right: string): MeshPatch {
  const corners: MeshPoint[] = [{ x: x0, y: 0 }, { x: x1, y: 0 }, { x: x1, y: 1 }, { x: x0, y: 1 }];
  const points: MeshPoint[] = [];
  for (let i = 0; i < 4; i++) {
    const a = corners[i];
    const b = corners[(i + 1) % 4];
    points.push(a, { x: a.x + (b.x - a.x) / 3, y: a.y + (b.y - a.y) / 3 }, { x: a.x + (2 * (b.x - a.x)) / 3, y: a.y + (2 * (b.y - a.y)) / 3 });
  }
  return { points: patchPoints(points), colors: [left, right, right, left] };
}

/**
 * A ramp as a mesh: one full-height band per gap between neighboring
 * stops, colored left to right, and a band in the end color from 0 to the
 * first stop and from the last to 1, as a ramp pads. A stop outside 0..1 is
 * replaced by the ramp's color at the edge it lies past. The bands blend in
 * the ramp's `interpolate`, so a horizontal gradient survives the switch
 * unchanged unless it goes the longer way around or eases: a mesh holds neither
 * a `hue` nor an `ease`, and blends the shorter way, evenly. A zero-width gap is
 * a hard break and gets no band, and a ramp with no stops is transparent.
 */
export function meshFromStops(ramp: ColorRamp): MeshGradientPaint {
  const space = ramp.interpolate ?? 'rgb';
  const sorted = placedStops(ramp.stops);
  if (sorted.length === 0) {
    return { kind: MESH_GRADIENT_KIND, patches: [bandPatch(0, 1, '#00000000', '#00000000')], units: 'bounds', interpolate: space };
  }
  const inside = sorted
    .filter((s) => s.offset >= 0 && s.offset <= 1)
    .map((s) => ({ offset: s.offset, color: s.color }));
  if (!(inside[0]?.offset === 0)) {
    const color = sorted[0].offset < 0 ? meshRampEdgeColor(ramp, sorted, 0) : sorted[0].color;
    inside.unshift({ offset: 0, color });
  }
  if (!(inside[inside.length - 1].offset === 1)) {
    const last = sorted[sorted.length - 1];
    const color = last.offset > 1 ? meshRampEdgeColor(ramp, sorted, 1) : last.color;
    inside.push({ offset: 1, color });
  }
  const extra = meshRampInteriorStops(ramp, sorted);
  if (extra.length > 0) {
    inside.push(...extra);
    inside.sort((a, b) => a.offset - b.offset);
  }
  const patches: MeshPatch[] = [];
  for (let i = 0; i < inside.length - 1; i++) {
    const a = inside[i];
    const b = inside[i + 1];
    if (b.offset > a.offset) patches.push(bandPatch(a.offset, b.offset, a.color, b.color));
  }
  return { kind: MESH_GRADIENT_KIND, patches, units: 'bounds', interpolate: space };
}

/**
 * A mesh read as a stop list: every patch's top edge — corner 0 to corner 1 —
 * placed by its `x` across the mesh's horizontal extent. The inverse of
 * `meshFromStops`, and for any other mesh the ramp across its top.
 */
export function meshStops(mesh: MeshGradientPaint): GradStop[] {
  const valid = patchesOf(mesh).filter(isValidPatch);
  if (valid.length === 0) return [];
  const xs = valid.flatMap((p) => [p.points[0].x, p.points[3].x]);
  const lo = minOf(xs);
  const span = maxOf(xs) - lo;
  const offsetOf = (x: number) => (span > 0 ? (x - lo) / span : 0);
  // `side` is 0 for a patch's left corner and 1 for its right one. At an offset two patches share, the
  // right corner of the patch ending there comes first, whichever order the patches are stored in.
  const placed: (GradStop & { side: number })[] = [];
  const seen = new Set<string>();
  for (const patch of valid) {
    const start = patch.points[0];
    const end = patch.points[3];
    const startSide = start.x > end.x ? 1 : 0;
    for (const [side, point, color] of [[startSide, start, patch.colors[0]], [1 - startSide, end, patch.colors[1]]] as const) {
      const offset = offsetOf(point.x);
      const key = `${offset} ${color}`;
      if (seen.has(key)) continue;
      seen.add(key);
      placed.push({ offset, color, side });
    }
  }
  placed.sort((a, b) => a.offset - b.offset || b.side - a.side);
  const stops: GradStop[] = placed.map(({ offset, color }) => ({ offset, color }));
  // An end stop repeating its neighbor's color is a pad band's, which the ramp pads by itself.
  while (stops.length > 1 && stops[0].color === stops[1].color) stops.shift();
  while (stops.length > 1 && stops[stops.length - 1].color === stops[stops.length - 2].color) stops.pop();
  return stops;
}

/** Every patch mapped through `move`; one that cannot be evaluated is kept as it is. */
function mapPatches(mesh: MeshGradientPaint, move: (p: MeshPoint) => MeshPoint): MeshPatch[] {
  return patchesOf(mesh).map((patch) => (isValidPatch(patch) ? { ...patch, points: patchPoints(patch.points.map(move)) } : patch));
}

// ─── The bake cache ─────────────────────────────────────────────────────────
//
// A kind owns its own GPU state; the registry hands it a way to make textures
// and a resource lifetime. One cache per lifetime, so two renderers — or one renderer past a
// context restore — never trade textures, and the lifetime's end frees them.

/** The paint a pose-frame copy was made from. A copy is rebuilt whenever its
 *  node's pose changes, and bakes the same texels as copies with the same axis directions. */
const BAKE_SOURCE = new WeakMap<object, object>();
const REFLECTED_BAKE_SOURCES = {
  x: new WeakMap<object, object>(),
  y: new WeakMap<object, object>(),
  xy: new WeakMap<object, object>(),
};

function bakeSourceFor(fill: Paint, box: Rect): object {
  if (box.width >= 0 && box.height >= 0) return fill;
  const sources = box.width < 0
    ? (box.height < 0 ? REFLECTED_BAKE_SOURCES.xy : REFLECTED_BAKE_SOURCES.x)
    : REFLECTED_BAKE_SOURCES.y;
  let key = sources.get(fill);
  if (!key) sources.set(fill, (key = {}));
  return key;
}

interface MeshTextures {
  color: PaintTexture;
  coverage: PaintTexture;
}

const CACHES = new WeakMap<PaintResources, MeshBakeCache<MeshTextures>>();

function cacheFor(ctx: PaintBindContext): MeshBakeCache<MeshTextures> {
  const { resources, deleteTexture } = ctx;
  let cache = CACHES.get(resources);
  if (!cache) {
    const made = new MeshBakeCache<MeshTextures>(({ color, coverage }) => {
      deleteTexture(color);
      if (coverage !== color) deleteTexture(coverage);
    });
    resources.onRelease(() => {
      made.clear();
      CACHES.delete(resources);
    });
    CACHES.set(resources, made);
    cache = made;
  }
  return cache;
}

/** Device pixels the larger side of `box` covers when drawn in `units`. */
function devicePixelsOf(ctx: PaintBindContext, mesh: MeshGradientPaint, box: MeshRect): number {
  const m = ctx.spaceToDevice(mesh.units);
  if (!m) return Number.NaN;
  return Math.max(box.width * Math.hypot(m[0], m[1]), box.height * Math.hypot(m[3], m[4]));
}

function ensureBake(ctx: PaintBindContext, mesh: MeshGradientPaint, box: MeshRect): MeshTextures | null {
  const size = meshBakeSize(devicePixelsOf(ctx, mesh, box), ctx.maxTextureSize);

  const cache = cacheFor(ctx);
  const key = BAKE_SOURCE.get(mesh) ?? mesh;
  const hit = cache.get(key, size);
  if (hit) return hit;

  const baked = bakeMesh(patchesOf(mesh), mesh.interpolate ?? 'rgb', size);
  if (!baked) return null;

  const color = ctx.createTexture(baked.size, baked.size, baked.pixels);
  try {
    const coverage = baked.coverage ? ctx.createTexture(baked.size, baked.size, baked.coverage) : color;
    const textures = { color, coverage };
    cache.set(key, size, textures, baked.pixels.byteLength + (baked.coverage?.byteLength ?? 0));
    return textures;
  } catch (error) {
    ctx.deleteTexture(color);
    throw error;
  }
}

function bindMesh(ctx: PaintBindContext, fill: Paint): PaintBinding | null {
  const mesh = asMesh(fill);
  const box = meshBounds(patchesOf(mesh));
  if (!box) return null;
  // Before the bake: a frame with no inverse draws nothing, so it must not bake or evict anything either.
  const inverse = ctx.spaceInverse(mesh.units, box);
  if (!inverse) return null;

  const texture = ensureBake(ctx, mesh, box);
  if (!texture) return null;

  return {
    program: MESH_PROGRAM_ID,
    uniforms: {
      u_worldInv: mat3.toUniform(inverse),
      u_sampler: texture.color,
      u_coverage: texture.coverage,
      u_meshSize: [box.width, box.height],
      u_opacity: mesh.opacity ?? 1,
      u_alpha: ctx.alpha,
    },
  };
}

/** The kind's draw half, shader program included. `@weasel-js/paint-kinds`
 *  (`meshKind.ts`) adds the editor's slots and registers the whole entry. */
export const meshDrawKind: PaintDrawKind = {
  id: MESH_GRADIENT_KIND,
  programs: { [MESH_PROGRAM_ID]: { glsl: { vert: MESH_VERT_SRC, frag: MESH_FRAG_SRC }, wgsl: { frag: MESH_WGSL } } },
  bind: bindMesh,
  toLocalUnits: (fill, box: Rect) => {
    const mesh = asMesh(fill);
    if (mesh.units !== 'bounds') return fill;
    const posed = asFill({
      ...mesh,
      patches: mapPatches(mesh, (p) => ({
        x: box.x + p.x * box.width,
        y: box.y + p.y * box.height,
      })),
      units: 'local' as const,
    });
    BAKE_SOURCE.set(posed, bakeSourceFor(fill, box));
    return posed;
  },
  toBoundsUnits: (fill, box: Rect) => {
    const mesh = asMesh(fill);
    if (mesh.units === 'bounds' || box.width === 0 || box.height === 0) return fill;
    return asFill({
      ...mesh,
      patches: mapPatches(mesh, (p) => ({
        x: (p.x - box.x) / box.width,
        y: (p.y - box.y) / box.height,
      })),
      units: 'bounds' as const,
    });
  },
};

/**
 * The `<defs>` entry for a mesh paint, in weasel's own namespace.
 *
 * Not SVG's abandoned `<meshgradient>`: that vocabulary only reaches Coons
 * patches, shares patch edges implicitly — a reader that gets the sharing
 * wrong tears the surface rather than failing outright — and has exactly one
 * implementation in the world. Ours writes every patch's points in full.
 * `@weasel-js/svg` puts the paint fallback color beside the reference, so a
 * foreign renderer paints flat instead of nothing.
 */
export function meshGradientXml(id: string, mesh: MeshGradientPaint): string {
  const P = 'wzl';
  const units = mesh.units === 'bounds' ? 'objectBoundingBox' : 'userSpaceOnUse';
  // `gradientUnits` has no screen or node space; this keeps the one a reader restores beside it.
  const space = mesh.units === 'bounds' || mesh.units === 'world' ? '' : ` units="${escapeAttr(mesh.units ?? 'screen')}"`;
  const blend = rampBlend(mesh).space;
  const mix = blend === 'rgb' ? '' : ` interpolate="${blend}"`;
  const valid = patchesOf(mesh).filter(isValidPatch);
  const xPlaces = placesFor(valid.flatMap((p) => p.points.map((q) => q.x)));
  const yPlaces = placesFor(valid.flatMap((p) => p.points.map((q) => q.y)));
  const patches = valid.map((patch) => {
    const points = patch.points.map((p) => `${trimNumber(p.x, xPlaces)},${trimNumber(p.y, yPlaces)}`).join(' ');
    // `;`, not a space: a CSS color such as `rgb(255, 0, 0)` holds spaces of its own.
    const colors = patch.colors.join(';');
    return `<${P}:patch points="${points}" colors="${escapeAttr(colors)}"/>`;
  }).join('');
  return (
    `<${P}:meshGradient id="${escapeAttr(id)}" gradientUnits="${units}"${space}${mix}>` +
    `${patches}</${P}:meshGradient>`
  );
}

/** Decimal places that keep coordinates `values` to a millionth of their span, and never fewer than six. */
function placesFor(values: readonly number[]): number {
  const span = values.length > 0 ? maxOf(values) - minOf(values) : 0;
  return span > 0 ? Math.min(100, Math.max(6, 6 + Math.ceil(-Math.log10(span)))) : 6;
}
