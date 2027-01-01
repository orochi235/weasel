/**
 * Glyph outlines as world-space meshes: each glyph's em-space fill or stroke
 * mesh, placed and concatenated so a run of outlined text is one draw.
 */
import type { Mesh } from '@weasel-js/geom/tessellate';
import type { LaidOutGroup, LaidOutOutlineGlyph } from '@weasel-js/text';
import { scaleVertexWidth, scaledDash, strokeHasInk, type Stroke, type StrokeTrim, type TrimAt } from '@weasel-js/paint';
import { alignedRibbonStroke, quantizeStrokeScale, strokeMetricOf } from '@weasel-js/stroke';
import { defaultOpenFill, type GlMat3 } from '@weasel-js/geom';
import { outlineGeneration } from './cache/outlineGeneration';
import { outlineMesh } from './cache/outlineMeshCache';
import { outlineStrokeMesh, quantizeEmWidth } from './cache/outlineStrokeMeshCache';
import { SYNTHETIC_ITALIC_RADIANS, glyphTurn } from '@weasel-js/text';

/**
 * Merge a group's glyphs into one mesh measured from `(dx, dy)`, its
 * `origin`, or `null` when nothing in it has area.
 *
 * Every glyph mesh here is `'nonzero'`, so concatenating their triangles is
 * sound — an even-odd mesh only resolves correctly through a stencil pass, and
 * merging one into a batch would fill its counters solid.
 */
export function outlineGroupMesh(group: LaidOutGroup, dx: number, dy: number): Mesh | null {
  return mergeGlyphMeshes(group, dx, dy, (glyph) => outlineMesh(glyph.key, glyph.d));
}

/**
 * The same merge for the group's stroke: one ribbon per glyph, tessellated in
 * em space.
 *
 * `stroke.width` is a world-unit measure and does not grow with `fontSize`;
 * dashes likewise. A synthetic oblique shears a world-width ribbon along with
 * the glyph, so the outline is marginally thicker across the lean than along
 * it — deliberate, because it keeps the outline glued to the glyph.
 *
 * A `{ px }` ribbon is built in the stretch of the whole em-to-screen map,
 * shear included, so it is that many pixels wide in every direction.
 * `stroke` is the group's own unless given.
 */
interface StrokeRibbonCache {
  generation: ReturnType<typeof outlineGeneration>;
  fillRule: ReturnType<typeof defaultOpenFill>;
  dx: number;
  dy: number;
  a: number;
  b: number;
  c: number;
  d: number;
  mesh: Mesh | null;
}

const strokeRibbons = new WeakMap<LaidOutGroup, StrokeRibbonCache>();

export function outlineGroupStrokeMesh(
  group: LaidOutGroup, dx: number, dy: number, transform: GlMat3, given?: Stroke, reuse = false,
): Mesh | null {
  if (!reuse || given) return buildGroupStrokeMesh(group, dx, dy, transform, given);
  const px = typeof group.stroke?.width === 'object';
  const a = px ? transform[0] : 0, b = px ? transform[1] : 0;
  const c = px ? transform[3] : 0, d = px ? transform[4] : 0;
  const generation = outlineGeneration();
  const fillRule = defaultOpenFill();
  const cached = strokeRibbons.get(group);
  if (cached?.generation === generation && cached.fillRule === fillRule && cached.dx === dx && cached.dy === dy && cached.a === a && cached.b === b && cached.c === c && cached.d === d) {
    return cached.mesh;
  }
  const mesh = buildGroupStrokeMesh(group, dx, dy, transform);
  strokeRibbons.set(group, { generation, fillRule, dx, dy, a, b, c, d, mesh });
  return mesh;
}

function buildGroupStrokeMesh(
  group: LaidOutGroup,
  dx: number,
  dy: number,
  transform: GlMat3,
  given?: Stroke,
): Mesh | null {
  const stroke = given ?? group.stroke;
  if (!strokeHasInk(stroke)) return null;
  const width = stroke.width ?? 1;
  const withAnchors = (stroke.vertexColors?.length ?? 0) > 0;
  if (typeof width === 'object') {
    const shear = shearOf(group);
    const [a, b, c, d] = [transform[0], transform[1], transform[3], transform[4]];
    return mergeGlyphMeshes(group, dx, dy, (glyph) => {
      if (!(glyph.scale > 0)) return null;
      const s = glyph.scale;
      // The em-to-screen map: shear, the glyph's turn, then `transform`.
      const [cos, sin] = glyphTurn(glyph.rotate);
      const ex = [cos * s, sin * s], ey = [-(cos * shear + sin) * s, (cos - sin * shear) * s];
      const space = strokeMetricOf(
        a * ex[0] + c * ex[1], b * ex[0] + d * ex[1], a * ey[0] + c * ey[1], b * ey[0] + d * ey[1],
      );
      const pxPerEm = quantizeStrokeScale(width.px, space.scale);
      if (!(pxPerEm > 0)) return null;
      // Dashes run the length of the contour, so the width's snapped scale would stretch them.
      const dashed = scaledDash(emLengths(stroke, 1 / s), 1 / space.scale);
      return outlineStrokeMesh(
        glyph.key, glyph.d, width.px / pxPerEm, dashed, space.metric ?? undefined, glyph.rotate,
      );
    }, withAnchors);
  }
  return mergeGlyphMeshes(group, dx, dy, (glyph) =>
    glyph.scale > 0
      ? outlineStrokeMesh(
        glyph.key, glyph.d, quantizeEmWidth(width / glyph.scale),
        scaledDash(emLengths(stroke, 1 / glyph.scale), 1 / glyph.scale), undefined, glyph.rotate,
      )
      : null, withAnchors);
}

/** An aligned glyph stroke's centered ribbon stroke at twice its width, `{ px }` widths kept in pixels. */
export function alignedGlyphStroke(stroke: Stroke): Stroke {
  const width = stroke.width ?? 1;
  if (typeof width !== 'object') return alignedRibbonStroke(stroke);
  return { ...alignedRibbonStroke({ ...stroke, width: 1 }), width: { px: 2 * width.px } };
}

/** `stroke`'s world-unit lengths besides width and dashes (`vertexWidths`, and a
 *  trim edge given as a length) multiplied by `k`, the em per world unit. */
function emLengths(stroke: Stroke, k: number): Stroke {
  const { vertexWidths, trim } = stroke;
  if (!vertexWidths?.length && !isLengthTrim(trim)) return stroke;
  return {
    ...stroke,
    ...(vertexWidths?.length ? { vertexWidths: vertexWidths.map((w) => scaleVertexWidth(w, k)) } : {}),
    ...(trim && isLengthTrim(trim) ? { trim: { ...trim, start: scaledAt(trim.start, k), end: scaledAt(trim.end, k) } } : {}),
  };
}

const isLengthAt = (at: TrimAt | undefined): at is { length: number } => typeof at === 'object' && 'length' in at;
const isLengthTrim = (trim: StrokeTrim | undefined): boolean =>
  trim !== undefined && (isLengthAt(trim.start) || isLengthAt(trim.end));
const scaledAt = (at: TrimAt | undefined, k: number): TrimAt | undefined =>
  isLengthAt(at) ? { length: at.length * k } : at;

const shearOf = (group: LaidOutGroup): number =>
  group.synthetic.italic ? Math.tan(SYNTHETIC_ITALIC_RADIANS) : 0;

/**
 * Transform each glyph's em-space mesh into the group's space, measured from
 * `(dx, dy)` so a far-off command keeps float32 precision, and concatenate. The
 * fill and stroke paths share the placement math: it must not fork, or an
 * outline would drift off the glyph it outlines.
 */
function mergeGlyphMeshes(
  group: LaidOutGroup,
  dx: number,
  dy: number,
  meshFor: (glyph: LaidOutOutlineGlyph) => Mesh | null,
  withAnchors = false,
): Mesh | null {
  const parts: { mesh: Mesh; glyph: LaidOutOutlineGlyph }[] = [];
  let vertexFloats = 0;
  let indexCount = 0;
  let anchored = true;
  for (const glyph of group.glyphs) {
    const mesh = meshFor(glyph);
    if (!mesh || mesh.indices.length === 0) continue;
    parts.push({ mesh, glyph });
    vertexFloats += mesh.vertices.length;
    indexCount += mesh.indices.length;
    anchored &&= mesh.anchorA !== undefined && mesh.anchorB !== undefined && mesh.anchorT !== undefined;
  }
  if (parts.length === 0) return null;

  // Matches the SDF vertex shader's skew exactly: x moves by
  // `(baselineY - y) * tan(angle)`, and in em space `baselineY - y` is
  // `-ey * scale`, so above-baseline vertices (negative ey) lean right. The
  // glyph's turn then rotates the sheared glyph about its pen.
  const shear = shearOf(group);

  const vertices = new Float32Array(vertexFloats);
  const indices = new Uint32Array(indexCount);
  let vi = 0;
  let ii = 0;
  let base = 0;
  for (const { mesh, glyph } of parts) {
    const { x, baselineY, scale } = glyph;
    const [cos, sin] = glyphTurn(glyph.rotate);
    const ox = mesh.origin?.x ?? 0, oy = mesh.origin?.y ?? 0;
    for (let k = 0; k < mesh.vertices.length; k += 2) {
      const ex = ox + mesh.vertices[k];
      const ey = oy + mesh.vertices[k + 1];
      const lx = (ex - ey * shear) * scale, ly = ey * scale;
      vertices[vi++] = x + lx * cos - ly * sin;
      vertices[vi++] = baselineY + lx * sin + ly * cos;
    }
    for (let k = 0; k < mesh.indices.length; k++) indices[ii++] = base + mesh.indices[k];
    base += mesh.vertices.length / 2;
  }
  const origin = { x: dx, y: dy };
  return withAnchors && anchored ? { vertices, indices, origin, ...mergedAnchors(parts, base) } : { vertices, indices, origin };
}

/** The parts' anchor data end to end. Every glyph indexes the stroke's one
 *  per-anchor array, so the indices carry over unchanged. */
function mergedAnchors(
  parts: readonly { mesh: Mesh }[], vertexCount: number,
): Pick<Mesh, 'anchorA' | 'anchorB' | 'anchorT'> {
  const anchorA = new Uint32Array(vertexCount), anchorB = new Uint32Array(vertexCount);
  const anchorT = new Float32Array(vertexCount);
  let at = 0;
  for (const { mesh } of parts) {
    anchorA.set(mesh.anchorA!, at);
    anchorB.set(mesh.anchorB!, at);
    anchorT.set(mesh.anchorT!, at);
    at += mesh.vertices.length / 2;
  }
  return { anchorA, anchorB, anchorT };
}
