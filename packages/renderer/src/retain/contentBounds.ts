import type { GlMat3, Rect } from '@weasel-js/geom';
import type { DrawCommand } from '../DrawCommand';
import { CULL_SLACK_PX } from '../cullDrawCommands';
import { clipped, listBox, pathBox, type ProgramLookup, type ScreenBox } from '../paintedBounds';
import type { RetainedClip } from './retainedKey';
import { scaleXOf, scaleYOf, type DeviceScale } from '../deviceScale';

/** A box of device pixels by its edges, from the drawing buffer's top left.
 *  An edge is infinite where nothing bounds the content that way. */
export interface DeviceBox {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/**
 * The device pixels a retained group's `children` can paint, drawn under
 * `transform` inside `clips`, in a buffer that is `scale` device pixels to
 * the CSS pixel along each axis: snapped out to whole pixels, and unbounded where nothing
 * bounds them. A group with `effects` is grown by how far they reach
 * (`effectsReach`), and text by its layout and the ink margins `textBox`
 * allows it. A custom shader, and effects that do not say how far they reach,
 * are bounded only by the clips around them.
 */
export function contentBox(
  children: readonly DrawCommand[], transform: GlMat3, clips: readonly RetainedClip[], scale: DeviceScale, lookup?: ProgramLookup,
): DeviceBox {
  let box = listBox(children, transform, scale, lookup);
  for (const clip of clips) box = clipped(box, pathBox(clip.path, undefined, clip.transform));
  return snapOut(box, scale);
}

/** `box`, in units `scale` maps to whole ones, snapped out to those with `slack` units of its own around it. */
function snapOut(box: ScreenBox, scale: DeviceScale, slack = CULL_SLACK_PX): DeviceBox {
  const sx = scaleXOf(scale), sy = scaleYOf(scale);
  const x0 = Math.floor((box.minX - slack) * sx);
  const y0 = Math.floor((box.minY - slack) * sy);
  const x1 = Math.ceil((box.maxX + slack) * sx);
  const y1 = Math.ceil((box.maxY + slack) * sy);
  if ([x0, y0, x1, y1].some(Number.isNaN)) return { x0: -Infinity, y0: -Infinity, x1: Infinity, y1: Infinity };
  return { x0, y0, x1, y1 };
}

/** The part of `box` inside `window`; empty, at the origin, where they do
 *  not meet. */
export function boxWithin(box: DeviceBox, window: Rect): Rect {
  const x0 = Math.max(window.x, box.x0);
  const y0 = Math.max(window.y, box.y0);
  const x1 = Math.min(window.x + window.width, box.x1);
  const y1 = Math.min(window.y + window.height, box.y1);
  if (x1 <= x0 || y1 <= y0) return { x: 0, y: 0, width: 0, height: 0 };
  return { x: x0, y: y0, width: x1 - x0, height: y1 - y0 };
}

/** Whether a surface drawn with `reach`, moved `dx, dy` device pixels, holds
 *  every pixel its group paints on a `width × height` buffer. */
export function covers(reach: { box: DeviceBox; window: Rect }, dx: number, dy: number, width: number, height: number): boolean {
  const needed = boxWithin(reach.box, { x: -dx, y: -dy, width, height });
  if (needed.width === 0 || needed.height === 0) return true;
  const w = reach.window;
  return needed.x >= w.x && needed.y >= w.y
    && needed.x + needed.width <= w.x + w.width && needed.y + needed.height <= w.y + w.height;
}

/** `rect` cut into tiles at most `side` on a side, row by row from its top
 *  left; the last in each row and column takes what is left. */
export function tilesOf(rect: Rect, side: number): Rect[] {
  const out: Rect[] = [];
  for (let y = 0; y < rect.height; y += side) {
    for (let x = 0; x < rect.width; x += side) {
      out.push({
        x: rect.x + x, y: rect.y + y,
        width: Math.min(side, rect.width - x), height: Math.min(side, rect.height - y),
      });
    }
  }
  return out;
}

/**
 * {@link contentBox} within a buffer `width × height` device pixels: what a
 * retained surface for `children` covers. Empty where nothing lands inside it.
 */
export function contentBounds(
  children: readonly DrawCommand[], transform: GlMat3, clips: readonly RetainedClip[],
  scale: DeviceScale, width: number, height: number,
): Rect {
  return boxWithin(contentBox(children, transform, clips, scale), { x: 0, y: 0, width, height });
}

/**
 * The rect `commands` can paint under `transform`, in whole units of the space
 * `transform` maps into, within a `width × height` page from that space's
 * origin; zero-sized where nothing lands on it. `scale` is the device pixels
 * per unit they will be drawn at, which is what an effect's reach and the
 * cull slack are measured in.
 */
export function commandsBounds(
  commands: readonly DrawCommand[], transform: GlMat3, page: { width: number; height: number }, scale = 1,
): Rect {
  return boxWithin(snapOut(listBox(commands, transform, scale), 1, CULL_SLACK_PX / scale), { x: 0, y: 0, width: page.width, height: page.height });
}
