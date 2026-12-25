import { curve, type Ease, type LinearPoint } from '@msb235/blits';
import { createPart } from '@weasel-js/registry';

/** Every field an easing object can have, as untyped data may hold them. */
interface Shape {
  bezier?: Iterable<number>;
  steps?: number;
  jump?: unknown;
  linear?: Iterable<LinearPoint>;
}

const ownJump = (jump: unknown): string => (jump === 'start' || jump === 'both' || jump === 'none' ? jump : 'end');

/** The numbers an easing object is built from, read once, as {@link isEase} builds it: `curve` too keeps what it first
 *  built for one. */
const shapeKey = createPart((ease: object): string => {
  const { bezier, steps, jump, linear } = ease as Shape;
  if (bezier !== undefined) return `bezier ${[...bezier].slice(0, 4).join()}`;
  if (steps !== undefined) return `steps ${steps} ${ownJump(jump)}`;
  return `linear ${[...linear!].map((point) => (typeof point === 'number' ? point : [...point].join())).join(' ')}`;
});

/** Whether `value` is an easing that can be drawn, or none at all. Untyped data can hold one that is not, and building
 *  that throws. */
export function isEase(value: unknown): value is Ease | undefined {
  if (value === undefined) return true;
  if (typeof value !== 'string' && typeof value !== 'object') return false;
  try {
    curve(value as Ease);
    // Read now, or one changed in place before its first key would key as other than the curve kept for it.
    if (typeof value === 'object') shapeKey(value!);
    return true;
  } catch {
    return false;
  }
}

/** A string two easings share only if they ease alike: `''` for none, and for one that cannot be built. */
export function easeKey(ease: unknown): string {
  if (ease === undefined || !isEase(ease)) return '';
  return typeof ease === 'object' ? shapeKey(ease) : ease!;
}
