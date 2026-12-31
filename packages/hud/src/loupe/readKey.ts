import { type ViewAt } from '@weasel-js/core';
import { contentBoxOf } from '@weasel-js/routing';
import type { LoupeModel } from '@weasel-js/loupe';
import type { Rect, View } from '@weasel-js/geom';

/** The cameras a frame was drawn through: the canvas's, and the view under the lens's aim, where the host can say. */
export interface DrawnThrough {
  outer: View;
  under: ViewAt | null;
}

/** What a lens's reads of its canvas depend on. */
export interface LensReadInputs {
  canvas: HTMLCanvasElement;
  /** The rect of the canvas the lens reads from; undefined for all of it. */
  region: Rect | undefined;
  /** The lens's interior. */
  lens: Rect;
  model: Pick<LoupeModel, 'mode' | 'aim' | 'factor'>;
  /** Whether the lens stands over its own aim. */
  covered: boolean;
  drawn: DrawnThrough;
  /** The version of what the canvas paints, where the lens is given one. */
  version: number | undefined;
}

const viewParts = (v: View): number[] => [v.x, v.y, v.scale.x, v.scale.y];
const rectParts = (r: Rect): number[] => [r.x, r.y, r.width, r.height];

/**
 * Everything the picture and the color a lens reads depend on, as one string: two landed frames with the same key
 * read the same. A lens redrawing itself must move nothing in it, or a settled read would ask for another.
 */
export function lensReadKey({ canvas, region, lens, model, covered, drawn, version }: LensReadInputs): string {
  const { mode, aim, factor } = model;
  const css = contentBoxOf(canvas);
  const { outer, under } = drawn;
  return [
    mode, aim.x, aim.y, factor, covered, lens.width, lens.height,
    ...(region ? rectParts(region) : ['whole']),
    canvas.width, canvas.height, css.width, css.height, version,
    ...viewParts(outer), ...(under ? [under.id, ...viewParts(under.view), ...rectParts(under.rect)] : []),
  ].join();
}
