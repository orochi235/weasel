/**
 * Synthesize an `InputEvent` from {@link ResolutionView}'s pickers.
 *
 *  - A body target (`empty` / `selected-body` / `unselected-body`) sets
 *    `bodyTarget` and leaves `affordance` undefined, so predicates evaluate
 *    truthfully against it.
 *  - An `affordance:<kind>` target synthesizes a minimal `{ kind }`
 *    `AffordanceHit`. A predicate reading `payload`, `targetIds`, or `anchor`
 *    cannot be satisfied this way — which is why the view badges
 *    predicate-target rows rather than claiming certainty.
 *
 * Event shapes:
 *
 *  - There is no `kind: 'drag'` `InputEvent` arm. A `drag` `GestureSpec`
 *    matches a `pointerdown` event whose `stage` is NOT `'press'`.
 *  - A `pointerDown` spec matches the OTHER dispatch of the same physical
 *    press: `kind: 'pointerdown'` with `stage: 'press'`.
 *  - A `keyHeld` spec matches only the `phase: 'down'` event.
 *  - Every targeted spec runs its `kindOf` predicate against `event.affordance`.
 */
import { buildRouteRegistry } from '@weasel-js/core/routing';
import {
  eventKeyName,
  foldKey,
  keyRouteName,
  keysTypedBy,
  parseTargetSpec,
  type InputEvent,
  type BodyTarget,
  type EventModifiers,
  type GestureSpec,
  type PointerButton,
  type TargetSpec,
} from '@weasel-js/gestures';

/** A gesture kind the picker offers: every kind a `GestureSpec` can name. */
export type ResolutionGesture = GestureSpec['kind'];

/** Whether each gesture's event carries a target for the matcher to read. Keyed by every spec kind, so a new kind is
 *  a compile error here until the picker knows it. */
const CARRIES_TARGET: Readonly<Record<ResolutionGesture, boolean>> = {
  click: true,
  doubleClick: true,
  pointerDown: true,
  drag: true,
  longPress: true,
  contextMenu: true,
  hover: true,
  wheel: true,
  pinch: true,
  carry: true,
  key: false,
  keyHeld: false,
  multiTouch: false,
  multiTouchTap: false,
  drop: false,
  paste: false,
};

/** Gesture kinds the picker offers, in its order. */
export const RESOLUTION_GESTURES = Object.keys(CARRIES_TARGET) as readonly ResolutionGesture[];

/** Does an event of this gesture carry a target, so the target picker applies to it? */
export function gestureCarriesTarget(gesture: ResolutionGesture): boolean {
  return CARRIES_TARGET[gesture];
}

export const RESOLUTION_BODY_TARGETS = ['empty', 'selected-body', 'unselected-body'] as const;
export type ResolutionBodyTarget = (typeof RESOLUTION_BODY_TARGETS)[number];

/** `affordance:` prefix marks a chrome target in the picker's flat list. */
export const AFFORDANCE_PREFIX = 'affordance:';

/** `kind:` prefix marks a node-kind target in the picker's flat list. */
export const KIND_PREFIX = 'kind:';

/** Wheel directions the picker offers: a real wheel event always moves one way. */
export const RESOLUTION_WHEEL_DIRECTIONS = ['up', 'down'] as const;
/** A wheel direction the picker can synthesize. */
export type ResolutionWheelDirection = (typeof RESOLUTION_WHEEL_DIRECTIONS)[number];

/** Pinch directions the picker offers: a real pinch always scales one way. */
export const RESOLUTION_PINCH_DIRECTIONS = ['in', 'out'] as const;
/** A pinch direction the picker can synthesize. */
export type ResolutionPinchDirection = (typeof RESOLUTION_PINCH_DIRECTIONS)[number];

/** Hover motions the picker offers. */
export const RESOLUTION_HOVER_MOTIONS = ['move', 'leave'] as const;
/** A hover motion the picker can synthesize: a move over a target, or leaving it. */
export type ResolutionHoverMotion = (typeof RESOLUTION_HOVER_MOTIONS)[number];

/** Buttons the picker offers for a press. */
export const RESOLUTION_BUTTONS = ['primary', 'middle', 'secondary'] as const satisfies readonly PointerButton[];

/** The type a drop, paste or carry offers when no binding names one. */
const PLAIN_TYPE = 'text/plain';

/** The modifiers held for a synthesized input, each absent when not held. */
export interface ResolutionMods {
  shift?: boolean;
  alt?: boolean;
  meta?: boolean;
  ctrl?: boolean;
}

/** The input {@link ResolutionView} resolves, one field per thing a matcher reads. Fields a gesture does not read
 *  are ignored for it. */
export interface ResolutionInput {
  gesture: ResolutionGesture;
  /** A body target, `kind:<k>[:selected]` for a node, or `affordance:<kind>` for chrome. */
  target: string;
  mods: ResolutionMods;
  /** For `key` and `keyHeld` gestures: the `KeyboardEvent.key` pressed. */
  key?: string;
  /** For `key` and `keyHeld` gestures: the `KeyboardEvent.code` of the physical key pressed, if one is picked. */
  code?: string;
  /** For `wheel` gestures; absent is `'down'`. */
  direction?: ResolutionWheelDirection;
  /** For `pinch` gestures; absent is `'out'`. */
  pinch?: ResolutionPinchDirection;
  /** For `hover` gestures; absent is `'move'`. A `leave` comes off the picked target. */
  motion?: ResolutionHoverMotion;
  /** For `hover` gestures: whether a button is held as the pointer moves. */
  held?: boolean;
  /** For `multiTouch` and `multiTouchTap` gestures; absent is 2. */
  fingers?: number;
  /** For `drop`, `paste` and `carry` gestures: the MIME or carry type offered; absent is `text/plain`. */
  type?: string;
  /** For `drag` gestures; absent is `'primary'`. Ignored otherwise: a `pointerDown` binding matches only the eager
   *  dispatch of a press, which only a primary press makes, so its input is always primary. */
  button?: PointerButton;
}

/** Resolve the picker's flat `target` string into either a synthesized
 *  `{ kind }` hit (chrome) or a body classification, never both. */
function resolveTarget(
  target: string,
): { affordance?: { kind: string }; bodyTarget?: BodyTarget; bodyKind?: string } {
  // Parsed as the matcher parses it, so the two read every target form alike.
  const parsed = parseTargetSpec(target as TargetSpec);
  switch (parsed?.form) {
    case 'affordance':
      return { affordance: { kind: parsed.kind } };
    case 'kind':
      // Without `:selected` the pick is selection-agnostic, and 'unselected-body'
      // is the reading that keeps a `kind:<k>:selected` binding from matching it.
      return { bodyTarget: parsed.requireSelected ? 'selected-body' : 'unselected-body', bodyKind: parsed.kind };
    default:
      // Caller is expected to have picked this from RESOLUTION_BODY_TARGETS.
      return { bodyTarget: target as BodyTarget };
  }
}

function modifiers(mods: ResolutionMods): EventModifiers {
  return {
    altKey: !!mods.alt,
    ctrlKey: !!mods.ctrl,
    metaKey: !!mods.meta,
    shiftKey: !!mods.shift,
  };
}

export function synthesizeInput(input: ResolutionInput): InputEvent {
  const mods = modifiers(input.mods);
  const at = { x: 0, y: 0, clientX: 0, clientY: 0 };
  const type = input.type ?? PLAIN_TYPE;
  const fingers = input.fingers ?? 2;

  const code = input.code !== undefined ? { code: input.code } : {};

  switch (input.gesture) {
    case 'key':
      return { kind: 'key', ...mods, key: input.key ?? '', ...code };

    case 'keyHeld':
      return { kind: 'keyHeld', ...mods, key: input.key ?? '', ...code, phase: 'down' };

    case 'wheel':
      // `up` is a negative deltaY, as the matcher reads it.
      return { kind: 'wheel', ...mods, deltaX: 0, deltaY: input.direction === 'up' ? -1 : 1, clientX: 0, clientY: 0, ...resolveTarget(input.target) };

    case 'pinch':
      return { kind: 'pinch', ...mods, scale: input.pinch === 'in' ? 0.5 : 2, rotation: 0, clientX: 0, clientY: 0, ...resolveTarget(input.target) };

    case 'click':
      return { kind: 'click', ...mods, ...resolveTarget(input.target) };

    case 'doubleClick':
      return { kind: 'doubleclick', ...mods, ...resolveTarget(input.target) };

    case 'contextMenu':
      return { kind: 'contextmenu', ...mods, ...resolveTarget(input.target) };

    case 'longPress':
      return { kind: 'longpress', ...mods, ...resolveTarget(input.target) };

    case 'drag': {
      // A `drag` spec matches the pointerdown dispatch with `stage` unset.
      const button = input.button !== undefined && input.button !== 'primary' ? { pointerButton: input.button } : {};
      return { kind: 'pointerdown', ...mods, ...button, ...resolveTarget(input.target) };
    }

    case 'pointerDown':
      // The eager, `stage: 'press'` dispatch of the same physical press, which
      // only a primary press makes.
      return { kind: 'pointerdown', ...mods, stage: 'press', ...resolveTarget(input.target) };

    case 'hover': {
      const held = input.held === true ? { held: true } : {};
      // A leave is the pointer coming off the picked target onto nothing.
      if (input.motion === 'leave') return { kind: 'hover', ...mods, ...at, ...held, off: true, from: resolveTarget(input.target) };
      return { kind: 'hover', ...mods, ...at, ...held, ...resolveTarget(input.target) };
    }

    case 'multiTouch':
      return { kind: 'multitouch', ...mods, fingers };

    case 'multiTouchTap':
      return { kind: 'multitouchtap', ...mods, fingers };

    case 'drop':
      return { kind: 'drop', ...mods, items: [{ pending: 'string', mime: type }] };

    case 'paste':
      return { kind: 'paste', ...mods, items: [{ kind: 'string', mime: type, text: '' }] };

    case 'carry':
      // `enter` is the stage both a targeted and an untargeted carry binding take.
      return { kind: 'carry', ...mods, ...at, stage: 'enter', type, value: undefined, ...resolveTarget(input.target) };
  }
}

/** Is this spec's target a `{ kindOf }` predicate rather than a named class?
 *  Drives the `?` badge. */
export function isPredicateTarget(spec: unknown): boolean {
  const t = (spec as { target?: unknown } | null | undefined)?.target;
  return typeof t === 'object' && t !== null && 'kindOf' in t;
}

/** One physical press the key picker offers: the `KeyboardEvent.key` it reports, and its `code` when the option is a
 *  physical key a binding names. `value` identifies the option in the picker. */
export interface KeyOption {
  value: string;
  label: string;
  key: string;
  code?: string;
}

/** The presses the key picker offers for a `gesture` (`key` or `keyHeld`) among `specs`: each key a binding names as
 *  the key a press reports (`Space` is `' '`), once by lower case since the matcher folds case, and each `code` a
 *  binding names, sending a key that physical key types in the picked Shift state. Keys first, each list sorted. */
export function keyOptionsOf(specs: Iterable<GestureSpec>, gesture: 'key' | 'keyHeld' = 'key', shift = false): KeyOption[] {
  const keys = new Map<string, KeyOption>();
  const codes = new Map<string, KeyOption>();
  for (const spec of specs) {
    if (spec.kind !== gesture) continue;
    for (const k of [spec.key].flat()) {
      const key = eventKeyName(k);
      const folded = foldKey(key);
      if (!keys.has(folded)) keys.set(folded, { value: `key:${key}`, label: keyRouteName(key), key });
    }
    for (const c of spec.code === undefined ? [] : [spec.code].flat()) {
      if (codes.has(c)) continue;
      const typed = keysTypedBy(c);
      const key = (typed.find((t) => t.shift === undefined || t.shift === shift) ?? typed[0])?.key ?? '';
      codes.set(c, { value: `code:${c}`, label: c, key, code: c });
    }
  }
  const byLabel = (a: KeyOption, b: KeyOption): number => (a.label < b.label ? -1 : a.label > b.label ? 1 : 0);
  return [...[...keys.values()].sort(byLabel), ...[...codes.values()].sort(byLabel)];
}

/** Every finger count a `gesture` spec among `specs` names, ascending; `[2]` when none does. */
export function fingerCountsOf(specs: Iterable<GestureSpec>, gesture: 'multiTouch' | 'multiTouchTap'): number[] {
  const counts = new Set<number>();
  for (const spec of specs) if (spec.kind === gesture) counts.add(spec.fingers);
  return counts.size === 0 ? [2] : [...counts].sort((a, b) => a - b);
}

/** Every MIME or carry type a `gesture` spec among `specs` names, sorted; `text/plain` when none does. */
export function ingestTypesOf(specs: Iterable<GestureSpec>, gesture: 'drop' | 'paste' | 'carry'): string[] {
  const types = new Set<string>();
  for (const spec of specs) if (spec.kind === gesture) for (const t of spec.types ?? []) types.add(t);
  return types.size === 0 ? [PLAIN_TYPE] : [...types].sort();
}

/** The targets the target picker offers: the body targets, then each chrome kind a binding among `contributions` names,
 *  then each node kind one names, in either form, both selected and not, since `kind:<k>` and `selected-body` both
 *  reach a selected node of that kind. Both kind lists are empty for a set that describes its targets with predicates
 *  only; a chrome kind can still be typed ({@link typedTarget}). */
export function targetOptionsFor(contributions: Parameters<typeof buildRouteRegistry>[0]): { value: string; label: string }[] {
  const affordances = new Set<string>();
  const nodes = new Set<string>();
  for (const entry of buildRouteRegistry(contributions)) {
    const parsed = entry.target === undefined ? null : parseTargetSpec(entry.target as TargetSpec);
    if (parsed?.form === 'affordance') affordances.add(parsed.kind);
    else if (parsed?.form === 'kind') nodes.add(parsed.kind);
  }
  return [
    ...RESOLUTION_BODY_TARGETS.map((t) => ({ value: t, label: t })),
    ...[...affordances].sort().map((k) => chromeOption(`${AFFORDANCE_PREFIX}${k}`)),
    ...[...nodes].sort().flatMap((k) => [
      { value: `${KIND_PREFIX}${k}`, label: `node: ${k}, unselected` },
      { value: `${KIND_PREFIX}${k}:selected`, label: `node: ${k}, selected` },
    ]),
  ];
}

/** The picker's option for a chrome target. */
export function chromeOption(target: string): { value: string; label: string } {
  return { value: target, label: `chrome: ${target.slice(AFFORDANCE_PREFIX.length)}` };
}

/** The target text typed into the target picker names: an option by its label or value, else a chrome kind, since a
 *  `kindOf` predicate's kinds cannot be read from it. Undefined for blank text. */
export function typedTarget(text: string, options: readonly { value: string; label: string }[]): string | undefined {
  const t = text.trim();
  if (t === '') return undefined;
  const listed = options.find((o) => o.label === t || o.value === t);
  if (listed) return listed.value;
  const kind = t.startsWith(AFFORDANCE_PREFIX) ? t.slice(AFFORDANCE_PREFIX.length) : t.startsWith('chrome:') ? t.slice('chrome:'.length).trim() : t;
  return kind === '' ? undefined : `${AFFORDANCE_PREFIX}${kind}`;
}
