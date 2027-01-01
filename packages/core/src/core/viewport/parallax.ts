import { normalizeZoom, rectBetween, type Rect } from '@weasel-js/geom';
import type { View } from './view';

/** One value for both axes, or a separate value per axis. */
export type ScalarOrXY = number | Readonly<{ x: number; y: number }>;

/** How a parallax plane tracks the camera: `pan` is the fraction of the
 *  camera's translation it follows (1 = locked to the scene, 0 = fixed to the
 *  screen), `zoom` the same for scale, and `anchor` the camera position
 *  (`view.x` / `view.y`) the translation is measured from — every plane lines
 *  up when the camera sits there. */
export interface ParallaxOptions {
  readonly pan: ScalarOrXY;
  readonly zoom?: ScalarOrXY;
  readonly anchor?: Readonly<{ x: number; y: number }>;
}

function asXY(v: ScalarOrXY): Readonly<{ x: number; y: number }> {
  return typeof v === 'number' ? { x: v, y: v } : v;
}

/** A name equal for two layers that move together under every camera: '' for one that follows the camera
 *  exactly, configured or not. An anchor counts only on an axis whose pan is not 1, since a plane that pans
 *  with the camera never reads it. */
export function planeKey(p: ParallaxOptions | undefined): string {
  if (p === undefined) return '';
  const pan = asXY(p.pan), zoom = asXY(p.zoom ?? 1), anchor = p.anchor ?? { x: 0, y: 0 };
  const axis = (p: number, z: number, a: number): string => (p === 1 && z === 1 ? '' : `${p},${z},${p === 1 ? 0 : a}`);
  const x = axis(pan.x, zoom.x, anchor.x), y = axis(pan.y, zoom.y, anchor.y);
  return x === '' && y === '' ? '' : `${x} ${y}`;
}

/**
 * Pure derivation of a parallax plane's inner `View` from the camera view
 * plus per-plane factors.
 *
 * `pan` controls how much the plane translates with the camera (1 = normal,
 * 0 = locked to `anchor`, >1 = leads). `zoom` controls how much it scales
 * with camera zoom, as an exponent on the camera's zoom (1 = normal, 0 = fixed
 * at identity scale, 2 = twice the camera's zoom steps, so a camera at 2 gives
 * the plane 4 and a camera at 0.5 gives it 0.25); a flipped camera axis stays
 * flipped in the plane. `anchor`
 * (default origin) is the camera position at which all planes agree.
 *
 * Identity holds: `pan=1, zoom=1` returns a view equal to `outer`.
 */
export function deriveParallaxView(outer: View, opts: ParallaxOptions): View {
  const p = asXY(opts.pan);
  const z = asXY(opts.zoom ?? 1);
  const a = opts.anchor ?? { x: 0, y: 0 };
  return {
    x: track(a.x, outer.x, p.x),
    y: track(a.y, outer.y, p.y),
    scale: { x: trackZoom(outer.scale.x, z.x), y: trackZoom(outer.scale.y, z.y) },
  };
}

/** `from` moved toward `to` by `factor`, landing on each exactly at 0 and 1. */
function track(from: number, to: number, factor: number): number {
  return from * (1 - factor) + to * factor;
}

/** A plane's scale on one axis: the camera's magnitude raised to `factor`, so a leading plane
 *  zooms out by ratios and never reaches zero, and it keeps the camera's sign (a y-up camera's
 *  planes are y-up). */
function trackZoom(outer: number, factor: number): number {
  const raw = Math.abs(outer) ** factor;
  // Past the double range is held at its limit, not read as the floor `normalizeZoom` gives Infinity.
  const magnitude = raw === Infinity ? Number.MAX_VALUE : normalizeZoom(raw);
  return outer < 0 ? -magnitude : magnitude;
}

/** How a point of the camera's world lands in a plane's world, per axis:
 *  `plane = world * scale + offset`. A plane draws its content through its
 *  own view; this is what lets a pointer, a marquee or a selection box cross
 *  between that view and the camera's. */
export interface PlaneMap {
  scale: { x: number; y: number };
  offset: { x: number; y: number };
}

/** The map from `outer`'s world into the world of a plane drawn through
 *  `deriveParallaxView(outer, opts)` — the one that puts both points under the
 *  same pixel. */
export function planeMap(outer: View, opts: ParallaxOptions): PlaneMap {
  const inner = deriveParallaxView(outer, opts);
  const kx = outer.scale.x / inner.scale.x;
  const ky = outer.scale.y / inner.scale.y;
  return {
    scale: { x: kx, y: ky },
    offset: { x: inner.x - kx * outer.x, y: inner.y - ky * outer.y },
  };
}

/** The view in the world a plane map describes. */
export function viewInPlane(view: View, plane: PlaneMap): View {
  return {
    ...toPlane(plane, view),
    scale: { x: view.scale.x / plane.scale.x, y: view.scale.y / plane.scale.y },
  };
}

/** Map a point from the outer view's world into the plane's world. */
export function toPlane(m: PlaneMap, p: { x: number; y: number }): { x: number; y: number } {
  return { x: p.x * m.scale.x + m.offset.x, y: p.y * m.scale.y + m.offset.y };
}

/** Map a point from the plane's world back into the outer view's world. */
export function fromPlane(m: PlaneMap, p: { x: number; y: number }): { x: number; y: number } {
  return { x: (p.x - m.offset.x) / m.scale.x, y: (p.y - m.offset.y) / m.scale.y };
}

function mapRect(r: Rect, map: (p: { x: number; y: number }) => { x: number; y: number }): Rect {
  const a = map({ x: r.x, y: r.y });
  const b = map({ x: r.x + r.width, y: r.y + r.height });
  return rectBetween(a.x, a.y, b.x, b.y);
}

/** A camera-world rect in the plane's world. The map is axis-aligned, so a
 *  rect stays a rect; a flipped axis is normalized back to a positive size. */
export function rectToPlane<R extends Rect>(m: PlaneMap, r: R): Omit<R, keyof Rect> & Rect {
  return { ...r, ...mapRect(r, (p) => toPlane(m, p)) };
}

/** A plane-world rect in the camera's world — see {@link rectToPlane}. */
export function rectFromPlane<R extends Rect>(m: PlaneMap, r: R): Omit<R, keyof Rect> & Rect {
  return { ...r, ...mapRect(r, (p) => fromPlane(m, p)) };
}

/** The map from one world into another, where `null` is the camera's own:
 *  `fromPlane(from)`, then `toPlane(to)`. Null when the two are the same
 *  world, so a caller can skip the work. */
export function planeToPlane(from: PlaneMap | null, to: PlaneMap | null): PlaneMap | null {
  if (from === to) return null;
  const f = from ?? IDENTITY_MAP;
  const t = to ?? IDENTITY_MAP;
  const sx = t.scale.x / f.scale.x;
  const sy = t.scale.y / f.scale.y;
  const m = {
    scale: { x: sx, y: sy },
    offset: { x: t.offset.x - f.offset.x * sx, y: t.offset.y - f.offset.y * sy },
  };
  return m.scale.x === 1 && m.scale.y === 1 && m.offset.x === 0 && m.offset.y === 0 ? null : m;
}

const IDENTITY_MAP: PlaneMap = { scale: { x: 1, y: 1 }, offset: { x: 0, y: 0 } };

/** The map as an affine matrix in `@weasel-js/geom`'s `[a, b, c, d, e, f]`
 *  order, for `transformPath` and friends. */
export function planeMatrix(m: PlaneMap): [number, number, number, number, number, number] {
  return [m.scale.x, 0, 0, m.scale.y, m.offset.x, m.offset.y];
}
