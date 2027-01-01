/**
 * The dispatcher's contract: what a host hands it per input
 * (`DispatcherContext`) and what it answers with (`Dispatcher`).
 * `createDispatcher` in `dispatcher.ts` implements it.
 */
import type { CursorSpec } from '@weasel-js/cursor';
import type { Contribution } from '../../../contributions/types';
import type { RuleCtx } from '../../../eligibility';
import type { Action, ActionSource } from '../../actions/action';
import type { GestureBinding } from '../../actions/binding';
import type { ResolvedBindingOverrides } from '../../actions/bindingOverrides';
import type { KeymapStack, KeymapUnbound } from '../../../keymaps/keymapStack';
import type { DepRegistry } from '../../actions/depNode';
import type { ActionDeps, OngoingHandle } from '../../actions/invoker';
import type { HotkeyHold } from '../../actions/activeToolContext';
import type { Refusal } from '../../actions/refusal';
import type { DispatchRecord, WalkStep } from '../records/dispatchRecord';
import type { DispatchTrace } from '../records/dispatchTrace';
import type { BindingScope, InputEvent } from '../routes/matcher';

/** Everything the dispatcher must consult to route one input event. Rebuilt
 *  per event rather than held, so the dispatcher itself stays stateless apart
 *  from in-flight gestures. */
export interface DispatcherContext {
  /** All registered actions; the dispatcher walks `.defaultBinding` for ambient bindings. */
  actions: ActionSource;
  /** Dep sources keyed by name. */
  depRegistry: DepRegistry;
  /** Active tool's id (from ActiveToolContext); `null` when none is. */
  activeToolId: string | null;
  /** Held-hotkey stack, top of stack last. */
  hotkeyStack: readonly string[];
  /** The holds behind `hotkeyStack`, each with the key down through it: a modifier among them is taken down on every
   *  held entry's bindings. Absent, no hold is known to be on a modifier. */
  hotkeyHolds?: readonly HotkeyHold[];
  /** Every registered entry, tools and ambient contributions alike, by id. */
  entriesById: ReadonlyMap<string, Contribution<unknown>>;
  /** Whether `mod` is Command (`isApplePlatform()`), not Ctrl. */
  apple: boolean;
  /**
   * Thunk returning a fresh `RuleCtx` for the current frame — the routed
   * view's, when the surface hosts several. When it answers, the dispatcher
   * filters matched candidates by their declared `Action.eligible` rule
   * (omitted => always eligible). Absent, or answering `undefined`, applies
   * no eligibility filtering.
   */
  getRuleCtx?: () => RuleCtx | undefined;
  /**
   * The view this input landed in — a view id, or `null` for the surface's
   * own camera. Bindings whose `opts.views` omit it are not live, those naming
   * it outrank the rest, and it reaches the invoker as `InvocationCtx.viewId`
   * and rules as `RuleCtx.viewId`. Absent means the host routes no views, which
   * reads as the root.
   */
  viewId?: string | null;
  /**
   * For a key from the page: whether this surface holds the keys, and whether
   * the pointer is over it. Bindings with `opts.over` are live only while it
   * is, the rest only while it holds them. Absent, every binding is live.
   */
  keyReach?: KeyReach;
  /**
   * Maps a client point to the surface's own pixels, for a host drawn under a
   * CSS transform. `InvocationCtx.drag.screenDelta` is measured through it, so
   * a pan under a scaled ancestor moves with the pointer, and stays as it last was where this answers null. Absent: client pixels.
   */
  toLocal?: (clientX: number, clientY: number) => { x: number; y: number } | null;
  /** The keymaps open on this surface. Absent: none can open. */
  keymaps?: KeymapStack;
  /** Which bindings this pass of an input reaches while a keymap is open:
   *  `'only'` the innermost keymap's, `'none'` everything but it. Absent: both. */
  keymapPass?: 'only' | 'none';
  /** What a key no open keymap binds does, unless the keymap says: the
   *  `gestures.keymapUnbound` kit setting. Default `'modal'`. */
  leaderUnbound?: KeymapUnbound;
  /** The binding overrides in force, read per input, for contribution bindings;
   *  the registry lays them over actions' own. Absent overrides nothing. */
  bindingOverrides?: () => ResolvedBindingOverrides;
  /** Where the dispatcher records how it resolved each input. Absent records nothing. */
  trace?: DispatchTrace;
  /** Hears a `key` input, not a repeat, that went unhandled because the `enabled` of every action it reached
   *  refused it: the first of them, and its answer. */
  refused?: (refusal: Refusal) => void;
}

/** How far `Dispatcher.cancelAll` reaches. */
export interface CancelAllOptions {
  /** Leave the handles UI controls began (`beginUiOngoing`) in flight: an input teardown never sees them end. */
  keepUi?: boolean;
}

/** Which of a surface's key bindings a key from the page reaches. */
export interface KeyReach {
  held: boolean;
  over: boolean;
  /** The key was typed in a text field: only a binding declaring `inFields` hears it. */
  field?: boolean;
}

/**
 * Handle returned by `Dispatcher.beginUiOngoing()` for driving an
 * ongoing invoker from a UI control (color picker, slider).
 *
 *  - `update(params)` rebuilds an `InvocationCtx` with the new params and
 *    calls the handle's `onMove`. Safe to call many times.
 *  - `end(reason)` calls `onEnd(ctx, reason)` once and removes the handle
 *    from the in-flight map. Idempotent — further calls are no-ops.
 *  - `active` is false once the handle has ended, whether through `end` or
 *    by the dispatcher (`cancelAll`, or a later `beginUiOngoing` for the same
 *    action). `update` and `end` do nothing from then on.
 *  - `onEnded(listener)` tells `listener` once the handle has ended, whichever
 *    way it did, before the action's own `onEnd` runs. A handle already ended
 *    tells nothing.
 */
export interface UiOngoingControl<P = Record<string, unknown>> {
  readonly gestureId: string;
  readonly active: boolean;
  update(params?: P): void;
  end(reason: 'commit' | 'cancel'): void;
  onEnded(listener: () => void): void;
}

/** What `Dispatcher.beginUiOngoing` starts: an ongoing action and the deps it runs with. */
export interface UiOngoingStart {
  action: Action;
  deps: ActionDeps;
  /** Params resolved by this admission for the start alone. */
  startParams?: Record<string, unknown> | undefined;
}

/**
 * Successful `Dispatcher.resolveOnly` prediction: the binding + action that
 * would fire if `event` were dispatched for real.
 */
export interface ResolveOnlyResult {
  actionId: string;
  action: Action;
  /** The binding that would fire. */
  binding: GestureBinding;
  scope: BindingScope;
  /** Tool id owning the winning binding; `null` for ambient action bindings. */
  ownerId: string | null;
  /** The params the winning binding would start the action with, resolved now. */
  params?: Record<string, unknown>;
}

/**
 * One candidate from `Dispatcher.resolveAll` — a binding that matched the
 * event, with why it did or didn't get to fire. A binding an exclusive claim
 * on the input barred is no candidate, and has no verdict here.
 *
 * Verdicts:
 *  - `would-fire`  — eligible, `enabled()` passed, and nothing above it fired.
 *    At most one candidate per call carries this, except for a hover, which
 *    runs every binding that matches it: each that would run does.
 *  - `ineligible`  — the action's `eligible` rule evaluated false against the
 *    live `RuleCtx`. `reason` is the rule, serialized.
 *  - `barred`      — the mode excludes the candidate, it already handed the drag off, or building its dependencies threw.
 *  - `disabled`    — `enabled()` returned a disabled reason, carried verbatim.
 *  - `cannot-run`  — `enabled()` passed, but the action's invoker does not run
 *    on this input: `wrong-stage` for a carry stage its timing does not run at,
 *    `misbound` for an ongoing action on a hover, which has no press to own.
 *  - `shadowed`    — outranked, for one of two reasons: something above it
 *    already fired, which by default is reported over its own `eligible`
 *    rule and leaves `enabled()` unasked, or it is a repeat binding of the
 *    action that itself won higher in the list (several bindings may point
 *    at one action, and the dispatcher can retry a variant with different
 *    invocation options after an empty handle). A repeat of an action that was
 *    already judged `ineligible`, `disabled`, or `cannot-run` is NOT shadowed — it inherits
 *    that action's verdict, since that is the reason it doesn't fire.
 */
export interface ResolvedCandidate {
  actionId: string;
  action: Action;
  binding: GestureBinding;
  scope: BindingScope;
  ownerId: string | null;
  /** The tuple from `specificity(binding.spec)`, surfaced so a reader can see
   *  why one candidate outranks another rather than inferring it. */
  specificity: readonly [number, number, number, number];
  verdict:
    | { kind: 'would-fire' }
    | { kind: 'ineligible'; reason: string }
    | Extract<WalkStep, { kind: 'barred' }>
    | { kind: 'disabled'; reason: string }
    | { kind: 'cannot-run'; reason: 'wrong-stage' | 'misbound' }
    | { kind: 'shadowed' };
}

/** Options for {@link Dispatcher.resolveAll}. */
export interface ResolveAllOptions {
  /**
   * Evaluate eligibility and `enabled()` for candidates below the winner
   * instead of short-circuiting them to `shadowed`.
   *
   * Off by default: the default walk's early exit is what keeps
   * `resolveOnly`'s `enabled()` call count identical to a real dispatch, and
   * `enabled()` predicates are only contractually pure — not free.
   *
   * With it on, `shadowed` narrows to its precise meaning: this candidate
   * would have fired, but something above it did.
   */
  evaluateShadowed?: boolean;
}

/**
 * Routes input events to actions.
 *
 * For each event it matches the bindings in scope, drops those a claim bars or
 * eligibility rules out, ranks the rest (a binding naming the routed view, then
 * scope tier: hotkey, active tool, ambient; then specificity), and walks them
 * asking each action's `enabled` gate, invoking the first survivor, or for a hover
 * every one. Ongoing
 * actions — anything that runs across a drag — are kept in flight here and
 * pumped with subsequent moves until the gesture ends.
 */
export interface Dispatcher {
  /**
   * Route an input event through the binding pipeline. Returns `'handled'`
   * when a binding matched and the action invoked successfully (whether it
   * returned ops or not). Returns `'unhandled'` when no binding matched, or the
   * matched action's `enabled()` returned a disabled reason.
   */
  handleInput(event: InputEvent, ctx: DispatcherContext): 'handled' | 'unhandled';

  /**
   * Predict which action `event` would route to WITHOUT invoking it: the
   * first candidate `handleInput`'s walk would fire, or `null` when the event
   * would go unhandled. Pure query: no invoker runs, no in-flight state
   * changes, no trace-log entry. An open keymap routes it as a dispatch
   * would, without closing the keymap or noting the input. `null` too for an
   * event a gesture in flight takes, or one that only ends a gesture: a
   * dispatch asks no binding.
   *
   * Known divergence from a real dispatch: an ongoing invoker that matches
   * but returns an empty handle at `start()` (runtime bail) makes the real
   * dispatch fall through to the next candidate; prediction cannot see that
   * and reports the bailing action. Keep `enabled()` accurate on actions
   * that rely on prediction (hover cursors). Likewise a wheel that a gesture
   * in flight claims through its handle's `onWheel` is predicted as the
   * bindings alone would take it: asking `onWheel` would run it. Prediction also
   * cannot see state changed by `onEnd` when a new finger count replaces a gesture.
   */
  resolveOnly(event: InputEvent, ctx: DispatcherContext): ResolveOnlyResult | null;

  /**
   * Every binding that matches `event` and that no exclusive claim on the
   * input bars, in dispatch precedence order, each with a verdict explaining
   * whether it would fire. Candidates that `resolveOnly`'s walk would filter
   * out are kept here, labeled `ineligible` above the winner and `shadowed`
   * below it unless `evaluateShadowed` is on. A binding an exclusive
   * affordance claim bars never reaches the walk, so it is left out rather
   * than given a verdict; `explain` lists those in its record's `dropped`, filter `'claim'`.
   * Pure query, and it shares `resolveOnly`'s known divergence from a real
   * dispatch. An input an open keymap withholds (a key it swallows, a press
   * kept for the click it binds) lists none, nor does one a gesture in flight
   * takes or one that only ends a gesture.
   *
   * `resolveOnly` is the first `would-fire` entry of this list, and the only one but for a hover.
   *
   * By default everything below the winner is `shadowed` without being asked
   * — see {@link ResolveAllOptions.evaluateShadowed}.
   */
  resolveAll(
    event: InputEvent,
    ctx: DispatcherContext,
    opts?: ResolveAllOptions,
  ): ResolvedCandidate[];

  /**
   * The full {@link DispatchRecord} for `event` — what matched, what each
   * filter dropped, how the rest ranked and why, and the walk — without
   * invoking anything, so `predicted` is true and the winner is `would-fire`.
   * It is the same computation `handleInput` and `resolveAll` run. Costs more
   * than `resolveOnly`: it renders every candidate's routes and rule.
   */
  explain(event: InputEvent, ctx: DispatcherContext, opts?: ResolveAllOptions): DispatchRecord;

  /**
   * Synthesize an end-of-gesture for every in-flight ongoing handle; with `keepUi`, for every one but the handles
   * UI controls began (`beginUiOngoing`).
   */
  cancelAll(reason: 'commit' | 'cancel', opts?: CancelAllOptions): void;

  /**
   * The ongoing handles in flight, keyed by gesture id: `.has(gestureId)` asks whether a gesture is
   * mid-run, and `.values()` walks the handles, as a preview layer does for each one's `previewIds()`
   * and `previewPose(id)`.
   */
  inFlight(): ReadonlyMap<string, OngoingHandle>;

  /**
   * Cursor for the gesture currently in flight, as declared, or `null` when nothing
   * is. Reads `Action.activeCursor` (falling back to `Action.cursor`) off the
   * action whose handle is open — the hover pump applies this instead of its
   * prediction once a gesture starts, which is how `grab` becomes `grabbing`.
   */
  inFlightCursor(): CursorSpec | null;

  /**
   * Subscribe to in-flight state changes. The callback fires after handle
   * start, every `onMove` pump, end, cancel, and cancel-all, and after any
   * other input handled while a gesture is in flight. Input that arrives
   * with nothing in flight and starts nothing does not fire it.
   *
   * Returns an unsubscribe function.
   */
  subscribe(fn: () => void): () => void;

  /**
   * Monotonic counter bumped on exactly the events {@link subscribe} fires
   * on: the snapshot half of the `useSyncExternalStore` contract.
   *
   * A bump does **not** guarantee that anything observable changed (input
   * that matched no binding still counts while a gesture is in flight — see
   * `subscribe`).
   */
  getVersion(): number;

  /**
   * Snapshot of the currently active action.
   *
   * - `kind` — the `OngoingHandle.kind` reported by the in-flight
   *   handle (e.g. `'marquee'`, `'move'`). `null` when no action is
   *   in flight OR the handle didn't declare a kind.
   * - `id` — the dispatcher's internal `gestureId` (`pointer-1`,
   *   `key-held-Space`, …) — the pointer/key channel the action rode
   *   in on. `null` when no action is in flight.
   *
   * When multiple handles are in flight simultaneously (e.g. a key-held
   * action overlapping a pointer action), the most-recently-started
   * handle wins.
   */
  getActiveAction(): { kind: string | null; id: string | null };

  /**
   * Start an ongoing action driven by UI (not a gesture), and register its
   * handle in the in-flight map so `inFlight()` reports it.
   *
   * Returns `null` if `actionId` is unknown, the action's invoker is not
   * ongoing, or `start` returned an empty handle. `null` too when the action
   * was begun again while this was starting it: the later begin keeps the
   * action, and what this one started is ended.
   *
   * If a UI-driven handle for the same `actionId` is already in flight,
   * it is committed (`end('commit')`) before the new one starts.
   *
   * `action` is the descriptor to start, when the caller has already
   * resolved and admitted one; otherwise `getAction` looks `actionId` up.
   * `admit`, when given, is asked after that commit for the action to start and
   * the deps to start it with, in place of `action` and `deps`, so both are read
   * from what the commit left; `null` starts nothing.
   */
  beginUiOngoing(
    actionId: string,
    deps: ActionDeps,
    params?: Record<string, unknown>,
    action?: Action,
    admit?: (committed: boolean) => UiOngoingStart | null,
  ): UiOngoingControl | null;
}
