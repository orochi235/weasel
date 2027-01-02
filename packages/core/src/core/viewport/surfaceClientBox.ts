import { contentBoxOf, type LayoutBox, type ShownElement } from '@weasel-js/routing';
import type { CanvasSize } from './clampView';

/** The content box measured in the logical pixels of the frame it displays. */
export function surfaceClientBox(el: ShownElement, painted?: CanvasSize): LayoutBox {
  const box = contentBoxOf(el);
  if (!painted) return box;
  const sx = painted.width > 0 && box.width > 0 ? box.width / painted.width : 1;
  const sy = painted.height > 0 && box.height > 0 ? box.height / painted.height : 1;
  if (sx === 1 && sy === 1) return box;
  box.width = painted.width;
  box.height = painted.height;
  box.scale.x *= sx;
  box.scale.y *= sy;
  if (box.axes) {
    const [a, b, c, d] = box.axes;
    box.axes = [a * sx, b * sx, c * sy, d * sy];
  }
  return box;
}
