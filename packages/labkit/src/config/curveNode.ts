import type { PrefValueBase } from '@weasel-js/prefs';
import { BaseNode } from './baseNode';
import { checkedBounds, checkedStep } from './numberNode';

/** The leaf an `f.curve` resolves to. */
export interface PrefCurve extends PrefValueBase<'curve', number[]> {
  min?: number;
  max?: number;
  step?: number;
}

declare module '@weasel-js/prefs-kernel' {
  interface PrefHostKinds {
    curve: PrefCurve;
  }
}

/** A curve y = f(x) over x in [0, 1], built by `f.curve`, held flat as `[x0, y0, x1, y1, …]`. Its row draws a
 *  `CurveField` across the panel's width. */
export class CurveNode extends BaseNode<number[]> {
  readonly kind = 'curve';

  /** Bound the curve's y, `min` below `max`. Default 0 to 1. */
  range(min: number, max: number): this {
    const bounds = checkedBounds('range', min, max, 'curve');
    if (min === max)
      throw new Error(
        `labkit: f.curve().range() was given ${min} for both ends; a curve's y needs a span.`,
      );
    return this.ann(bounds);
  }

  /** The increment a point's y snaps to, finite and above 0. Default 0.01. */
  step(step: number): this {
    return this.ann({ step: checkedStep(step, 'curve') });
  }
}
