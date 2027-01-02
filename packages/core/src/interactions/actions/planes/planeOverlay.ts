/** The chrome an action drawing in a parallax plane publishes, carried back into the camera's world. */
import type { DragSample, OngoingOverlay } from '@weasel-js/routing';
import { fromPlane, rectFromPlane, type PlaneMap } from 'core/viewport/parallax';
import { multiply, type Affine, type Point, type Rect } from '@weasel-js/geom';
import { getOwn } from '@weasel-js/registry';
import { insertPreviewExtent, type InsertPreviewOverlay } from '../../../canvas/previews/insertPreviewExtent';

/** An overlay drawn in the plane, in the camera's world: what every painter
 *  reads an overlay as. */
export function overlayFromPlane(ov: OngoingOverlay, m: PlaneMap): OngoingOverlay {
  const pt = (p: Point) => fromPlane(m, p);
  switch (ov.kind) {
    case 'marquee':
      return { ...ov, start: pt(ov.start), current: pt(ov.current) };
    case 'lasso':
      return { ...ov, vertices: ov.vertices.map(pt), current: pt(ov.current) };
    case 'polyline':
    case 'brush':
      return { ...ov, points: ov.points.map(pt) };
    case 'reason':
      return { ...ov, at: pt(ov.at) };
    case 'insertPreview': {
      const lands = ov.lands ?? radialLandsUnder(ov, m);
      return {
        ...ov,
        bounds: rectFromPlane(m, ov.bounds),
        extras: insertExtrasFromPlane(ov.shape, ov.extras, m),
        ...(lands ? { lands: rectFromPlane(m, lands) } : {}),
        ...(ov.anchorPoint ? { anchorPoint: pt(ov.anchorPoint) } : {}),
        ...(ov.copyLevels ? { copyLevels: ov.copyLevels.map((level) => level.map((a) => affineFromPlane(m, a))) } : {}),
      };
    }
  }
}

/** Where a radial insert drawn in the plane lands, when `m` scales the plane's
 *  axes apart: one radius cannot carry that, so the preview is fitted to it. */
function radialLandsUnder(ov: InsertPreviewOverlay, m: PlaneMap): Rect | undefined {
  if (m.scale.x === m.scale.y || (ov.shape !== 'polygon' && ov.shape !== 'star')) return undefined;
  return insertPreviewExtent(ov).bounds;
}

/** `a`, an affine of the plane's world, as the one of the camera's world that
 *  draws the same: into the plane, through `a`, and back out. */
function affineFromPlane(m: PlaneMap, a: Affine): Affine {
  const into: Affine = [m.scale.x, 0, 0, m.scale.y, m.offset.x, m.offset.y];
  const out: Affine = [1 / m.scale.x, 0, 0, 1 / m.scale.y, -m.offset.x / m.scale.x, -m.offset.y / m.scale.y];
  return multiply(multiply(out, a), into);
}

/** Which `extras` keys each kit insert shape carries geometry in: points, and radii. */
type PlaneExtraKey = 'a' | 'b' | 'center' | 'radius' | 'outerRadius';
const PLANE_EXTRAS: Readonly<Record<string, { points: readonly PlaneExtraKey[]; radii: readonly PlaneExtraKey[] }>> = {
  line: { points: ['a', 'b'], radii: [] },
  polygon: { points: ['center'], radii: ['radius'] },
  star: { points: ['center'], radii: ['outerRadius'] },
  pencil: { points: [], radii: [] },
};

/** The geometry the kit's insert kinds carry in `extras`, in the camera's
 *  world. A consumer kind's extras are opaque, and pass through. */
function insertExtrasFromPlane(shape: string, extras: unknown, m: PlaneMap): unknown {
  const keys = getOwn(PLANE_EXTRAS, shape);
  if (!keys || extras === null || typeof extras !== 'object') return extras;
  const e = extras as Partial<Record<PlaneExtraKey | 'samples', unknown>>;
  const pt = (p: unknown) => fromPlane(m, p as Point);
  // Under a map scaling the axes apart, `radialLandsUnder` fits the shape.
  const r = (v: unknown) => (typeof v === 'number' ? v / ((m.scale.x + m.scale.y) / 2) : v);
  const out: Partial<Record<PlaneExtraKey | 'samples', unknown>> = { ...e };
  for (const key of keys.points) if (e[key]) out[key] = pt(e[key]);
  for (const key of keys.radii) if (Object.hasOwn(e, key)) out[key] = r(e[key]);
  if (shape === 'pencil' && Array.isArray(e['samples'])) {
    out['samples'] = (e['samples'] as DragSample[]).map((s) => ({ ...s, ...pt(s) }));
  }
  return out;
}
