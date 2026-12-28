import type { BindingOptions } from '../../../interactions/actions/bindingOpts';
import type { Contribution } from '../../../contributions/types';
import { encodeMimeList, keyRouteName, matchKey, routeGestureForSpecKind, routeToSpec, specKindForRouteGesture } from '@weasel-js/gestures';
import type { GestureSpec, ModSpec, TargetSpec, PhaseSpec } from '@weasel-js/gestures';
import type { ParsedModifiers, ModifierKey, PhaseAtom } from '../routeGrammar';
import { formatRoute, parseRoute } from '../routeGrammar';
import { getGestureDescriptor, type GestureName } from '../gestures';

/**
 * One row in the route registry — a single `GestureBinding` on one tool,
 * flattened into the route grammar's vocabulary so the inspector, the
 * conflict checker, and `describeRoute` can all read the same shape.
 *
 * Multiple rows can share (gesture, arg, target, modifiers) if different tools
 * declare them; consumers walk the list and group client-side.
 */
export interface RegistryEntry {
  /** The id of the entry that declared the binding: a tool, or a contribution. */
  ownerId: string;
  /** Which phase the binding's `phase` spec restricts it to. `'any'` when it
   *  declares none, declares `'*'`, or declares an atom list whose atoms
   *  don't agree on one phase — such a binding fires in either phase, and
   *  reporting it as `'initial'` made it collide with genuinely-initial
   *  bindings in `findConflicts`' bucket key. */
  phase: 'initial' | 'engaged' | 'any';
  /** Structured v3 modifier requirements. Empty object = "no modifiers
   *  held" (the strict default). */
  modifiers: ParsedModifiers;
  gesture: GestureName;
  /** Resolved arg value for arg-bearing gestures (wheel direction,
   *  key name, multiTouchTap fingers). Undefined for gestures whose
   *  descriptor has no `arg`. */
  arg: string | undefined;
  /** Every arg value this binding actually answers to, when the spec names
   *  more than one — `key: ['Delete','Backspace']` answers to both, and
   *  `matchKey` matches any member case-insensitively. `arg` collapses them
   *  into one display token, which is right for a route string and wrong for
   *  deciding whether two bindings collide. Absent when there is only one. */
  argAlternatives?: readonly string[];
  /** Target class for hit-testing gestures. `undefined` when the descriptor
   *  has `hasTarget: false` or the spec declares no target;
   *  {@link PREDICATE_TARGET} when the spec uses a `kindOf` predicate, which
   *  the route grammar has no notation for. */
  target: string | undefined;
  /** The action this binding fires. */
  actionId: string;
  /** The `GestureSpec` this row was flattened from, by reference. Reflection
   *  consumers that need something the grammar doesn't capture — the
   *  specificity tuple, a `kindOf` predicate identity — read it here rather
   *  than re-walking `Tool.bindings`. */
  spec: GestureSpec;
  /** The binding's `opts.views`: the views it is live in. Absent when it is
   *  live in every view. */
  views?: readonly (string | null)[];
  /** The binding's `opts.params`, as declared: a thunk is not called. */
  params?: unknown;
  /** Those of the binding's other `opts` that change how its action runs. Absent when it sets none. */
  invocation?: Pick<BindingOptions, 'behaviors' | 'roles' | 'dragThresholdPx' | 'over'>;
  /** The binding's `opts.yields`, when it is set. */
  yields?: true;
}

/**
 * Stand-in target for a `{ kindOf }` predicate spec.
 *
 * The route grammar can name target *classes* (`empty`, `selected-body`,
 * `kind:rect`) but not arbitrary predicates, so three distinct select-tool
 * bindings all render as this one token. Narrowing it would mean giving the
 * grammar a way to describe a function, which is a real design question and
 * not one this reflection layer should answer by inventing syntax.
 */
export const PREDICATE_TARGET = 'predicate';

/**
 * Flatten every tool's `bindings` into route-registry rows.
 *
 * This was `buildActionRegistry`, and it walked `ToolDef.initial` /
 * `.engaged` phase tables — the grammar that no longer exists. It was also
 * blind to `Tool.bindings` the entire time the two lived side by side, which
 * is why the inspector under-reported select by more than half. The rename
 * fixes a second thing: it never had anything to do with the Actions
 * Registry, and reading `buildActionRegistry` next to `ActionsRegistry`
 * suggested otherwise.
 */
export function buildRouteRegistry(
  entries: readonly Contribution<unknown>[],
): RegistryEntry[] {
  const out: RegistryEntry[] = [];
  for (const owner of entries) {
    for (const binding of owner.bindings ?? []) {
      const row = entryFor(owner.id, binding.spec, binding.actionId);
      if (!row) continue;
      const { views, params, yields } = binding.opts ?? {};
      const invocation = invocationOptions(binding.opts);
      out.push({
        ...row,
        ...(views === undefined ? {} : { views }),
        ...(params === undefined ? {} : { params }),
        ...(invocation === undefined ? {} : { invocation }),
        ...(yields ? { yields: true as const } : {}),
      });
    }
  }
  return out;
}

function invocationOptions(opts: BindingOptions<object> | undefined): RegistryEntry['invocation'] {
  const { behaviors, roles, dragThresholdPx, over } = opts ?? {};
  const set = Object.entries({ behaviors, roles, dragThresholdPx, over }).filter(([, v]) => v !== undefined);
  return set.length === 0 ? undefined : Object.fromEntries(set);
}

/**
 * Every route string one `GestureSpec` declares, in route-grammar notation.
 *
 * One string per arg alternative — a spec bound to `['ArrowUp','ArrowDown']`
 * yields two routes, because each is separately conflictable and separately
 * readable. Returns `[]` for spec kinds the grammar can't name, and leaves
 * out a route that would read back as another binding, such as one whose key
 * the grammar cannot spell. A target holding whitespace or a sigil is written
 * escaped: `kind:rating+shift` is `=> kind:rating\+shift`.
 *
 * This is the display counterpart to {@link buildRouteRegistry}: same
 * projection of a spec onto the grammar, rendered as text instead of as a
 * conflict-checkable row.
 */
export function routesForSpec(spec: GestureSpec): readonly string[] {
  const gesture = routeGestureForSpecKind(spec.kind);
  if (!gesture) return [];
  const descriptor = getGestureDescriptor(gesture);
  const modifiers = parseModSpec('mods' in spec ? spec.mods : undefined);
  const phases = phaseAtomsForSpec('phase' in spec ? spec.phase : undefined);
  const target = descriptor.hasTarget
    ? routeTargetForSpec('target' in spec ? spec.target : undefined) ?? '*'
    : undefined;
  const args = descriptor.arg
    ? routeArgsForSpec(spec, descriptor.arg.default)
    : [undefined];
  const held = spec.kind === 'hover' && spec.held !== undefined
    ? { held: spec.held === true ? ('required' as const) : ('optional' as const) }
    : {};
  return args.flatMap((arg) => {
    const route = formatRoute({ phases, gesture, arg: routeArgShown(gesture, arg), target, modifiers, ...held });
    return readsBack(route, target, 'key' in spec ? arg : undefined) ? [route] : [];
  });
}

/** Whether `route` reads back to a spec with the target and key it was written from, a key as the matcher reads it
 *  (`Esc` is `Escape`). A predicate target, which the grammar has no form for, is read as the wildcard. */
function readsBack(route: string, target: string | undefined, key: string | undefined): boolean {
  let back: GestureSpec;
  try {
    const parsed = parseRoute(route);
    back = routeToSpec(target === PREDICATE_TARGET ? { ...parsed, target: '*' } : parsed);
  } catch {
    return false;
  }
  const backTarget = 'target' in back && typeof back.target === 'string' ? back.target : '*';
  if (target !== PREDICATE_TARGET && (target ?? '*') !== backTarget) return false;
  return key === undefined || ('key' in back && typeof back.key === 'string' && matchKey(back.key, key));
}

/** A row's `arg` as a route writes it: a key gesture's key by the name the grammar reads back (`Space`, `Asterisk`). */
export function routeArgShown(gesture: GestureName, arg: string | undefined): string | undefined {
  const key = gesture === 'keyDown' || gesture === 'keyUp' || gesture === 'keyHeld';
  return key && arg !== undefined ? keyRouteName(arg) : arg;
}

function entryFor(
  ownerId: string,
  spec: GestureSpec,
  actionId: string,
): RegistryEntry | null {
  const gesture = routeGestureForSpecKind(spec.kind);
  if (!gesture) return null;
  const descriptor = getGestureDescriptor(gesture);
  return {
    ownerId,
    actionId,
    gesture,
    phase: phaseOf('phase' in spec ? spec.phase : undefined),
    modifiers: parseModSpec('mods' in spec ? spec.mods : undefined),
    arg: descriptor.arg ? argOf(spec, descriptor.arg.default) : undefined,
    ...(descriptor.arg ? argAlternativesOf(spec, descriptor.arg.default) : {}),
    target: descriptor.hasTarget
      ? routeTargetForSpec('target' in spec ? spec.target : undefined)
      : undefined,
    spec,
  };
}

/** Collapse a `PhaseSpec` to the single phase a binding is restricted to, or
 *  `'any'` when it isn't restricted to one.
 *
 *  `PhaseAtom.channel` says which channel's phase state the binding reads,
 *  not which phase it fires in, so it plays no part in this collapse — only
 *  the set of distinct `atom.phase` values matters. */
function phaseOf(phase: PhaseSpec | undefined): 'initial' | 'engaged' | 'any' {
  if (phase === undefined || phase === '*') return 'any';
  if (phase === 'initial' || phase === 'engaged') return phase;
  const distinct = new Set(phase.map((atom) => atom.phase));
  if (distinct.size !== 1) return 'any';
  const only = [...distinct][0];
  return only === 'initial' || only === 'engaged' ? only : 'any';
}

/** `ModSpec` (per-key tri-state) → `ParsedModifiers`. `false` and absent both
 *  mean "must not be held", which the parsed form spells as an absent key. */
function parseModSpec(mods: ModSpec | undefined): ParsedModifiers {
  if (!mods) return {};
  const out: ParsedModifiers = {};
  for (const [name, req] of Object.entries(mods)) {
    if (req === true) out[name as ModifierKey] = 'required';
    else if (req === 'optional') out[name as ModifierKey] = 'optional';
  }
  return out;
}

/** Expand a `PhaseSpec` to the atoms `formatRoute` renders. A spec with no
 *  `phase`, or an empty atom list, matches in either phase, which the grammar spells `[*]`. */
export function phaseAtomsForSpec(phase: PhaseSpec | undefined): readonly PhaseAtom[] {
  if (phase === undefined || (Array.isArray(phase) && phase.length === 0)) return [{ channel: '*', phase: '*' }];
  if (phase === 'initial' || phase === 'engaged' || phase === '*') {
    return [{ channel: '&', phase }];
  }
  return phase;
}

/** The phase atoms a row's spec was written with. */
export function phaseAtomsOf(entry: RegistryEntry): readonly PhaseAtom[] {
  return phaseAtomsForSpec('phase' in entry.spec ? entry.spec.phase : undefined);
}

function routeTargetForSpec(target: TargetSpec | undefined): string | undefined {
  if (target === undefined) return undefined;
  return typeof target === 'string' ? target : PREDICATE_TARGET;
}

/** Every arg value a spec's route slot can take, one per alternative. Both
 *  the registry row and the route string read the arg here. */
function routeArgsForSpec(
  spec: GestureSpec,
  fallback: string | undefined,
): readonly (string | undefined)[] {
  if ('key' in spec) return Array.isArray(spec.key) ? spec.key : [spec.key];
  if ('fingers' in spec) return [String(spec.fingers)];
  if ('direction' in spec) return [spec.direction ?? fallback];
  if (spec.kind === 'hover') return [spec.motion ?? fallback];
  if (spec.kind === 'drag') return [spec.button ?? fallback];
  if ('types' in spec) return [spec.types?.length ? encodeMimeList(spec.types) : fallback];
  return [fallback];
}

function argOf(spec: GestureSpec, fallback: string | undefined): string | undefined {
  const args = routeArgsForSpec(spec, fallback);
  return args.length > 1 ? args.join('|') : args[0];
}

/** The alternatives a spec answers to, when there is more than one. A MIME
 *  list is one too: `matchIngestTypes` accepts any member. */
function argAlternativesOf(
  spec: GestureSpec,
  fallback: string | undefined,
): { argAlternatives?: readonly string[] } {
  const types = 'types' in spec ? spec.types : undefined;
  const alts = types?.length
    ? types
    : routeArgsForSpec(spec, fallback).filter((a): a is string => a !== undefined);
  return alts.length > 1 ? { argAlternatives: alts } : {};
}

// Re-export for downstream consumers.
export { getGestureDescriptor, routeGestureForSpecKind, specKindForRouteGesture };
export type { GestureName };
