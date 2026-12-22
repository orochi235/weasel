/**
 * Other views outlined in a minimap, beside the main one its indicator shows: a split editor's second pane, a view
 * on another canvas. Each is a core view marker, so a drag on one moves that view.
 */
import {
  aimSpace2d, createViewMarkerLayer, grabViewMarker, viewToMat3, viewWorldToScreen,
  type AimSource, type DrawCommand, type ViewMarkerGrab, type ViewMarkerHost, type ViewMarkerProps, type View,
} from '@weasel-js/core';

/** A view a minimap outlines: a view marker, drawn in the minimap. A press on it drags its view, and leaves the
 *  main one where it is. */
export type MinimapMarker = Omit<ViewMarkerProps, 'target'>;

/** A marker on a `<MinimapCanvas>`, which has no views of its own to name, so its source is an aim by value. */
export type DetachedMinimapMarker = Omit<MinimapMarker, 'source'> & { source: AimSource };

const NO_VIEWS: ViewMarkerHost = { aimOf: () => null, setAim: () => false };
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

/** The topmost of `markers` a press at world point `at` grabs, in a minimap drawing through `view`. */
export function detachedMarkerAt(
  markers: readonly DetachedMinimapMarker[], view: View, size: { width: number; height: number }, at: { x: number; y: number },
): ViewMarkerGrab | null {
  const space = aimSpace2d(DETACHED, view, size);
  const px = viewWorldToScreen(view, at);
  for (let i = markers.length - 1; i >= 0; i--) {
    const grab = grabViewMarker(propsOf(markers[i]!), NO_VIEWS, space, px);
    if (grab) return grab;
  }
  return null;
}
