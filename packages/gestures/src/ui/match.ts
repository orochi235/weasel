/** Pure gesture matcher — no React, no state, no DOM. */

import type { CarrySpec, DropSpec, GestureSpec, ModSpec, PasteSpec, PhaseSpec } from './spec';
import type { EventModifiers, InputEvent } from './inputEvent';
import type { PhaseAtom } from '../grammar/routeGrammar';
import { matchIngestTypes } from './ingestTypes';
import { matchTarget } from './matchTarget';
import { isApplePlatform } from './platform';
import { chordKey, codeLetter, foldKey } from './keyLetter';
import { eventKeyName } from '../grammar/keyRouteGrammar';
import { modifierOfKey } from '../grammar/modifierNames';

export { matchTarget, parseTargetSpec } from './matchTarget';
export type { TargetSpecForm } from './matchTarget';

/** What a spec asks of one physical modifier: held, not held, or either. */
export type KeyRequirement = 'required' | 'forbidden' | 'optional';

function resolveSpecValue(value: boolean | 'optional' | undefined): KeyRequirement {
  if (value === true) return 'required';
  if (value === 'optional') return 'optional';
  return 'forbidden';
}

/** What a spec asks of each physical modifier. */
export type KeyRequirements = Readonly<Record<'alt' | 'ctrl' | 'meta' | 'shift', KeyRequirement>>;

/**
 * What `mods` ask of each physical modifier on this platform. An omitted or `false` one is forbidden. `mod` is folded
 * into the platform key's own field, `meta` on mac and `ctrl` elsewhere, the stronger of the two winning; the other key
 * reads its own field, so `{ mod, meta }` is Ctrl+Win off Apple.
 */
export function modRequirements(mods: ModSpec | undefined, apple: boolean): KeyRequirements {
  const meta = resolveSpecValue(mods?.meta);
  const ctrl = resolveSpecValue(mods?.ctrl);
  const mod = resolveSpecValue(mods?.mod);
  return {
    alt: resolveSpecValue(mods?.alt),
    shift: resolveSpecValue(mods?.shift),
    meta: apple ? strongest(meta, mod) : meta,
    ctrl: apple ? ctrl : strongest(ctrl, mod),
  };
}

/** Strict modifier match: each physical modifier held or not as {@link modRequirements} asks of it. */
export function matchModifiers(
  e: EventModifiers,
  mods: ModSpec | undefined,
  apple: boolean = isApplePlatform(),
): boolean {
  const { alt, ctrl, meta, shift } = modRequirements(mods, apple);
  return (
    checkKey(alt,   e.altKey) &&
    checkKey(ctrl,  e.ctrlKey) &&
    checkKey(meta,  e.metaKey) &&
    checkKey(shift, e.shiftKey)
  );
}

function strongest(a: KeyRequirement, b: KeyRequirement): KeyRequirement {
  if (a === 'required' || b === 'required') return 'required';
  return a === 'optional' || b === 'optional' ? 'optional' : 'forbidden';
}

function checkKey(req: KeyRequirement, held: boolean): boolean {
  if (req === 'required') return held;
  if (req === 'forbidden') return !held;
  return true;
}

/** Case-insensitive key match, by {@link foldKey}; supports string or string[] (any-of). A spec key may use the names a route or a
 *  shortcut gives a key (`Space`, `Esc`), as {@link eventKeyName} reads them. */
export function matchKey(eventKey: string, specKey: string | readonly string[]): boolean {
  const folded = foldKey(eventKey);
  const same = (k: string): boolean => foldKey(eventKeyName(k)) === folded;
  return typeof specKey === 'string' ? same(specKey) : specKey.some(same);
}

/** `mods` for a keystroke of `key`. A modifier key's own keydown reports its own flag set, so that flag is not
 *  counted against the spec unless the spec requires it: `held('Shift')` matches the Shift key. */
function modsForKey(key: string, mods: ModSpec | undefined): ModSpec | undefined {
  const own = modifierOfKey(key);
  return own === undefined || mods?.[own] === true ? mods : { ...mods, [own]: 'optional' };
}

/** A keystroke's modifiers against `mods`, as every key binding matches them: {@link matchModifiers}, except that a
 *  modifier key's own keydown does not count its own flag against the spec. */
export function matchKeystrokeModifiers(
  e: EventModifiers & { key: string },
  mods: ModSpec | undefined,
  apple: boolean = isApplePlatform(),
): boolean {
  return matchModifiers(e, modsForKey(e.key, mods), apple);
}

/** A key event against a key spec: by `code` first when the spec names one,
 *  then by `key`. Either is enough. */
function matchKeyOrCode(
  e: { key: string; code?: string },
  spec: { key: string | string[]; code?: string | string[] },
  apple: boolean,
): boolean {
  if (spec.code !== undefined && e.code !== undefined && [spec.code].flat().includes(e.code)) return true;
  return matchKeyEvent(e, spec.key, apple);
}

/** A keystroke against a key name, as a binding matches it: by {@link matchKey} on what it typed, or, for a chord
 *  that typed no Latin letter or digit, by the letter or digit its key bears ({@link chordKey}), so Ctrl+я on a
 *  Russian layout is Ctrl+Z. Every handler matching a shortcut by hand reads it this way, so a layout reaches all
 *  of them alike. */
export function matchKeyEvent(
  e: { key: string; code?: string; altKey?: boolean; ctrlKey?: boolean; metaKey?: boolean; shiftKey?: boolean },
  specKey: string | readonly string[],
  apple: boolean = isApplePlatform(),
): boolean {
  return matchKey(e.key, specKey) || matchKey(chordKey(e, apple), specKey);
}

/** The physical keys whose chord, typing no Latin character, matches a spec naming `key`: `KeyA` for
 *  `'a'` or `'A'`, `Digit1` for `'1'`, none for any other key. */
export function chordCodesFor(key: string): string[] {
  return [`Key${key.toUpperCase()}`, `Digit${key}`].filter((c) => {
    const latin = codeLetter(c);
    return latin !== undefined && matchKey(latin, key);
  });
}


/** Per-tool gesture-lifecycle state at match time. `selfChannel` is the tool
 *  id `'&'` resolves to — the tool that owns the binding being evaluated — or
 *  `null` for a binding without an owning tool, in which case no `'&'` atom
 *  can match. `engagedChannels` is the set of tool ids that currently have an
 *  in-flight handle. */
export interface PhaseContext {
  selfChannel: string | null;
  engagedChannels: ReadonlySet<string>;
}

/** Normalize the `PhaseSpec` shorthand to an atom array.
 *  Bare keywords desugar to a single `'&'`-channel atom. */
function normalizePhase(spec: PhaseSpec): readonly PhaseAtom[] {
  if (typeof spec === 'string') {
    return [{ channel: '&', phase: spec }];
  }
  return spec;
}

/** True if the binding's `phase` spec is satisfied by the current
 *  per-tool engagement state. Omitted spec → always true (no phase
 *  constraint). Union semantics: a phase atom list matches when ANY
 *  atom matches. */
export function matchPhase(spec: PhaseSpec | undefined, ctx: PhaseContext): boolean {
  if (spec === undefined) return true;
  const atoms = normalizePhase(spec);
  if (atoms.length === 0) return true;
  for (const a of atoms) {
    if (matchPhaseAtom(a, ctx)) return true;
  }
  return false;
}

function matchPhaseAtom(a: PhaseAtom, ctx: PhaseContext): boolean {
  if (a.channel === '*') {
    // Any-channel sentinel: 'engaged' matches when any channel is engaged;
    // 'initial' matches when none are; '*' matches both.
    if (a.phase === '*') return true;
    const anyEngaged = ctx.engagedChannels.size > 0;
    return a.phase === 'engaged' ? anyEngaged : !anyEngaged;
  }
  // Resolve '&' to the binding's owning tool. Without an owner, '&' atoms
  // can't match (correct: ambient actions don't have a "self").
  const id = a.channel === '&' ? ctx.selfChannel : a.channel;
  if (id == null) return false;
  if (a.phase === '*') return true;
  const isEngaged = ctx.engagedChannels.has(id);
  return a.phase === 'engaged' ? isEngaged : !isEngaged;
}

/**
 * Match a `drag` or `pointerDown` spec, both of which fire on pointerdown.
 *
 * One physical press is dispatched twice: eagerly at `stage: 'press'`, and
 * again from the buffer once the drag threshold releases it. Each kind takes
 * exactly one of the two.
 */
function matchPress(
  e: InputEvent,
  spec: Extract<GestureSpec, { kind: 'drag' | 'pointerDown' }>,
  apple: boolean,
): boolean {
  if (e.kind !== 'pointerdown') return false;
  const button = e.pointerButton ?? 'primary';
  const wants = spec.kind === 'drag' ? spec.button ?? 'primary' : 'primary';
  if (wants !== '*' && wants !== button) return false;
  if (spec.kind === 'drag') {
    // Drag begins at pointerdown; the pointer recognizer promotes to drag
    // after the threshold is crossed. Without this gate the eager dispatch would open
    // the press's drag handle a second time.
    if (e.stage === 'press') return false;
  } else if (e.stage !== 'press') {
    return false;
  }
  if (!matchModifiers(e, spec.mods, apple)) return false;
  // Pass the affordance hit as the `target` for `kindOf` predicates.
  // Pass `bodyTarget` for string-form TargetSpec values.
  return matchTarget(e.affordance, spec.target, e.bodyTarget, e.bodyKind);
}

/**
 * Match a single GestureSpec against an InputEvent.
 *
 * For `keyHeld`, only `phase: 'down'` returns true. The dispatcher tracks the
 * held state independently and handles `phase: 'up'` itself.
 */
export function matchSpec(
  e: InputEvent,
  spec: GestureSpec,
  apple: boolean = isApplePlatform(),
  phaseCtx?: PhaseContext,
): boolean {
  // With no phase ctx nothing is engaged and the spec has no owner: an
  // any-channel `initial` matches, and an own-channel (`&`) atom cannot.
  if (spec.phase !== undefined) {
    const ctx: PhaseContext = phaseCtx ?? { selfChannel: null, engagedChannels: EMPTY_ENGAGED };
    if (!matchPhase(spec.phase, ctx)) return false;
  }

  switch (spec.kind) {
    case 'key': {
      if (e.kind !== 'key') return false;
      if (!matchKeyOrCode(e, spec, apple)) return false;
      return matchKeystrokeModifiers(e, spec.mods, apple);
    }

    case 'keyHeld': {
      if (e.kind !== 'keyHeld') return false;
      if (e.phase !== 'down') return false; // only match the down phase
      if (!matchKeyOrCode(e, spec, apple)) return false;
      return matchKeystrokeModifiers(e, spec.mods, apple);
    }

    case 'wheel': {
      if (e.kind !== 'wheel') return false;
      if (!matchModifiers(e, spec.mods, apple)) return false;
      const direction = spec.direction ?? '*';
      if (direction === 'up' && !(e.deltaY < 0)) return false;
      if (direction === 'down' && !(e.deltaY > 0)) return false;
      return matchTarget(e.affordance, spec.target, e.bodyTarget, e.bodyKind);
    }

    case 'pinch': {
      if (e.kind !== 'pinch') return false;
      if (!matchModifiers(e, spec.mods, apple)) return false;
      const direction = spec.direction ?? '*';
      if (direction === 'out' && !(e.scale > 1)) return false;
      if (direction === 'in' && !(e.scale < 1)) return false;
      return matchTarget(e.affordance, spec.target, e.bodyTarget, e.bodyKind);
    }

    case 'click': {
      if (e.kind !== 'click') return false;
      if (!matchModifiers(e, spec.mods, apple)) return false;
      // A `kindOf` predicate gets the affordance the press landed on — the
      // same value it would get on a drag — NOT the DOM target, which is what
      // lets `hit == null` mean "not chrome".
      return matchTarget(e.affordance, spec.target, e.bodyTarget, e.bodyKind);
    }

    case 'doubleClick': {
      if (e.kind !== 'doubleclick') return false;
      if (!matchModifiers(e, spec.mods, apple)) return false;
      return matchTarget(e.affordance, spec.target, e.bodyTarget, e.bodyKind);
    }

    // Each happens at a point, so its target is what the event classified
    // there: for a long-press, the affordance its press landed on.
    case 'contextMenu':
    case 'longPress': {
      if (e.kind !== 'contextmenu' && e.kind !== 'longpress') return false;
      if (e.kind !== spec.kind.toLowerCase()) return false;
      if (!matchModifiers(e, spec.mods, apple)) return false;
      return matchTarget(e.affordance, spec.target, e.bodyTarget, e.bodyKind);
    }

    case 'hover': {
      if (e.kind !== 'hover') return false;
      if (!matchModifiers(e, spec.mods, apple)) return false;
      if (!e.off && (e.held === true ? spec.held === undefined : spec.held === true)) return false;
      const on = !e.off && matchTarget(e.affordance, spec.target, e.bodyTarget, e.bodyKind);
      if (spec.motion !== 'leave') return on;
      if (e.crossed === true && spec.target === undefined) return false;
      return !on && e.from !== undefined && matchTarget(e.from.affordance, spec.target, e.from.bodyTarget, e.from.bodyKind);
    }

    case 'drag':
    case 'pointerDown':
      return matchPress(e, spec, apple);

    case 'multiTouch': {
      // The event ending a running gesture starts nothing.
      if (e.kind !== 'multitouch' || e.end !== undefined) return false;
      if (e.fingers !== spec.fingers) return false;
      return matchModifiers(e, spec.mods, apple);
    }

    case 'multiTouchTap': {
      if (e.kind !== 'multitouchtap') return false;
      if (e.fingers !== spec.fingers) return false;
      return matchModifiers(e, spec.mods, apple);
    }

    case 'drop':
    case 'carry':
    case 'paste':
      return matchArrival(e, spec, apple);

    default: {
      // Exhaustiveness guard — new spec kinds are a compile error here.
      const _exhaustive: never = spec;
      void _exhaustive;
      return false;
    }
  }
}

/** Content arriving from off the surface: an OS drop, a paste, or a carry. A
 *  carry starts as it comes over and, if nothing took it then, may still be
 *  taken on release; its leave belongs to the handle in flight. A move with
 *  none in flight is offered to a spec with a target, which waits for the
 *  carry to reach it. */
function matchArrival(e: InputEvent, spec: DropSpec | CarrySpec | PasteSpec, apple: boolean): boolean {
  if (e.kind !== spec.kind) return false;
  if (e.kind === 'carry') {
    const target = 'target' in spec ? spec.target : undefined;
    if (e.stage === 'leave' || (e.stage === 'move' && target === undefined)) return false;
    if (!matchIngestTypes([{ mime: e.type }], spec.types)) return false;
    if (!matchTarget(e.affordance, target, e.bodyTarget, e.bodyKind)) return false;
  } else if (e.kind === 'drop' || e.kind === 'paste') {
    if (!matchIngestTypes(e.items, spec.types)) return false;
  }
  return matchModifiers(e, spec.mods, apple);
}

const EMPTY_ENGAGED: ReadonlySet<string> = new Set();
