/**
 * The actions store contract and the `actions` prop that seeds it. The
 * provider that implements this lives in `ActionsProvider.tsx`; nothing here
 * touches React.
 */
import type { GestureSpec, PhaseSpec } from '@weasel-js/gestures';
import type { Reflection } from '@weasel-js/registry';
import type { BoundGesture } from './binding';
import type { Action } from './action';
import type { ActionTuning } from './tuning';
import type { ActionParamsOf, InvokeParams, KnownActionId } from './actionIds';
import type { ActionParamSchema } from '../../index';
import type { BindingOverrides, ResolvedBindingOverrides } from './bindingOverrides';
import { RESERVED_ID_NAMES, RESERVED_ID_PREFIXES, type PhaseAtom } from '../../tools/routing/routeGrammar';
import type { Dispatcher, UiOngoingControl } from '../dispatcher/dispatcher';
export type { UiOngoingControl } from '../dispatcher/dispatcher';





/** A tuning of the action `Id`, its params typed by `Id`'s `ActionParamSchema` entry. Resolved before its
 *  `ActionTuning` so a params thunk's literals are read against the entry. */
export type ActionTuningOf<Id extends string> =
  Id extends KnownActionId ? ActionTuning<ActionParamSchema[Id]> : ActionTuning;

/**
 * Partial override or full descriptor passed via `<SceneCanvas actions={...}>`.
 * `null` disables a default at this id.
 */
export type ActionEntry = null | Partial<Action> | Action;

/**
 * Shape of the `actions` prop on `<SceneCanvas>`. `null` disables all defaults.
 */
export type ActionsProp = null | Record<string, ActionEntry>;

/**
 * Imperative API exposed by `useActionsRegistry()`.
 */
export interface ActionsRegistry {
  /** Add an action and return its release. Registrants for one id stack,
   *  newest live, so releasing yours uncovers whoever you displaced. Call it
   *  from an effect and release it in that effect's cleanup — registering from
   *  a render body pushes an entry per render and releases none. */
  register(action: Action): () => void;
  /** Drop every registrant of `id`. This is the "this action should not exist"
   *  door, not a release — for that, call what `register` returned. */
  unregister(id: string): void;
  /** Declare `id` not for this scope: it stays registered wherever it was,
   *  but here — and in scopes below — it lists as absent and neither
   *  `trigger` nor `begin` will fire it. Returns a release. This is the
   *  "not for me" door — `unregister` is the "should not exist" one. */
  mute(id: string): () => void;
  /** Tune `id` here and in scopes below: its params and added bindings
   *  apply to whichever descriptor is live for it, registered before the
   *  tuning or after. Returns a release. See {@link ActionTuning}. */
  tune<Id extends string>(id: Id, tuning: ActionTuningOf<Id>): () => void;
  /** The params an invocation of `id` from this scope starts with when it
   *  passes `given`: every tuning's params, `given` laid over them. What a
   *  tool's chrome reads to show what the action it binds will do. */
  paramsOf<Id extends string>(id: Id, given?: Partial<ActionParamsOf<Id>>): Partial<ActionParamsOf<Id>>;
  /** Replace or remove bindings by id, here and in scopes below. Holders
   *  merge: an inner scope's beats an outer one's, and a later one beats an
   *  earlier one in the same scope. Returns a release. See {@link BindingOverrides}. */
  overrideBindings(overrides: BindingOverrides): () => void;
  /** Every override in force from this scope, read into specs. */
  bindingOverrides(): ResolvedBindingOverrides;
  list(): readonly Action[];
  /** Fire an immediate-invoker action by id. The optional `params` arg is
   *  forwarded to `ImmediateInvoker.run` as its second argument — use it for
   *  parametric actions (e.g. `trigger('tool.activate', { toolId: 'rect' })`).
   *  They are typed by the id's `ActionParamSchema` entry, whole; an id the
   *  schema does not name takes none, and one held only at runtime is passed
   *  as `dynamicActionId(id)` to take any.
   *  Returns whether it ran one: `false` for an unknown id, for an action
   *  whose `eligible` rule the `ruleCtx` dep in scope refuses, whose `enabled`
   *  refuses or whose `run` returns `'pass'`, and for an
   *  ongoing-invoker action, which
   *  `trigger` cannot reach (see `begin`). `enabled` is asked at
   *  `params.world`, and with no point when that is absent. */
  trigger<Id extends string>(id: Id, params?: InvokeParams<Id>): boolean;
  /** Show what firing `id` with `params` would do, by its `Action.preview`,
   *  and return what takes it down; calling that twice is harmless. Shows
   *  nothing for an unknown id, one with no preview, and one whose `eligible`
   *  rule or `enabled` refuses, asked as `trigger` asks them. */
  preview<Id extends string>(id: Id, params?: InvokeParams<Id>): () => void;
  /**
   * Subscribe to registry mutations. The callback fires after any
   * `register`/`unregister` that changes the version. Returns an
   * unsubscribe function. Designed for `useSyncExternalStore`-driven
   * surfaces (e.g. `<ActionBar>` in `@weasel-js/ui`) that need to
   * re-render when the action set changes.
   */
  subscribe(listener: () => void): () => void;

  /**
   * Start an ongoing action driven by UI (color picker, opacity slider).
   * Returns a control object with `update(params)` and `end(reason)`.
   *
   * Returns `null` if no dispatcher is wired into this registry, the
   * action is unknown, its `eligible` rule or `enabled` refuses, as for
   * `trigger`, or its invoker is not ongoing.
   *
   * See `Dispatcher.beginUiOngoing` for full semantics including
   * auto-commit when a prior UI handle for the same action is in flight.
   */
  begin<Id extends string>(id: Id, params?: InvokeParams<Id>): UiOngoingControl<InvokeParams<Id>> | null;

  /** Wire a dispatcher into the registry so `begin()` can delegate to it.
   *  Returns a release that takes out only this dispatcher; a `null` wires
   *  nothing. */
  setDispatcher(d: Dispatcher | null): () => void;

  /** Make this registry's scope the one chrome above it reaches, and the one
   *  keys go to: `trigger`, `begin` and `list` on any ancestor then answer from
   *  here. A dispatcher calls it on the pointerdown and wheel that land in its
   *  scope; moving DOM focus alone does not. With `keys: false` the keys stay
   *  where they are, as a dispatcher with its keyboard channel off asks. */
  activate(opts?: { keys?: boolean }): void;

  /** Whether a lookup made from the root of this registry's tree starts here.
   *  A dispatcher with no canvas to press in asks this before handling a
   *  keystroke. */
  isActive(): boolean;

  /** Whether this registry's scope is the one last activated on the page, in
   *  any tree, of those still mounted: the question a canvas's dispatcher asks
   *  before handling a key or a paste that reached the page. No scope holds the
   *  keys before the first activation. */
  holdsKeys(): boolean;

  /** Leave the key order, as the last canvas on this registry unmounts. If this
   *  scope held the keys, they go back to the one activated before it. */
  dropKeys(): void;

  /** The actions registered at this registry's own node, every registrant of an id stacked newest live, none
   *  from the scopes above or below it. A hand-built registry may leave it out. */
  readonly reflection?: Reflection<Action>;

  /** The registry of the scope this one sits in, whose actions this one lists beneath its own; `null` at a root.
   *  A hand-built registry may leave it out. */
  readonly outer?: ActionsRegistry | null;
}

// ─── Registration-time validation ─────────────────────────────────────────

/** Validate that `id` is usable as an action id in the route grammar.
 *  Rejects ids that start with a reserved sigil (would shadow future
 *  grammar extensions) and ids that collide with phase keywords (would
 *  parse as the bare-phase shorthand). Mirrors `defineTool`'s tool-id
 *  validation. */
export function validateActionId(id: string): void {
  if (id.length === 0) {
    throw new Error(`weasel: action id may not be empty`);
  }
  if (RESERVED_ID_PREFIXES.has(id[0]!)) {
    throw new Error(
      `weasel: action id "${id}" starts with reserved sigil "${id[0]}" ` +
      `(reserved set: ${[...RESERVED_ID_PREFIXES].join(' ')})`,
    );
  }
  if (RESERVED_ID_NAMES.has(id)) {
    throw new Error(
      `weasel: action id "${id}" collides with a reserved phase keyword ` +
      `(reserved: ${[...RESERVED_ID_NAMES].join(', ')})`,
    );
  }
}

/** Whether `spec`'s phase names the '&' channel, its owning tool's: an action has none for it to resolve to. A bare
 *  phase reads as that channel. */
export function usesOwnerChannel(spec: GestureSpec): boolean {
  const phase: PhaseSpec | undefined = spec.phase;
  if (phase === undefined) return false;
  const atoms: readonly PhaseAtom[] = Array.isArray(phase) ? phase : [{ channel: '&', phase }];
  return atoms.some((atom) => atom.channel === '&');
}

const specOf = (entry: BoundGesture | GestureSpec | { spec: GestureSpec }): GestureSpec => ('kind' in entry ? entry : entry.spec) as GestureSpec;

/** Throw for a binding of `id`'s that `where` names whose phase uses the '&' channel. */
export function validateActionBindings(id: string, entries: readonly (BoundGesture | GestureSpec | { spec: GestureSpec })[], where: string): void {
  if (!entries.some((entry) => usesOwnerChannel(specOf(entry)))) return;
  throw new Error(
    `weasel: action "${id}" ${where} uses '&' channel ` +
    `which has no owning tool to resolve to. Use a named tool channel ` +
    `(e.g. '[rect:engaged]') or '*' instead, or move this binding to ` +
    `the tool's own Tool.bindings.`,
  );
}

/** Reject any '&'-channel phase atom in an Action's defaultBinding —
 *  actions have no owning tool, so '&' can't resolve. Tool-side bindings
 *  (Tool.bindings) are the right place for '&' atoms. */
export function validateActionDefaultBinding(action: Action): void {
  const gs = action.defaultBinding;
  if (!gs) return;
  validateActionBindings(action.id, Array.isArray(gs) ? gs : [gs as BoundGesture], 'defaultBinding');
}
