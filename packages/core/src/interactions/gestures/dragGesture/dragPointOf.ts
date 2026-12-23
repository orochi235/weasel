import { contentBoxOf, type ShownElement } from '@weasel-js/routing';
import type { View } from '@weasel-js/geom';
import { clientToWorld } from 'core/viewport/clientToWorld';
import type { DragGesturePoint } from './dragGesture';

const IDENTITY: View = { x: 0, y: 0, scale: { x: 1, y: 1 } };

/**
 * The {@link DragGesturePoint} a pointer event stands for, for feeding
 * `useDragGesture` from raw pointer handlers (`useDragRect` and
 * `useDragRadial` take `(worldX, worldY, modifiers)` instead). `element` is the surface the gesture is measured on. With no
 * `view`, world coordinates are the position inside the element's content box,
 * in CSS pixels. Null while a transform flattens the element: skip the event, or end the gesture without it.
 */
export function dragPointOf(
  event: { clientX: number; clientY: number },
  element: ShownElement,
  view: View = IDENTITY,
): DragGesturePoint | null {
  const world = clientToWorld(event.clientX, event.clientY, contentBoxOf(element), view);
  return world && { clientX: event.clientX, clientY: event.clientY, worldX: world[0], worldY: world[1] };
}
