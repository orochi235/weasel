import { viewScreenToWorld, type View } from '@weasel-js/geom';
import { clientToCanvasRect } from '@weasel-js/routing';

/**
 * Map a browser client coord pair to world coords.
 *
 * @param clientX  - `event.clientX`
 * @param clientY  - `event.clientY`
 * @param origin   - client-space origin of the surface `view` is a camera on.
 *   For a whole canvas that is `contentBoxOf(canvas)`, whose `scale` is what an
 *   ancestor transform shows it at. For a viewport node at `rect` in canvas
 *   pixels, it is that `box` with the offset scaled before it is added:
 *   `{ left: box.left + rect.x * box.scale.x, top: box.top + rect.y * box.scale.y, scale: box.scale }`.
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
