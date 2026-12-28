/**
 * Tuning: what a host changes about an action it did not write — the params
 * every invocation starts from, and bindings added beside the action's own —
 * without restating the descriptor. `ActionsRegistry.tune` holds tunings and
 * applies them to whatever descriptor is live for the id.
 */
import type { GestureSpec } from '@weasel-js/gestures';
import type { Action } from './action';
import type { BoundGesture } from './binding';
import { resolveParams, type BindingOptions, type Invoker } from './invoker';
import { rebindRoles, type RoleRebinds } from './modifierRoles';
import { formWith } from './tunedForm';
import { handleWith } from './handleWith';
import { getOwn, isPlainObject, setOwn } from '@weasel-js/registry';

/** An action's params, or a thunk read each time the action asks for them. */
export type ActionParams<P = Record<string, unknown>> = Partial<P> | (() => Partial<P>);

/** A binding added for an action: a gesture alone, or a gesture with the
 *  options it passes — the {@link BoundGesture} shape, its params typed. */
export type TunedBinding<P = Record<string, unknown>> =
  | GestureSpec
  | { spec: GestureSpec; opts?: Omit<BindingOptions, 'params'> & { params?: ActionParams<P> } };

/** What a host changes about one action. */
export interface ActionTuning<P = Record<string, unknown>> {
  /** Params every invocation starts from. What a binding or a `trigger` call
   *  passes is laid over them, so these fill in what it leaves out. A thunk is
   *  read on every call, and an ongoing action resolving its `opts.params`
   *  mid-gesture sees the value as it is then. */
  params?: ActionParams<P>;
  /** Its params lie under every other tuning's, the last-operation panel's included: the values an action reads
   *  where nothing more particular sets one, as a tool's options give their defaults. */
  under?: boolean;
  /** Asked in place of the action's own `enabled`, for a host that knows more than the action of when it applies. What
   *  an invocation passes reaches it as an argument and changes nothing else it reads. */
  enabled?: Action['enabled'];
  /** Bindings added after the action's own `defaultBinding`. */
  bindings?: readonly TunedBinding<P>[];
  /** Keys for some of the action's `modifierRoles`, by role id. A binding's
   *  own `opts.roles` is laid over these. */
  roles?: RoleRebinds;
  /** Told the params the last-operation panel just set for the action, which hold for the rest of the session:
   *  only the leaves that change set, nested, not every value the rerun took.
   *  A tuning whose `params` thunk reads a host's store writes the ones it supplies back there, so the store, and
   *  whatever draws it, says what the next run will use rather than overriding it. An action with such a tuning
   *  keeps no session params of its own. */
  keep?(params: Readonly<Record<string, unknown>>): void;
  /** Called as the last-operation panel takes a run to hold: the `keep` that run's later panel changes go to, bound
   *  to what this tuning answered for that run (a tool's options keep to the tool whose options the run's form
   *  showed), or `null` to keep nothing of it. It takes the place of `keep` for that run, so a later run, or this
   *  tuning being replaced, cannot move where a change to the held one lands. An action with such a tuning keeps no
   *  session params of its own, as one with `keep` does. */
  bindKeep?(): ((params: Readonly<Record<string, unknown>>) => void) | null;
  /** The params this tuning supplies, as a form the last-operation panel draws beside the action's own `params`
   *  (an action's leaf of the same key wins), so a run's tuned values can be changed after it as its own can. A
   *  function answers it for one run from the params that run resolved, or `null` when this tuning set none of
   *  them, as a tool's options answer only while their tool is the live one. An action given a form this way is
   *  kept as the last operation as one declaring `params` is. */
  form?: Action['params'];
}

type Params = BindingOptions['params'];

/** Each wrapped invoker's inner one, and the params of every tuning it applies, in order: none for a wrapper that
 *  adds none. A tuning wrapper's inner invoker is never another tuning wrapper. */
const WRAPS = new WeakMap<Invoker, { inner: Invoker; params?: readonly ActionParams[] }>();
const RESOLVED_LAYERS = new WeakMap<Record<string, unknown>, ReadonlySet<ActionParams>>();

/** Record that `outer` runs `inner` and adds no params, so {@link invokedParams} reads through it to the tunings
 *  `inner` carries. */
export function runsInvoker(outer: Invoker, inner: Invoker): Invoker {
  WRAPS.set(outer, { inner });
  return outer;
}

const asTunings = (list: readonly ActionParams[]): ActionTuning[] => list.map((params) => ({ params }));

function layered(under: readonly ActionParams[], over: Params): Params {
  const tunings = asTunings(under);
  if (!under.some((p) => typeof p === 'function') && typeof over !== 'function') return tunedParams(tunings, over);
  return () => tunedParams(tunings, resolveParams(over));
}

/** What a tuning wrapper with `params` laid over `wrapped`'s should wrap and apply, folding one tuning wrapper
 *  into the next so the params resolve in one pass, as {@link tunedParams} folds them; `null` when `params` is
 *  already the latest `wrapped` applies. */
function layersOver<T extends object>(wrapped: T, params: ActionParams, recordOf: (w: T) => { inner: T; params?: readonly ActionParams[] } | undefined): { inner: T; list: ActionParams[] } | null {
  const rec = recordOf(wrapped);
  const tuned = rec?.params;
  if (!rec || !tuned) return { inner: wrapped, list: [params] };
  if (tuned.at(-1) === params) return null;
  return { inner: rec.inner, list: [...tuned, params] };
}

function wrapInvoker(outer: Invoker, params: ActionParams): Invoker {
  const layers = layersOver(outer, params, (w) => WRAPS.get(w));
  if (!layers) return outer;
  const { inner: invoker, list } = layers;
  const tunings = asTunings(list);
  const base = (given: Record<string, unknown> | undefined) => tunedParams(tunings, given);
  const wrapped: Invoker = invoker.timing === 'immediate'
    ? { timing: 'immediate', run: (deps, given) => invoker.run(deps, base(given)) }
    : {
        ...invoker,
        start: (ctx, opts) => {
          // Only a UI-driven start carries `ctx.params`, and then each of its updates takes the tuning too.
          const driven = ctx.params !== undefined;
          const handle = invoker.start(driven ? { ...ctx, params: base(ctx.params) } : ctx, { ...opts, params: layered(list, opts?.params) });
          const { onMove } = handle;
          if (!onMove || !driven) return handle;
          return handleWith(handle, {
            onMove: (moveCtx) => onMove.call(handle, { ...moveCtx, params: base(moveCtx.params) }),
          });
        },
      };
  WRAPS.set(wrapped, { inner: invoker, params: list });
  return wrapped;
}

/** The params `action`'s invoker runs with when a binding passes `given`: each tuning wrapped around it, a later
 *  one's over an earlier one's, and `given` over them all, as the wrapped `run` and `start` layer them. An action
 *  with no invoker, which can still show a preview, is read by the tunings wrapped around its `enabled`. */
export function invokedParams(action: Pick<Action, 'invoker' | 'enabled'>, given?: Record<string, unknown>): Record<string, unknown> {
  return tunedParams(invocationTunings(action), given);
}

function invocationTunings(action: Pick<Action, 'invoker' | 'enabled'>): ActionTuning[] {
  const tunings: ActionTuning[] = [];
  for (let w = action.invoker, rec = w && WRAPS.get(w); rec; w = rec.inner, rec = WRAPS.get(w)) {
    if (rec.params) tunings.unshift(...asTunings(rec.params));
  }
  if (!action.invoker && action.enabled) tunings.push(...asTunings(FN_WRAPS.get(action.enabled)?.params ?? []));
  return tunings;
}

/** Resolve once for a gate and its invocation. The wrappers recognize these layers if they see this bag again. */
export function withInvocationSnapshot<T>(
  action: Action, given: Record<string, unknown>, invoke: (params: Record<string, unknown>) => T,
): T {
  const tunings = invocationTunings(action);
  const resolved = tunedParams(tunings, given);
  if (tunings.length) RESOLVED_LAYERS.set(resolved, new Set(tunings.flatMap(({ params }) => params ? [params] : [])));
  try {
    return invoke(resolved);
  } finally {
    RESOLVED_LAYERS.delete(resolved);
  }
}

function withBindings(
  own: Action['defaultBinding'],
  added: readonly TunedBinding[],
): BoundGesture[] {
  const base: BoundGesture[] = own === undefined ? [] : Array.isArray(own) ? own : [own];
  return [...base, ...(added as readonly BoundGesture[]).filter((b) => !base.includes(b))];
}

const FN_WRAPS = new WeakMap<object, { inner: unknown; params: readonly ActionParams[] }>();

/** `fn` handed the tuning's params under the ones it is called with, in argument `at`, as `run` is, a tuning wrapper
 *  folded into the next as {@link wrapInvoker} folds them. Wrapping a function whose latest tuning has these params
 *  returns it as it is. */
function wrapParams<F extends (...args: never[]) => unknown>(fn: F | undefined, params: ActionParams, at: number): F | undefined {
  if (typeof fn !== 'function') return fn;
  const layers = layersOver<object>(fn, params, (w) => FN_WRAPS.get(w) as { inner: object; params: readonly ActionParams[] } | undefined);
  if (!layers) return fn;
  const inner = layers.inner as (...a: unknown[]) => unknown;
  const tunings = asTunings(layers.list);
  const wrapped = function (this: unknown, ...args: unknown[]): unknown {
    const given = [...args];
    given[at] = tunedParams(tunings, given[at] as Record<string, unknown> | undefined);
    return inner.apply(this, given);
  } as unknown as F;
  FN_WRAPS.set(wrapped, { inner, params: layers.list });
  return wrapped;
}

function tuneOnce(action: Action, tuning: ActionTuning): Action {
  const invoker = tuning.params && action.invoker ? wrapInvoker(action.invoker, tuning.params) : action.invoker;
  const p = tuning.params;
  const cursor = p && typeof action.cursor === 'function' ? wrapParams(action.cursor, p, 0) : action.cursor;
  const preview = p ? wrapParams(action.preview, p, 1) : action.preview;
  const asked = tuning.enabled ?? action.enabled;
  const enabled = p ? wrapParams(asked, p, 3) : asked;
  const active = p ? wrapParams(action.active, p, 1) : action.active;
  const bindings = tuning.bindings?.length ? withBindings(action.defaultBinding, tuning.bindings) : null;
  const modifierRoles = tuning.roles && action.modifierRoles ? rebindRoles(action.modifierRoles, tuning.roles) : null;
  const form = tuning.form ? formWith(action.params, tuning.form) : action.params;
  if (
    invoker === action.invoker && cursor === action.cursor && preview === action.preview &&
    enabled === action.enabled && active === action.active && bindings === null && modifierRoles === null &&
    form === action.params
  ) {
    return action;
  }
  return {
    ...action,
    ...(modifierRoles ? { modifierRoles } : {}),
    ...(invoker ? { invoker } : {}),
    ...(cursor ? { cursor } : {}),
    ...(preview ? { preview } : {}),
    ...(enabled ? { enabled } : {}),
    ...(active ? { active } : {}),
    ...(bindings ? { defaultBinding: bindings } : {}),
    ...(form ? { params: form } : {}),
  };
}

/** `tunings` in the order they apply, those marked `under` first: a later tuning's params are laid over an earlier
 *  one's. */
export function underFirst(tunings: readonly ActionTuning[]): ActionTuning[] {
  return [...tunings.filter((t) => t.under), ...tunings.filter((t) => !t.under)];
}

/** The params an invocation passing `given` starts with under `tunings`:
 *  each tuning's params over the one before, and `given` over them all, a group (a plain object) by its leaves. */
export function tunedParams(
  tunings: readonly ActionTuning[],
  given?: Record<string, unknown>,
): Record<string, unknown> {
  let out: Record<string, unknown> = {};
  const resolved = given && tunings.length ? RESOLVED_LAYERS.get(given) : undefined;
  for (const t of tunings) {
    if (!t.params || resolved?.has(t.params)) continue;
    out = laidOver(out, resolveParams(t.params as Params));
  }
  return laidOver(out, given);
}

/** `over` laid on `under`, merging the groups both hold rather than replacing one with the other. */
function laidOver(under: Record<string, unknown>, over: Record<string, unknown> | undefined): Record<string, unknown> {
  if (!over) return { ...under };
  const out = { ...under };
  for (const key of Object.keys(over)) {
    const was = getOwn(under, key);
    const now = over[key];
    setOwn(out, key, isPlainObject(was) && isPlainObject(now) ? laidOver(was, now) : now);
  }
  return out;
}

/** Hand `params` to each of `tunings` that keeps its action's params unbound (`keep` with no `bindKeep`), and say
 *  whether any did. */
export function keepParams(tunings: readonly ActionTuning[], params: Readonly<Record<string, unknown>>): boolean {
  let kept = false;
  for (const t of tunings) {
    if (!t.keep || t.bindKeep) continue;
    t.keep(params);
    kept = true;
  }
  return kept;
}

/** The keeps `tunings` bind for a run being held now (`ActionTuning.bindKeep`), as one call handing params to each;
 *  `null` where none binds. */
export function bindKeeps(tunings: readonly ActionTuning[]): ((params: Readonly<Record<string, unknown>>) => void) | null {
  const binding = tunings.filter((t) => t.bindKeep);
  if (binding.length === 0) return null;
  const keeps = binding.map((t) => t.bindKeep!()).filter((k) => k !== null);
  return (params) => { for (const k of keeps) k(params); };
}

/** Whether a tuning among `tunings` keeps its action's params, bound to a run or not. */
export const keepsParams = (tunings: readonly ActionTuning[]): boolean => tunings.some((t) => t.keep || t.bindKeep);

/** `action` with each tuning applied in turn, a later one's params over an
 *  earlier one's. Applying a tuning to a copy it already tuned changes nothing. */
export function tuneAction(action: Action, tunings: readonly ActionTuning[]): Action {
  let out = action;
  for (const t of tunings) out = tuneOnce(out, t);
  return out;
}
