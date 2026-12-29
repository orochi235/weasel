/**
 * Applies the `actions` prop overrides on top of whatever is registered, now
 * or later.
 *
 *   actions === null           → mute the canvas's defaults, whenever they
 *                                register; any other action stays live
 *   actions[id] === null       → mute that id
 *   actions[id] = partial      → merge onto the existing descriptor
 *   actions[id] = full (new)   → register alongside defaults
 *
 * The slot key wins over an entry's `id`, which warns once on a mismatch.
 *
 * `null` mutes rather than unregisters: the opt-out belongs to this canvas, so
 * a sibling sharing the registry keeps the action and this canvas's unmount
 * gives it back.
 */
import { useEffect, useRef } from 'react';
import type { ActionsProp } from '@weasel-js/routing';
import { useActionsRegistry } from '@weasel-js/routing/react';
import { useLatest } from '@weasel-js/react';
import { deepEqual, getOwn } from '@weasel-js/registry';
import type { Action, ActionsRegistry } from '@weasel-js/routing';

/**
 * Re-applied whenever the registry changes under the overrides: an action
 * registered after them (a tool's, a contribution's, the viewport's after a
 * config change) would otherwise land over a merge or miss a partial entry
 * naming it.
 */
export function useActionsPropResolver(actions: ActionsProp | undefined, defaults: readonly string[]): void {
  const reg = useActionsRegistry();
  const actionsRef = useLatest(actions);
  const defaultsRef = useLatest(defaults);
  const defaultsKey = defaults.join('\n');
  // Outlives the effect, which an inline `actions` literal re-runs every render.
  const warnedIds = useRef(new Set<string>()).current;
  const built = useRef(new Map<string, Built>()).current;

  useEffect(() => {
    const prop = actionsRef.current;
    if (!reg || !prop) built.clear();
    else for (const slot of built.keys()) if (!getOwn(prop, slot)) built.delete(slot);
    if (!reg) return;
    if (prop === undefined) return;
    const muted = defaultsRef.current;
    let applied: Applied = { releases: [], live: new Map(), bases: new Map(), missing: [] };
    let applying = false;
    const unmatched = createUnmatchedWarning(reg, warnedIds);
    const apply = () => {
      applying = true;
      try {
        release(applied);
        applied = applyActionsProp(reg, prop, muted, warnedIds, built);
        unmatched.ask(applied.missing);
      } finally {
        applying = false;
      }
    };
    apply();
    const off = reg.subscribe(() => {
      unmatched.wait();
      if (!applying && isStale(reg, prop, applied)) apply();
    });
    return () => { off(); unmatched.cancel(); release(applied); };
  }, [reg, actions, actionsRef, defaultsKey, defaultsRef, warnedIds, built]);
}

/** How long the registry has to stay unchanged before a partial entry with nothing to merge onto warns: a
 *  contribution installed once the canvas is ready registers its actions commits after the resolver's first. */
const UNMATCHED_QUIET_MS = 500;

/** Warns of partial entries with no action to merge onto once the registry has gone quiet with them still
 *  missing. Every registry change restarts the wait. */
function createUnmatchedWarning(reg: ActionsRegistry, warnedIds: Set<string>) {
  let pending: readonly string[] = [];
  let timer: ReturnType<typeof setTimeout> | undefined;
  const cancel = () => { if (timer !== undefined) clearTimeout(timer); timer = undefined; };
  const check = () => {
    timer = undefined;
    const listed = new Set(reg.list().map((a) => a.id));
    for (const slotId of pending) {
      if (warnedIds.has(slotId) || listed.has(slotId)) continue;
      warnedIds.add(slotId);
      console.warn(
        `weasel actions resolver: actions["${slotId}"] is a partial Action but no default ` +
        `with this id exists. Pass a complete {label, invoker} descriptor.`,
      );
    }
  };
  const wait = () => {
    cancel();
    if (pending.length > 0) timer = setTimeout(check, UNMATCHED_QUIET_MS);
  };
  return {
    ask(missing: readonly string[]) { pending = missing.filter((id) => !warnedIds.has(id)); wait(); },
    wait,
    cancel,
  };
}

interface Applied {
  releases: Array<() => void>;
  /** The descriptor this resolver put live for each id it registered. */
  live: Map<string, Action>;
  /** For a merge, the descriptor it was built on, where that is registered at this registry's node or a scope above it. */
  bases: Map<string, Action>;
  /** Slots holding a partial entry that found no action to merge onto. */
  missing: string[];
}

/** Each merge a resolver registered, to the descriptor it was built on: another resolver's merge laid over
 *  this one's is this one's registration still holding, not the registry moving under it. */
const builtOn = new WeakMap<Action, Action>();

/** Whether `live` is `mine` or a merge built, directly or through other merges, on `mine`. */
function holdsOver(live: Action, mine: Action): boolean {
  for (let a: Action | undefined = live; a; a = builtOn.get(a)) if (a === mine) return true;
  return false;
}

function release(applied: Applied): void {
  for (const u of applied.releases.splice(0).reverse()) u();
  applied.live.clear();
  applied.bases.clear();
}

/** Whether `action` is registered for `id` at `reg`'s node or a scope above it, live or shadowed. */
function heldAt(reg: ActionsRegistry, id: string, action: Action): boolean {
  for (let r: ActionsRegistry | null | undefined = reg; r; r = r.outer) {
    const entry = r.reflection?.entries().find((e) => e.key === id);
    if (entry !== undefined && (entry.live.value === action || entry.shadowed.some((s) => s.value === action))) return true;
  }
  return false;
}

/** The descriptor registered live for `id` nearest `reg`, as registered: `list()` hands back a
 *  tuned, wrapped copy. A listed action is its own answer where the registry reflects nothing. */
function registeredFor(reg: ActionsRegistry, id: string, listed: Action): Action {
  for (let r: ActionsRegistry | null | undefined = reg; r; r = r.outer) {
    const entry = r.reflection?.entries().find((e) => e.key === id);
    if (entry !== undefined) return entry.live.value;
  }
  return listed;
}

/** Whether the registry moved under the applied overrides: an id they register or merge is neither live as
 *  they left it nor beneath another resolver's merge built on it. */
function isStale(reg: ActionsRegistry, prop: ActionsProp, applied: Applied): boolean {
  // A mute holds its id whoever registers it.
  if (prop === null) return false;
  const listed = reg.list();
  const byId = new Map(listed.map((a) => [a.id, a]));
  for (const [slotId, entry] of Object.entries(prop)) {
    if (entry === null) continue;
    const mine = applied.live.get(slotId);
    const now = byId.get(slotId);
    if (mine ? !now || !holdsOver(registeredFor(reg, slotId, now), mine) : now) return true;
    // A merge built on a sibling's merge, a tool's or an outer scope's descriptor is stale once that one is released.
    const base = applied.bases.get(slotId);
    if (base && !heldAt(reg, slotId, base)) return true;
  }
  return false;
}

/** `base` with what `over` gives laid over it. Giving `variants` takes the place of `base`'s `settings`, and `settings`
 *  that of its `variants`, since an action has only one of the two. */
function overAction(base: Action | undefined, over: Partial<Action>): Partial<Action> {
  const other = over.variants ? { settings: undefined } : over.settings ? { variants: undefined } : {};
  return { ...base, ...over, ...other } as Partial<Action>;
}

/** The descriptor last built for a slot, from its entry laid over `existing`. */
interface Built { existing: Action | undefined; entry: Partial<Action>; action: Action }

/** `entry` for `slotId` laid over `existing` (`overAction`): the descriptor built before while neither has changed, so
 *  an inline literal saying the same thing, applied again each render, leaves the registration as it was. */
function descriptorFor(built: Map<string, Built>, slotId: string, existing: Action | undefined, entry: Partial<Action>): Action {
  const was = built.get(slotId);
  if (was && was.existing === existing && deepEqual(was.entry, entry)) return was.action;
  const action = (!existing && entry.id === slotId ? entry : { ...overAction(existing, entry), id: slotId }) as Action;
  if (existing) builtOn.set(action, existing);
  built.set(slotId, { existing, entry, action });
  return action;
}

function applyActionsProp(
  reg: ActionsRegistry, prop: ActionsProp, defaults: readonly string[], warnedIds: Set<string>, built: Map<string, Built>,
): Applied {
  const releases: Array<() => void> = [];
  const live = new Map<string, Action>();
  const bases = new Map<string, Action>();
  const missing: string[] = [];

  if (prop === null) {
    for (const id of new Set(defaults)) releases.push(reg.mute(id));
    return { releases, live, bases, missing };
  }

  for (const [slotId, entry] of Object.entries(prop)) {
    if (entry === null) {
      releases.push(reg.mute(slotId));
      continue;
    }

    if (entry.id !== undefined && entry.id !== slotId && !warnedIds.has(`mismatch:${slotId}`)) {
      warnedIds.add(`mismatch:${slotId}`);
      console.warn(
        `weasel actions resolver: actions["${slotId}"].id="${entry.id as string}" mismatches the slot key. ` +
        `Ignoring the id field; the action is at id="${slotId}".`,
      );
    }
    // The slot supplies the id, so a descriptor is complete without one.
    const isFull = (e: Partial<Action>): e is Partial<Action> & Pick<Action, 'label' | 'invoker'> =>
      typeof e.label === 'string' && !!e.invoker;
    const listed = reg.list().find((a) => a.id === slotId);
    const existing = listed && registeredFor(reg, slotId, listed);

    if (!existing) {
      if (isFull(entry)) {
        const own = descriptorFor(built, slotId, undefined, entry);
        releases.push(reg.register(own));
        live.set(slotId, own);
      } else {
        built.delete(slotId);
        missing.push(slotId);
      }
      continue;
    }

    const merged = descriptorFor(built, slotId, existing, entry);
    if (heldAt(reg, slotId, existing)) bases.set(slotId, existing);
    // No explicit restore: `register` stacks, so popping `merged` uncovers
    // the descriptor it displaced. Re-registering `existing` here would push
    // a stale snapshot back on top and never take it off again.
    releases.push(reg.register(merged));
    live.set(slotId, merged);
  }
  return { releases, live, bases, missing };
}
