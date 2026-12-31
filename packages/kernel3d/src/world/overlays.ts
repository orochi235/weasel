/**
 * What a host paints for a gesture that proposes chrome rather than a pose.
 *
 * A marquee sweep and a box-drag both publish an `OngoingOverlay`.
 * `resolveOverlays` hands back world geometry with no renderer in it, so the
 * same call `<SceneCanvas>` makes serves a consumer-owned 3D renderer.
 *
 * A 3D host's `clientToWorld` is identity, so an overlay's world bounds are the
 * client rect the deps already work in, and the pane origin comes off exactly
 * once. Only the rectangular variants resolve here: a lasso, a pencil, and a run
 * of points are paths, and a path is geometry this cannot flatten to a box.
 */

import { resolveOverlays } from '@weasel-js/core/engine';
import { overlaysOf, type OngoingHandle } from '@weasel-js/routing';
import { boundsOfCoords, transformCoords, type Affine, type Rect } from '@weasel-js/geom';
import type { ChromeBox } from '../projection/screen';

/** Gesture chrome, in CSS pixels relative to the pane's top-left. An insert's box is followed by one for each copy it
 *  will also be drawn as; a turned copy's is the upright box around it. */
export function collectOverlayBoxes(
  handles: Iterable<OngoingHandle>,
  origin: { x: number; y: number },
): ChromeBox[] {
  const overlays = [];
  for (const handle of handles) overlays.push(...overlaysOf(handle));

  const boxes: ChromeBox[] = [];
  for (const resolved of resolveOverlays(overlays)) {
    const boxed = resolved.kind === 'marquee'
      || (resolved.kind === 'insertPreview' && resolved.geometry.kind !== 'pencil');
    if (!boxed) continue;
    const copies = resolved.kind === 'insertPreview' ? resolved.copies ?? [] : [];
    for (const { x, y, width, height } of [resolved.bounds, ...copies.flatMap((m) => boundsUnder(m, resolved.bounds) ?? [])]) {
      boxes.push({ x: x - origin.x, y: y - origin.y, width, height, tint: 'gesture' });
    }
  }
  return boxes;
}

/** The upright box around `rect` under `m`, or null where that is nowhere. */
function boundsUnder(m: Affine, { x, y, width, height }: Rect): Rect | null {
  const box = boundsOfCoords(transformCoords(m, [x, y, x + width, y, x + width, y + height, x, y + height]));
  return box && { x: box[0], y: box[1], width: box[2] - box[0], height: box[3] - box[1] };
}
