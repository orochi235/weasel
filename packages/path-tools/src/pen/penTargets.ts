/** What a pen press lands on: the first anchor's close zone, an open path's end, or a snapped point. */
import { planeMap, planeMatrix, planeToPlane, type ModifierState, type PlaneMap } from '@weasel-js/core';
import type { ActionDeps } from '@weasel-js/routing';
import { nearestPathAnchor, pxExtent, transformPath, withinPxRadius, type PathAnchorHit, type Point, type PolygonPath } from '@weasel-js/geom';
import type { PenScratch } from './usePenTool';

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

/** Where a press at `(x, y)` lands, for the press itself and for the close hint
 *  that predicts it: on the first anchor when the press is within `closePx`
 *  screen pixels of it and the subpath can close, else on an open subpath's end
 *  within `closePx`, which `hit` names, else wherever `snap` puts it, or on the
 *  first anchor when that point is in its zone. */
export function placeAt(
  s: PenScratch,
  deps: ActionDeps,
  x: number,
  y: number,
  closePx: number,
  snap: (p: Point) => Point,
): PenPlacement {
  const first = closableFirst(s);
  const closing = (p: Point): PenPlacement | null =>
    (first && withinCloseRadius(deps, first.x, first.y, p.x, p.y, closePx) ? { x: first.x, y: first.y, hit: null, closes: true } : null);
  const pressed = closing({ x, y });
  if (pressed) return pressed;
  const hit = openEndNear(deps, x, y, closePx);
  if (hit) return { x: hit.x, y: hit.y, hit, closes: false };
  const p = snap({ x, y });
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

/** Is a world point within `px` screen pixels of `(ax, ay)`? Measured as a
 *  screen-space circle, so the zone stays round under non-uniform zoom. */
export function withinCloseRadius(deps: ActionDeps, ax: number, ay: number, wx: number, wy: number, px: number): boolean {
  return withinPxRadius(ax - wx, ay - wy, px, viewScale(deps));
}

/** The end anchor of an open subpath within `px` screen pixels of `(wx, wy)`,
 *  nearest first; null when there is none. */
export function openEndNear(deps: ActionDeps, wx: number, wy: number, px: number): PathAnchorHit | null {
  return nearestPathAnchor(pathsNear(deps, wx, wy, px), { x: wx, y: wy }, px, viewScale(deps), (h) => h.end !== null);
}

export function viewScale(deps: ActionDeps): { x: number; y: number } {
  return deps.view?.get().scale ?? { x: 1, y: 1 };
}

/** The plane of an editable path in the view where the pen is drawing. */
export function penPathPlane(deps: ActionDeps, id: string): PlaneMap | null {
  const layer = deps.scene?.get(id as never)?.layer;
  const parallax = deps.scene?.layers?.find((candidate) => candidate.id === layer)?.parallax;
  return parallax && deps.view ? planeMap(deps.view.get(), parallax) : null;
}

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
