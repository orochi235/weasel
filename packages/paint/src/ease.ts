import { curve, type Ease, type LinearPoint } from '@msb235/blits';
import { createPart } from '@weasel-js/registry';

/** Every field an easing object can have, as untyped data may hold them. */
interface Shape {
  bezier?: Iterable<number>;
  steps?: number;
  jump?: unknown;
  linear?: Iterable<number | Iterable<number>>;
}

const JUMPS: readonly unknown[] = ['start', 'end', 'both', 'none'];

/** An easing object's own numbers in plain arrays, frozen, and a key two share only if they ease alike. */
interface Read {
  readonly plain: Ease;
  readonly key: string;
}

/** An easing is held to outputs this far past its two colors: any blend is clamped long before, and a far larger one
 *  overflows. */
const FARTHEST = 1e4;

const held = (v: unknown): unknown => (typeof v === 'number' && Number.isFinite(v) ? Math.min(FARTHEST, Math.max(-FARTHEST, v)) : v);

/** Reads each field once. Throws where the easing cannot be drawn. */
function readShape(ease: object): Read {
  const { bezier, steps, jump, linear } = ease as Shape;
  const plain: { -readonly [K in keyof Shape]: unknown } = {};
  if (bezier !== undefined) {
    const [x1, y1, x2, y2] = bezier;
    plain.bezier = Object.freeze([+x1!, held(y1), +x2!, held(y2)]);
  }
  if (steps !== undefined) plain.steps = steps;
  // `curve` draws a jump it does not know as `end`, and refuses any beside another form.
  if (jump !== undefined && (steps === undefined || JUMPS.includes(jump))) plain.jump = jump;
  if (linear !== undefined) {
    plain.linear = Object.freeze([...linear].map((point) => {
      if (typeof point === 'number') return held(point);
      const [output, ...inputs] = point;
      return Object.freeze([held(output), ...inputs]);
    }));
  }
  const built = Object.freeze(plain) as Ease;
  curve(built);
  plains.add(built as object);
  if (plain.bezier) return { plain: built, key: `bezier ${plain.bezier}` };
  if (steps !== undefined) return { plain: built, key: `steps ${steps} ${plain.jump ?? 'end'}` };
  return { plain: built, key: `linear ${(plain.linear as LinearPoint[]).join(' ')}` };
}

const shapeOf = createPart(readShape);

/** The easings {@link readShape} made, each its own plain form. */
const plains = new WeakSet<object>();

/**
 * `ease` as every reader of a ramp draws it: a name as it is, and an easing object as its own numbers in plain arrays,
 * so it can be written as JSON whatever typed array or `Set` untyped data holds them in. The outputs of a `bezier` or a
 * `linear` are held to ±10,000. An object is read once, and one changed in place later keeps the easing it had. `undefined` for none, and for one that cannot be drawn.
 */
export function plainEase(ease: unknown): Ease | undefined {
  try {
    if (typeof ease === 'object') return plains.has(ease!) ? ease as Ease : shapeOf(ease!).plain;
    if (typeof ease !== 'string') return undefined;
    curve(ease as Ease);
    return ease as Ease;
  } catch {
    return undefined;
  }
}

/** Whether `value` is an easing that can be drawn, or none at all. */
export function isEase(value: unknown): value is Ease | undefined {
  return value === undefined || plainEase(value) !== undefined;
}

/** A string two easings share only if they ease alike: `''` for none, and for one that cannot be drawn. */
export function easeKey(ease: unknown): string {
  const plain = plainEase(ease);
  return typeof plain === 'object' ? shapeOf(plain).key : plain ?? '';
}
