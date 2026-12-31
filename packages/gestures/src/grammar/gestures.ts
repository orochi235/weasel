/**
 * Declarative gesture taxonomy. Single source of truth for:
 *   - which gestures hit-test (have a `.target` slot in the route string)
 *   - which gestures carry an argument and what values are legal
 *   - the default arg value (used when none is specified in a route)
 *
 * Reflection, matcher, and inspector UI all read this table. Adding a new
 * gesture name in one place updates every consumer.
 */

export type GestureName =
  | 'click'
  | 'pointerDown'
  | 'hover'
  | 'doubleClick'
  | 'drag'
  | 'wheel'
  | 'pinch'
  | 'keyDown'
  | 'keyUp'
  | 'keyHeld'
  | 'contextMenu'
  | 'longPress'
  | 'multiTouch'
  | 'multiTouchTap'
  | 'drop'
  | 'carry'
  | 'paste';

/**
 * Gesture kinds an affordance claim can bar, in the spec vocabulary bindings
 * are written in. `'pointer'` is one token because `pointerDown` / `click` /
 * `drag` are a single press protocol: a press and the drag it opens arrive as
 * the same `kind: 'pointerdown'`, told apart only by `stage`.
 */
export type ClaimableGesture =
  | 'pointer'
  | 'doubleClick'
  | 'contextMenu'
  | 'longPress'
  | 'wheel'
  | 'pinch';

/** Declares the argument a gesture carries: what it is called, which values
 *  are legal, and what an omitted arg slot means. */
export interface GestureArgSpec {
  /** Display name for the arg in inspector chips (`direction`, `key`, `fingers`). */
  name: string;
  /** Acceptable values: a list, `'free'` for any string (e.g. key names), or `'count'` for a whole number of 2 or more
   *  written in canonical decimal (`2`, `11`; no sign, leading zero, or fraction), as a finger count is. The `'*'`
   *  wildcard is accepted whatever this says. */
  values: readonly string[] | 'free' | 'count';
  /** Value an omitted arg slot takes. Must be one `values` accepts. Omit it to make an omitted slot mean the `'*'`
   *  wildcard — match every value. */
  default?: string;
}

/** What the grammar knows about one gesture — the form of input itself, not
 *  any action bound to it. */
export interface GestureDescriptor {
  name: GestureName;
  /** Does the route's `.target` slot apply? Targetless gestures (the key
   *  gestures, `multiTouch`, `multiTouchTap`, `drop` and `paste`) elide it entirely in the route grammar. */
  hasTarget: boolean;
  /** Optional argument spec. Encoded as `gesture(value)` in the route string. */
  arg?: GestureArgSpec;
}


/** The gesture taxonomy: one descriptor per gesture the grammar recognizes.
 *  Adding a gesture here is what makes it parseable, matchable and
 *  inspectable. */
export const GESTURE_DESCRIPTORS: readonly GestureDescriptor[] = [
  { name: 'click',         hasTarget: true  },
  { name: 'pointerDown',   hasTarget: true  },
  { name: 'hover',         hasTarget: true,  arg: { name: 'motion',    values: ['move', 'leave'], default: 'move' } },
  { name: 'doubleClick',   hasTarget: true  },
  { name: 'drag',          hasTarget: true,  arg: { name: 'button',    values: ['primary', 'middle', 'secondary', '*'], default: 'primary' } },
  { name: 'wheel',         hasTarget: true,  arg: { name: 'direction', values: ['up', 'down', '*'], default: '*' } },
  { name: 'pinch',         hasTarget: true,  arg: { name: 'direction', values: ['in', 'out', '*'], default: '*' } },
  { name: 'keyDown',       hasTarget: false, arg: { name: 'key',       values: 'free' } },
  { name: 'keyUp',         hasTarget: false, arg: { name: 'key',       values: 'free' } },
  { name: 'keyHeld',       hasTarget: false, arg: { name: 'key',       values: 'free' } },
  { name: 'contextMenu',   hasTarget: true  },
  { name: 'longPress',     hasTarget: true  },
  { name: 'multiTouch',    hasTarget: false, arg: { name: 'fingers',   values: 'count' } },
  { name: 'multiTouchTap', hasTarget: false, arg: { name: 'fingers',   values: 'count' } },
  // The arg is the MIME-glob filter. No default: a spec with no `types`
  // matches any payload, which is what an omitted arg slot means for a
  // `'free'` arg.
  { name: 'drop',          hasTarget: false, arg: { name: 'types',     values: 'free' } },
  { name: 'carry',         hasTarget: true,  arg: { name: 'types',     values: 'free' } },
  { name: 'paste',         hasTarget: false, arg: { name: 'types',     values: 'free' } },
];

const BY_NAME = new Map<string, GestureDescriptor>(
  GESTURE_DESCRIPTORS.map((d) => [d.name, d]),
);

/** Look up a gesture's descriptor. Throws on an unknown name — callers
 *  holding an unvalidated string should gate on `isKnownGestureName` first. */
export function getGestureDescriptor(name: GestureName): GestureDescriptor {
  const d = BY_NAME.get(name);
  if (!d) throw new Error(`unknown gesture: ${name}`);
  return d;
}

/** Whether `value` is one `arg` accepts in a route's arg slot, the `'*'` wildcard aside. */
export function acceptsArgValue(arg: GestureArgSpec, value: string): boolean {
  if (arg.values === 'free') return true;
  if (arg.values === 'count') return /^[1-9]\d*$/.test(value) && value !== '1';
  return arg.values.includes(value);
}

/** What a gesture's arg accepts, as an error or a chip writes it: `up|down|*`, `any string`, `a count of 2 or more`. */
export function argValuesText(arg: GestureArgSpec): string {
  if (arg.values === 'free') return 'any string';
  if (arg.values === 'count') return 'a count of 2 or more';
  return arg.values.join('|');
}

/** Whether a gesture's arg is a key route: `keyDown`, `keyUp`, or `keyHeld`. */
export function isKeyGesture(name: GestureName): boolean {
  return name === 'keyDown' || name === 'keyUp' || name === 'keyHeld';
}

/** Whether a gesture's arg is a `|`-separated MIME list: `drop`, `carry`, or `paste`. */
export function isMimeGesture(name: GestureName): boolean {
  return name === 'drop' || name === 'carry' || name === 'paste';
}

/** Whether a string names a gesture the grammar recognizes. */
export function isKnownGestureName(name: string): name is GestureName {
  return BY_NAME.has(name);
}
