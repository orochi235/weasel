/**
 * Binding overrides: a host's replacements for bindings it did not write,
 * keyed by binding id. An override replaces or removes one binding, on an
 * action or on a contribution alike; adding a key beside the defaults is
 * `tune`'s job.
 */
import { bindingSpec, key, type BindingOverrideInput, type GestureSpec } from '@weasel-js/gestures';
import { createWarnOnce } from '@weasel-js/registry';
import type { Action } from './action';
import { actionBindings, type BoundGesture, type GestureBinding } from './binding';
import { usesOwnerChannel } from './registry';

/** Overrides by binding id: a route string or spec to bind instead, or `null` to unbind. */
export type BindingOverrides = Readonly<Record<string, BindingOverrideInput>>;

/** Overrides read into specs, one per binding id. */
export type ResolvedBindingOverrides = ReadonlyMap<string, GestureSpec | null>;

export const NO_OVERRIDES: ResolvedBindingOverrides = new Map();

/** A binding's id: its declared `opts.id`, else its owner and its position
 *  there — `<entry>#<n>` for an entry's binding (`ownerId`), `<action>@<n>` for
 *  an action's own (`ownerId` null), so an entry and an action of one id never
 *  share a derived id. */
export function bindingId(b: GestureBinding, ownerId: string | null, index: number): string {
  return b.opts?.id ?? (ownerId === null ? `${b.actionId}@${index}` : `${ownerId}#${index}`);
}

/** What to write instead of an override string that is not a route. */
function routeHint(input: BindingOverrideInput): string {
  if (typeof input === 'string' && /^[^\s[\]()]+$/.test(input)) {
    try {
      key(input);
      return `For the keystroke ${input}, pass key('${input}') (or held('${input}') for a held key).`;
    } catch { /* not a shortcut either */ }
  }
  return 'Pass a route such as \'[*:*] keyDown(z) +mod\', a spec such as key(\'Mod+Z\'), or unbound().';
}

const warnUnparsed = createWarnOnce();

/** Merge override maps into one, a later map winning per id. A route string
 *  that does not parse is skipped with a warning, once per id and input, leaving the binding as it was. */
export function resolveBindingOverrides(maps: readonly BindingOverrides[]): ResolvedBindingOverrides {
  if (maps.length === 0) return NO_OVERRIDES;
  const out = new Map<string, GestureSpec | null>();
  for (const map of maps) {
    for (const [id, input] of Object.entries(map)) {
      try {
        out.set(id, bindingSpec(input));
      } catch (err) {
        const message = (err as Error).message;
        warnUnparsed(`weasel: binding override "${id}" is not a route: ${message}. ${routeHint(input)}`, `${id}\0${message}`);
      }
    }
  }
  return out;
}

/** `b` under its override: the same binding, one with another spec, or `null` when unbound. */
export function overridden<B extends GestureBinding>(
  b: B,
  id: string,
  overrides: ResolvedBindingOverrides,
): B | null {
  if (!overrides.has(id)) return b;
  const spec = overrides.get(id)!;
  return spec === null ? null : { ...b, spec };
}

/** The bindings `ownerId` declares, each under its override, the unbound ones
 *  left out: what dispatch routes by. A `null` owner is an action's own. */
export function overriddenBindings<B extends GestureBinding>(
  bindings: readonly B[],
  ownerId: string | null,
  overrides: ResolvedBindingOverrides = NO_OVERRIDES,
): B[] {
  const out: B[] = [];
  bindings.forEach((b, i) => {
    const next = overridden(b, bindingId(b, ownerId, i), overrides);
    if (next) out.push(next);
  });
  return out;
}

/** `action` with `overrides` applied to its own bindings, each keeping its id,
 *  so every reader of `defaultBinding` — dispatch, menus, chips — sees the same keys.
 *  Only the bindings `declaredBy` declares, the action's own before any tuning, have an id by position:
 *  one a tuning added after them is named by its `opts.id` alone, since its position moves as tunings come and go. */
export function overrideActionBindings(action: Action, overrides: ResolvedBindingOverrides, declaredBy: Action = action): Action {
  if (overrides.size === 0 || action.defaultBinding === undefined) return action;
  const bindings = actionBindings(action);
  const declared = declaredBy === action ? bindings.length : actionBindings(declaredBy).length;
  const idOf = (b: GestureBinding, i: number): string | undefined => (i < declared ? bindingId(b, null, i) : b.opts?.id);
  const named = (b: GestureBinding, i: number): boolean => { const id = idOf(b, i); return id !== undefined && overrides.has(id); };
  if (!bindings.some(named)) return action;
  const kept: BoundGesture[] = [];
  bindings.forEach((b, i) => {
    const id = idOf(b, i);
    const next = id === undefined ? b : overridden(b, id, overrides);
    if (next) kept.push(id === undefined ? next : { ...next, opts: { ...next.opts, id } } as BoundGesture);
  });
  return { ...action, defaultBinding: kept };
}

const warnOwnerChannel = createWarnOnce();

/** `action` without the bindings whose phase uses the '&' channel, which no action can resolve: what an override
 *  substituted, since `register` and `tune` refuse them on the action's own and tuned bindings. Warns once per id. */
export function withoutOwnerChannel(action: Action): Action {
  const gs = action.defaultBinding;
  if (gs === undefined) return action;
  const raw: readonly BoundGesture[] = Array.isArray(gs) ? gs : [gs as BoundGesture];
  const kept = raw.filter((entry) => !usesOwnerChannel('kind' in entry ? entry : entry.spec));
  if (kept.length === raw.length) return action;
  warnOwnerChannel(
    `weasel: a binding override for action "${action.id}" uses the '&' channel, which has no owning tool to resolve to; it is left unbound.`,
    action.id,
  );
  return { ...action, defaultBinding: kept };
}
