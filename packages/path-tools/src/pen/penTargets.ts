/** What a pen press lands on: the first anchor's close zone, an open path's end, or a snapped point. */
import {
  deriveParallaxView, planeMap, planeMatrix, planeToPlane, toPlane,
  type ModifierState, type ParallaxOptions, type PlaneMap, type SnapBegin, type SnapDep, type View,
} from '@weasel-js/core';
import type { ActionDeps } from '@weasel-js/routing';
import { nearestPathAnchor, pxExtent, transformPath, withinPxRadius, type PathAnchorHit, type Point, type PolygonPath } from '@weasel-js/geom';
import type { PenScratch } from './usePenTool';

/** The world a pen draft is held in: the one `layer`'s nodes are stored in,
 *  which the camera's world reaches through the layer's parallax as it is now. */
export interface PenPlane {
  layer: string;
  /** The layer's parallax, read now; undefined while it has none. */
  parallax(): ParallaxOptions | undefined;
}

/** The plane of `layer`'s nodes; null for no layer, the camera's own world. */
export function penPlaneOf(deps: ActionDeps, layer: string | undefined): PenPlane | null {
  if (layer === undefined) return null;
  const scene = deps.scene;
  return { layer, parallax: () => scene?.layers?.find((candidate) => candidate.id === layer)?.parallax };
}

/** The layer node `id` is on. */
export const layerOfNode = (deps: ActionDeps, id: string): string | undefined => deps.scene?.get(id as never)?.layer;

/** The map from `view`'s world into `plane`'s, read now; null when they are one world. */
export function planeMapIn(view: View | undefined, plane: PenPlane | null): PlaneMap | null {
  const parallax = plane?.parallax();
  return parallax && view ? planeMap(view, parallax) : null;
}

/** The view `plane` is drawn through under the camera `view`. */
export function planeViewIn(view: View, plane: PenPlane | null): View {
  const parallax = plane?.parallax();
  return parallax ? deriveParallaxView(view, parallax) : view;
}

/** How a draft held in a plane meets the camera of the deps it is read
 *  through, now: the map a camera-world point takes into the draft's world,
 *  and the scale that world is drawn at. */
export interface DraftFrame {
  map: PlaneMap | null;
  scale: { x: number; y: number };
}

export function draftFrame(deps: ActionDeps, plane: PenPlane | null): DraftFrame {
  const view = deps.view?.get();
  return { map: planeMapIn(view, plane), scale: view ? planeViewIn(view, plane).scale : { x: 1, y: 1 } };
}

/** A camera-world point in the draft's world. */
export function intoDraft(frame: DraftFrame, p: Point): Point {
  return frame.map ? toPlane(frame.map, p) : { x: p.x, y: p.y };
}

const planeSnaps = new WeakMap<SnapDep, WeakMap<object, WeakMap<PenPlane, SnapDep>>>();

/** `dep` with every session it begins run in `plane`'s world, the map read
 *  from `view` on every frame. The same object for the same three, so a
 *  trailing session that keys on its dep keeps running. */
export function snapInPlane(dep: SnapDep | undefined, view: { get(): View } | undefined, plane: PenPlane | null): SnapDep | undefined {
  if (!dep || !view || !plane) return dep;
  let byView = planeSnaps.get(dep);
  if (!byView) planeSnaps.set(dep, byView = new WeakMap());
  let byPlane = byView.get(view);
  if (!byPlane) byView.set(view, byPlane = new WeakMap());
  let out = byPlane.get(plane);
  if (!out) {
    out = { begin: (req: SnapBegin) => dep.begin({ ...req, plane: () => planeMapIn(view.get(), plane) }) };
    byPlane.set(plane, out);
  }
  return out;
}

/** No modifier held. */
export const NO_KEYS: ModifierState = { alt: false, ctrl: false, meta: false, shift: false };

/** Where an anchor lands, the open subpath end it landed on, if any, and
 *  whether it closes the subpath being drawn onto its first anchor. */
export interface PenPlacement {
  x: number;
  y: number;
  hit: PathAnchorHit | null;
  closes: boolean;
}

/** Where a press at the camera-world point `at` lands, in the draft's world
 *  (`frame`), for the press itself and for the close hint that predicts it: on
 *  the first anchor when the press is within `closePx` screen pixels of it and
 *  the subpath can close, else on an open subpath's end within `closePx`,
 *  which `hit` names, else wherever `snap` puts it, a draft-world point, or on
 *  the first anchor when that point is in its zone. */
export function placeAt(
  s: PenScratch,
  deps: ActionDeps,
  frame: DraftFrame,
  at: Point,
  closePx: number,
  snap: (p: Point) => Point,
): PenPlacement {
  const first = closableFirst(s);
  const closing = (p: Point): PenPlacement | null =>
    (first && withinCloseRadius(frame.scale, first.x, first.y, p.x, p.y, closePx) ? { x: first.x, y: first.y, hit: null, closes: true } : null);
  const pressed = intoDraft(frame, at);
  const closes = closing(pressed);
  if (closes) return closes;
  const hit = openEndNear(deps, at.x, at.y, closePx);
  if (hit) return { ...intoDraft(frame, hit), hit, closes: false };
  const p = snap(pressed);
  return closing(p) ?? { x: p.x, y: p.y, hit: null, closes: false };
}

/** The current subpath's first anchor when a press there would close it: it
 *  has three anchors or more, and its last is not at the very point of the
 *  first, where a close would only add a zero-length segment. */
function closableFirst(s: PenScratch): Point | null {
  const anchors = s.current?.anchors;
  if (!anchors || anchors.length < 3) return null;
  const first = anchors[0], last = anchors[anchors.length - 1];
  return first.x === last.x && first.y === last.y ? null : first;
}

/** Is a point within `px` screen pixels of `(ax, ay)`, in a world drawn at
 *  `scale`? Measured as a screen-space circle, so the zone stays round under
 *  non-uniform zoom. */
export function withinCloseRadius(scale: { x: number; y: number }, ax: number, ay: number, wx: number, wy: number, px: number): boolean {
  return withinPxRadius(ax - wx, ay - wy, px, scale);
}

/** The end anchor of an open subpath within `px` screen pixels of the
 *  camera-world point `(wx, wy)`, nearest first; null when there is none. Its
 *  `x` and `y` are in the camera's world. */
export function openEndNear(deps: ActionDeps, wx: number, wy: number, px: number): PathAnchorHit | null {
  return nearestPathAnchor(pathsNear(deps, wx, wy, px), { x: wx, y: wy }, px, viewScale(deps), (h) => h.end !== null);
}

function viewScale(deps: ActionDeps): { x: number; y: number } {
  return deps.view?.get().scale ?? { x: 1, y: 1 };
}

/** The map from the camera's world into the world node `id` is stored in, now. */
function penPathPlane(deps: ActionDeps, id: string): PlaneMap | null {
  return planeMapIn(deps.view?.get(), penPlaneOf(deps, layerOfNode(deps, id)));
}

/** `path`, of the world `from` maps the camera's into, in the world `to` does; null is the camera's own. */
export function mapPenPath(path: PolygonPath, from: PlaneMap | null, to: PlaneMap | null): PolygonPath {
  const map = planeToPlane(from, to);
  return map ? transformPath(path, planeMatrix(map), { autoOrigin: true }) as PolygonPath : path;
}

/** Existing editable paths, world coords, with ink within `px` screen
 *  pixels of `(wx, wy)` — front-to-back, as the area query returns them.
 *  Empty when the host publishes no `areaSelect` or `editAnchors` dep. */
function pathsNear(
  deps: ActionDeps,
  wx: number,
  wy: number,
  px: number,
): Array<{ id: string; path: PolygonPath }> {
  const area = deps.areaSelect;
  const edit = deps.editAnchors;
  if (!area || !edit) return [];
  const view = deps.view;
  // The area query requires overlap. Pad its edges so a touching candidate
  // reaches the exact screen-radius check in nearestPathAnchor.
  const e = pxExtent(px, viewScale(deps));
  e.x += Number.EPSILON * Math.max(1, Math.abs(wx), e.x);
  e.y += Number.EPSILON * Math.max(1, Math.abs(wy), e.y);
  const ids = area.hitTestArea({ x: wx - e.x, y: wy - e.y, width: 2 * e.x, height: 2 * e.y }, view);
  const out: Array<{ id: string; path: PolygonPath }> = [];
  for (const id of [...ids].reverse()) {
    const path = edit.getEditablePath(id) as PolygonPath | null;
    if (path?.kind === 'polygon') out.push({ id, path: mapPenPath(path, penPathPlane(deps, id), null) });
  }
  return out;
}

/** `path`, held in the plane `from`, in the plane `to`, through `deps`' camera now. */
export function carryPenPath(deps: ActionDeps, path: PolygonPath, from: PenPlane | null, to: PenPlane | null): PolygonPath {
  const view = deps.view?.get();
  return mapPenPath(path, planeMapIn(view, from), planeMapIn(view, to));
}

/** Hold the draft of `s` in the plane `to` from here on, every point of it
 *  carried there through `deps`' camera now. */
export function moveDraft(s: PenScratch, deps: ActionDeps, to: PenPlane | null): void {
  const view = deps.view?.get();
  const m = planeToPlane(planeMapIn(view, s.plane), planeMapIn(view, to));
  s.plane = to;
  if (!m) return;
  const pt = (p: Point): Point => toPlane(m, p);
  for (const sp of [...s.finishedSubpaths, ...(s.current ? [s.current] : [])]) {
    sp.anchors = sp.anchors.map((a) => ({
      ...a, ...pt(a),
      ...(a.inHandle ? { inHandle: pt(a.inHandle) } : {}),
      ...(a.outHandle ? { outHandle: pt(a.outHandle) } : {}),
    }));
  }
  if (s.cursor) s.cursor = pt(s.cursor);
}

/** Before a commit inserts the draft as a new node: hold it in the plane of
 *  the layer the `insert` dep puts it on now, where `InsertDep` takes its geometry. */
export function draftToInsertPlane(s: PenScratch, deps: ActionDeps): void {
  const layer = deps.insert?.layer?.();
  if (layer !== s.plane?.layer) moveDraft(s, deps, penPlaneOf(deps, layer));
}
