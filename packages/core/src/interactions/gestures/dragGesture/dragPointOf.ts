import { contentBoxOf, type ShownElement } from '@weasel-js/routing';
import { viewScreenToWorld, type View } from '@weasel-js/geom';
import { elementMapOf, isElement } from '@weasel-js/gestures';
import { insetOf } from '@weasel-js/routing/internal';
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
  const { clientX, clientY } = event;
  const surface = element as ShownElement & Partial<EventTarget>;
  if (!isElement(surface as EventTarget)) {
    const world = clientToWorld(clientX, clientY, contentBoxOf(element), view);
    return world && { clientX, clientY, worldX: world[0], worldY: world[1] };
  }
  const map = elementMapOf(surface as Element);
  if (map === null) return null;
  const [a, b, c, d] = map.m;
  const dx = clientX - map.left;
  const dy = clientY - map.top;
  const det = a * d - b * c;
  const inset = insetOf(element);
  const world = viewScreenToWorld(view, {
    x: (d * dx - c * dy) / det - inset.left,
    y: (a * dy - b * dx) / det - inset.top,
  });
  return { clientX, clientY, worldX: world.x, worldY: world.y };
}
