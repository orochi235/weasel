/**
 * Other views outlined in a minimap, beside the main one its indicator shows: a split editor's second pane, a view
 * on another canvas. Each is a core view marker, so a drag on one moves that view.
 */
import {
  aimSpace2d, createViewMarkerLayer, grabViewMarker, type AimSource, type ViewMarkerGrab, type ViewMarkerHost,
  type ViewMarkerProps,
} from '@weasel-js/core';
import { viewToMat3, type DrawCommand } from '@weasel-js/renderer';
import { viewWorldToScreen, type View } from '@weasel-js/geom';

/** A view a minimap outlines: a view marker, drawn in the minimap. A press on it drags its view, and leaves the
 *  main one where it is. */
export type MinimapMarker = Omit<ViewMarkerProps, 'target'>;

/** A marker on a `<MinimapCanvas>`, which has no views of its own to name, so its source is an aim by value. */
export type DetachedMinimapMarker = Omit<MinimapMarker, 'source'> & { source: AimSource };

const NO_VIEWS: ViewMarkerHost = { aimOf: () => null, setAim: () => false, canSetAim: () => false };
/** A detached minimap's own frame: not `null`, which would read as a root view a source could name. */
const DETACHED = 'minimap';

const propsOf = (marker: DetachedMinimapMarker): ViewMarkerProps => ({ ...marker, target: DETACHED });

/** `markers` as commands for a surface that draws through `view`: each is laid out in screen pixels, so the group
 *  undoes the camera. A marker with no `style.stroke` is drawn in `color`. */
export function detachedMarkerCommands(
  markers: readonly DetachedMinimapMarker[], view: View, dims: { width: number; height: number; dpr: number },
  color: string,
): DrawCommand[] {
  if (markers.length === 0) return [];
  const data = { viewId: DETACHED, chromeColor: () => color };
  const children = markers.flatMap((m) => {
    const layer = createViewMarkerLayer(() => propsOf(m), NO_VIEWS);
    return layer.draw(data, view, dims);
  });
  const undo: View = {
    x: -view.x * view.scale.x, y: -view.y * view.scale.y, scale: { x: 1 / view.scale.x, y: 1 / view.scale.y },
  };
  return [{ kind: 'group', transform: viewToMat3(undo), children }];
}

/** Where each of `markers` is outlined in a minimap drawing through `view`, in its screen px, or `null` for one with
 *  no aim there: what its drawing depends on. */
export function detachedMarkerOutlines(
  markers: readonly DetachedMinimapMarker[], view: View, size: { width: number; height: number },
): readonly (readonly { x: number; y: number }[] | null)[] {
  const space = aimSpace2d(DETACHED, view, size);
  return markers.map((m) => m.source.aim()?.outlineIn(space) ?? null);
}

/** Whether two answers of {@link detachedMarkerOutlines} outline the same places. */
export function sameMarkerOutlines(
  a: readonly (readonly { x: number; y: number }[] | null)[], b: readonly (readonly { x: number; y: number }[] | null)[],
): boolean {
  return a.length === b.length && a.every((p, i) => {
    const q = b[i]!;
    if (p === null || q === null) return p === q;
    return p.length === q.length && p.every((pt, j) => pt.x === q[j]!.x && pt.y === q[j]!.y);
  });
}

/** The topmost of `markers` a press at world point `at` grabs, in a minimap drawing through `view`. `current` reads
 *  the markers the minimap holds now: the grab looks its marker up there by id on each move, and writes nothing once
 *  it is gone or no longer movable. */
export function detachedMarkerAt(
  markers: readonly DetachedMinimapMarker[], view: View, size: { width: number; height: number }, at: { x: number; y: number },
  current?: () => readonly DetachedMinimapMarker[],
): ViewMarkerGrab | null {
  const space = aimSpace2d(DETACHED, view, size);
  const px = viewWorldToScreen(view, at);
  for (let i = markers.length - 1; i >= 0; i--) {
    const { id } = markers[i]!;
    const live = current && ((): ViewMarkerProps | null => {
      const m = current().find((c) => c.id === id);
      return m ? propsOf(m) : null;
    });
    const grab = grabViewMarker(propsOf(markers[i]!), NO_VIEWS, space, px, live);
    if (grab) return grab;
  }
  return null;
}
