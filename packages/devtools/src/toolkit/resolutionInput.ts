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
 *  - Every targeted spec runs its `kindOf` predicate against `event.affordance`.
 */
import { buildRouteRegistry } from '@weasel-js/core/routing';
import { parseTargetSpec, type InputEvent, type BodyTarget, type EventModifiers, type GestureSpec, type PointerButton, type TargetSpec } from '@weasel-js/gestures';

/** Gesture kinds the picker offers. */
export const RESOLUTION_GESTURES = [
  'click', 'doubleClick', 'pointerDown', 'drag', 'wheel', 'key', 'contextMenu',
] as const;
export type ResolutionGesture = (typeof RESOLUTION_GESTURES)[number];

export const RESOLUTION_BODY_TARGETS = ['empty', 'selected-body', 'unselected-body'] as const;
export type ResolutionBodyTarget = (typeof RESOLUTION_BODY_TARGETS)[number];

/** `affordance:` prefix marks a chrome target in the picker's flat list. */
export const AFFORDANCE_PREFIX = 'affordance:';

/** `kind:` prefix marks a node-kind target in the picker's flat list. */
export const KIND_PREFIX = 'kind:';

/** Wheel directions the picker offers: a real wheel event always moves one way. */
export const RESOLUTION_WHEEL_DIRECTIONS = ['up', 'down'] as const;
export type ResolutionWheelDirection = (typeof RESOLUTION_WHEEL_DIRECTIONS)[number];

/** Buttons the picker offers for a press. */
export const RESOLUTION_BUTTONS = ['primary', 'middle', 'secondary'] as const satisfies readonly PointerButton[];

export interface ResolutionMods {
  shift?: boolean;
  alt?: boolean;
  meta?: boolean;
  ctrl?: boolean;
}

export interface ResolutionInput {
  gesture: ResolutionGesture;
  /** A body target, or `affordance:<kind>` for chrome. */
  target: string;
  mods: ResolutionMods;
  /** For `key` gestures. Ignored otherwise. */
  key?: string;
  /** For `wheel` gestures; absent is `'down'`. Ignored otherwise. */
  direction?: ResolutionWheelDirection;
  /** For `drag` and `pointerDown` gestures; absent is `'primary'`. Ignored otherwise. */
  button?: PointerButton;
}

/** Resolve the picker's flat `target` string into either a synthesized
 *  `{ kind }` hit (chrome) or a body classification, never both. */
function resolveTarget(
  target: string,
): { hit?: { kind: string }; bodyTarget?: BodyTarget; bodyKind?: string } {
  // Parsed as the matcher parses it, so the two read every target form alike.
  const parsed = parseTargetSpec(target as TargetSpec);
  switch (parsed?.form) {
    case 'affordance':
      return { hit: { kind: parsed.kind } };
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
  const button = input.button !== undefined && input.button !== 'primary' ? { pointerButton: input.button } : {};

  switch (input.gesture) {
    case 'key': {
      return { kind: 'key', ...mods, key: input.key ?? '' };
    }

    case 'wheel': {
      // `up` is a negative deltaY, as the matcher reads it.
      const deltaY = input.direction === 'up' ? -1 : 1;
      const { hit, bodyTarget, bodyKind } = resolveTarget(input.target);
      return { kind: 'wheel', ...mods, deltaX: 0, deltaY, clientX: 0, clientY: 0, affordance: hit, bodyTarget, bodyKind };
    }

    case 'click': {
      const { hit, bodyTarget, bodyKind } = resolveTarget(input.target);
      return { kind: 'click', ...mods, affordance: hit, bodyTarget, bodyKind };
    }

    case 'doubleClick': {
      const { hit, bodyTarget, bodyKind } = resolveTarget(input.target);
      return { kind: 'doubleclick', ...mods, affordance: hit, bodyTarget, bodyKind };
    }

    case 'contextMenu': {
      const { hit, bodyTarget, bodyKind } = resolveTarget(input.target);
      return { kind: 'contextmenu', ...mods, affordance: hit, bodyTarget, bodyKind };
    }

    case 'drag': {
      // A `drag` spec matches the pointerdown dispatch with `stage` unset.
      const { hit, bodyTarget, bodyKind } = resolveTarget(input.target);
      return { kind: 'pointerdown', ...mods, ...button, affordance: hit, bodyTarget, bodyKind };
    }

    case 'pointerDown': {
      // The eager, `stage: 'press'` dispatch of the same physical press, which
      // only a primary press makes.
      const { hit, bodyTarget, bodyKind } = resolveTarget(input.target);
      return { kind: 'pointerdown', ...mods, stage: 'press', affordance: hit, bodyTarget, bodyKind };
    }
  }
}

/** Is this spec's target a `{ kindOf }` predicate rather than a named class?
 *  Drives the `?` badge. */
export function isPredicateTarget(spec: unknown): boolean {
  const t = (spec as { target?: unknown } | null | undefined)?.target;
  return typeof t === 'object' && t !== null && 'kindOf' in t;
}

/** Every key a `key` spec among `specs` names, sorted and once each: what the
 *  picker offers for the `key` gesture, since an event with no key matches
 *  no binding. */
export function keyNamesOf(specs: Iterable<GestureSpec>): string[] {
  // Keyed by lower case: the matcher compares keys case-insensitively.
  const keys = new Map<string, string>();
  for (const spec of specs) {
    if (spec.kind !== 'key') continue;
    for (const k of Array.isArray(spec.key) ? spec.key : [spec.key]) if (!keys.has(k.toLowerCase())) keys.set(k.toLowerCase(), k);
  }
  return [...keys.values()].sort();
}

/** The targets the target picker offers: the body targets, then each chrome and node kind a binding among
 *  `contributions` names. Both kind lists are empty for a set that describes its targets with predicates only. */
export function targetOptionsFor(contributions: Parameters<typeof buildRouteRegistry>[0]): { value: string; label: string }[] {
  const affordances = new Set<string>();
  const nodes = new Set<string>();
  for (const entry of buildRouteRegistry(contributions)) {
    const parsed = entry.target === undefined ? null : parseTargetSpec(entry.target as TargetSpec);
    if (parsed?.form === 'affordance') affordances.add(parsed.kind);
    else if (parsed?.form === 'kind') nodes.add(parsed.requireSelected ? `${parsed.kind}:selected` : parsed.kind);
  }
  return [
    ...RESOLUTION_BODY_TARGETS.map((t) => ({ value: t, label: t })),
    ...[...affordances].sort().map((k) => ({ value: `${AFFORDANCE_PREFIX}${k}`, label: `chrome: ${k}` })),
    ...[...nodes].sort().map((k) => ({ value: `${KIND_PREFIX}${k}`, label: `node: ${k}` })),
  ];
}
