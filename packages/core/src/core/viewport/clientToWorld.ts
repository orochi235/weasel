import { viewScreenToWorld, type View } from '@weasel-js/geom';
import { clientToCanvasRect } from '@weasel-js/routing';

/**
 * Map a browser client coord pair to world coords.
 *
 * @param clientX  - `event.clientX`
 * @param clientY  - `event.clientY`
 * @param origin   - client-space origin of the surface `view` is a camera on.
 *   For a whole canvas that is its bounding rect. For a viewport node it is
 *   the canvas rect offset by the viewport's own rect, so the same call maps
 *   into that viewport's inner world. Give it a `scale` — `contentBoxOf(canvas)`
 *   carries one — and a surface an ancestor transform shows larger or smaller
 *   than its CSS size maps right too.
 * @param view     - current viewport transform
 * @returns the world point, or null while a transform flattens the surface, as `clientToCanvas` answers.
 */
export function clientToWorld(
  clientX: number,
  clientY: number,
  origin: { left: number; top: number; scale?: { x: number; y: number } },
  view: View,
): [number, number] | null {
  const at = clientToCanvasRect(origin, clientX, clientY);
  if (!at) return null;
  const world = viewScreenToWorld(view, { x: at[0], y: at[1] });
  return [world.x, world.y];
}
