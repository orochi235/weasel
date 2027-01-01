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
import { handleWith, invokerWithStart } from './handleWith';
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
const RESOLVED = new WeakMap<Record<string, unknown>, ReadonlySet<ActionParams>>();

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

type ObserveParams = (params: Record<string, unknown> | undefined) => void;
const PARAM_READS = new WeakMap<BindingOptions, ObserveParams>();

function observeRead(params: Params, read: ObserveParams): Params {
  if (typeof params !== 'function') {
    read(params);
    return params;
  }
  return () => {
    const value = params();
    read(value);
    return value;
  };
}

/** Observe the params at the invoker boundary, inside any tuning wrapper. */
export function observeInvocationParams(invoker: Invoker, opts: BindingOptions | undefined, read: ObserveParams): BindingOptions {
  const observed = { ...opts };
  if (WRAPS.get(invoker)?.params) PARAM_READS.set(observed, read);
  else observed.params = observeRead(opts?.params, read);
  return observed;
}

function wrapInvoker(invoker: Invoker, list: readonly ActionParams[]): Invoker {
  const tunings = asTunings(list);
  const base = (given: Record<string, unknown> | undefined) => tunedParams(tunings, given);
  const wrapped: Invoker = invoker.timing === 'immediate'
    ? { timing: 'immediate', run: (deps, given) => invoker.run(deps, base(given)) }
    : invokerWithStart(invoker, (ctx, opts) => {
      // Only a UI-driven start carries `ctx.params`, and then each of its updates takes the tuning too.
      const driven = ctx.params !== undefined;
      const params = layered(list, opts?.params);
      const read = opts && PARAM_READS.get(opts);
      const handle = invoker.start(driven ? { ...ctx, params: base(ctx.params) } : ctx, {
        ...opts, params: read ? observeRead(params, read) : params,
      });
      const { onMove } = handle;
      if (!onMove || !driven) return handle;
      return handleWith(handle, {
        onMove: (moveCtx) => onMove.call(handle, { ...moveCtx, params: base(moveCtx.params) }),
      });
      });
  WRAPS.set(wrapped, { inner: invoker, params: list });
  return wrapped;
}

const APPLIED = Symbol('action tunings');
const ORIGINAL_FORM = Symbol('original action form');
type TunedAction = Action & {
  [APPLIED]?: readonly ActionTuning[];
  [ORIGINAL_FORM]?: Action['params'];
};

export function actionTunings(action: Action): readonly ActionTuning[] {
  return (action as TunedAction)[APPLIED] ?? [];
}

function invocationTunings(action: Action): readonly ActionTuning[] {
  const applied = actionTunings(action);
  if (applied.length) return applied;
  for (let invoker = action.invoker; invoker;) {
    const wrapped = WRAPS.get(invoker);
    if (wrapped?.params) return asTunings(wrapped.params);
    invoker = wrapped?.inner;
  }
  return applied;
}

export function hasInvocationTunings(action: Action): boolean {
  return invocationTunings(action).some((tuning) => tuning.params !== undefined);
}

/** The params an action receives, with invocation values over its applied tunings. */
export function invokedParams(action: Action, given?: Record<string, unknown>): Record<string, unknown> {
  return tunedParams(invocationTunings(action), given);
}

/** Resolve once for a gate and its invocation. The wrappers recognize these layers if they see this bag again. */
export function withInvocationSnapshot<T>(
  action: Action, given: Record<string, unknown>, invoke: (params: Record<string, unknown>) => T,
): T {
  return withResolvedParams(action, invokedParams(action, given), invoke);
}

/** Pass a bag already resolved for this invocation through the action's tuning wrappers unchanged. */
export function withResolvedParams<T>(action: Action, params: Record<string, unknown>, invoke: (params: Record<string, unknown>) => T): T {
  const previous = RESOLVED.get(params);
  const layers = invocationTunings(action).flatMap((t) => t.params ? [t.params] : []);
  if (layers.length === 0 || layers.every((layer) => previous?.has(layer))) return invoke(params);
  RESOLVED.set(params, new Set([...(previous ?? []), ...layers]));
  try {
    return invoke(params);
  } finally {
    if (previous) RESOLVED.set(params, previous);
    else RESOLVED.delete(params);
  }
}

function withBindings(
  own: Action['defaultBinding'],
  added: readonly TunedBinding[],
): BoundGesture[] {
  const base: BoundGesture[] = own === undefined ? [] : Array.isArray(own) ? own : [own];
  return [...base, ...(added as readonly BoundGesture[]).filter((b) => !base.includes(b))];
}

const FN_WRAPS = new WeakMap<object, (...args: unknown[]) => unknown>();

function wrapParams<F extends (...args: never[]) => unknown>(fn: F | undefined, tunings: readonly ActionTuning[], at: number): F | undefined {
  if (!fn) return fn;
  const inner = FN_WRAPS.get(fn) ?? fn as unknown as (...args: unknown[]) => unknown;
  const wrapped = function (this: unknown, ...args: unknown[]): unknown {
    const params = tunedParams(tunings, args.at(at) as Record<string, unknown> | undefined);
    args.length = Math.max(args.length, at + 1);
    args.splice(at, 1, params);
    return inner.apply(this, args);
  } as unknown as F;
  FN_WRAPS.set(wrapped, inner);
  return wrapped;
}

function tuneOnce(action: Action, tuning: ActionTuning): Action {
  const bindings = tuning.bindings?.length ? withBindings(action.defaultBinding, tuning.bindings) : null;
  const modifierRoles = tuning.roles && action.modifierRoles ? rebindRoles(action.modifierRoles, tuning.roles) : null;
  if (
    bindings === null && modifierRoles === null
  ) {
    return action;
  }
  return {
    ...action,
    ...(modifierRoles ? { modifierRoles } : {}),
    ...(bindings ? { defaultBinding: bindings } : {}),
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
  let out: Record<string, unknown> | undefined;
  const resolved = given && RESOLVED.get(given);
  if (given && resolved && tunings.every((t) => !t.params || resolved.has(t.params))) return given;
  for (const t of tunings) {
    if (!t.params || resolved?.has(t.params)) continue;
    const next = resolveParams(t.params as Params);
    out = out ? laidOver(out, next) : next;
  }
  return laidOver(out ?? {}, given);
}

type MergedPairs = WeakMap<Record<string, unknown>, WeakMap<Record<string, unknown>, Record<string, unknown>>>;

/** `over` laid on `under`, merging the groups both hold rather than replacing one with the other. */
function laidOver(
  under: Record<string, unknown>, over: Record<string, unknown> | undefined,
  pairs?: MergedPairs,
): Record<string, unknown> {
  if (!over) return { ...under };
  const seen = pairs?.get(under)?.get(over);
  if (seen) return seen;
  const out = { ...under };
  let outputs: WeakMap<Record<string, unknown>, Record<string, unknown>> | undefined;
  for (const key of Object.keys(over)) {
    const was = getOwn(under, key);
    const now = getOwn(over, key);
    if (isPlainObject(was) && isPlainObject(now)) {
      if (!outputs) {
        pairs ??= new WeakMap();
        outputs = pairs.get(under) ?? new WeakMap();
        outputs.set(over, out);
        pairs.set(under, outputs);
      }
      setOwn(out, key, laidOver(was, now, pairs));
    } else {
      setOwn(out, key, now);
    }
  }
  return out;
}

function saveKeep(keep: NonNullable<ActionTuning['keep']>, params: Readonly<Record<string, unknown>>, tuning?: ActionTuning): void {
  try {
    keep.call(tuning, params);
  } catch (err) {
    console.error('weasel last operation: a tuning keeping params threw', err);
  }
}

/** Hand `params` to each of `tunings` that keeps its action's params unbound (`keep` with no `bindKeep`), and say
 *  whether any did. */
export function keepParams(tunings: readonly ActionTuning[], params: Readonly<Record<string, unknown>>): boolean {
  let kept = false;
  for (const t of tunings) {
    if (!t.keep || t.bindKeep) continue;
    kept = true;
    saveKeep(t.keep, params, t);
  }
  return kept;
}

/** The keeps `tunings` bind for a run being held now (`ActionTuning.bindKeep`), as one call handing params to each;
 *  `null` where none binds. */
export function bindKeeps(tunings: readonly ActionTuning[]): ((params: Readonly<Record<string, unknown>>) => void) | null {
  const binding = tunings.filter((t) => t.bindKeep);
  if (binding.length === 0) return null;
  const keeps = binding.map((t) => t.bindKeep!()).filter((k) => k !== null);
  return (params) => { for (const k of keeps) saveKeep(k, params); };
}

/** Whether a tuning among `tunings` keeps its action's params, bound to a run or not. */
export const keepsParams = (tunings: readonly ActionTuning[]): boolean => tunings.some((t) => t.keep || t.bindKeep);

/** `action` with each tuning applied in turn, a later one's params over an
 *  earlier one's. Applying a tuning to a copy it already tuned changes nothing. */
export function tuneAction(action: Action, tunings: readonly ActionTuning[]): Action {
  const prior = actionTunings(action);
  const added = tunings.filter((t) => !prior.includes(t));
  if (added.length === 0) return action;
  const layers = [...prior, ...added];
  const params = layers.flatMap((t) => t.params ? [t.params] : []);
  const out = added.reduce(tuneOnce, action);
  const ownForm = prior.length ? (action as TunedAction)[ORIGINAL_FORM] : action.params;
  let tuningForm: Action['params'];
  const seenForms = new Set<Action['params']>();
  for (const tuning of layers) {
    const { form } = tuning;
    if (!form || seenForms.has(form)) continue;
    seenForms.add(form);
    tuningForm = tuningForm ? formWith(form, tuningForm) : form;
  }
  const form = tuningForm ? formWith(ownForm, tuningForm) : ownForm;
  const enabled = layers.reduce((gate, t) => t.enabled ?? gate, action.enabled);
  const original = action.invoker && WRAPS.get(action.invoker);
  const invoker = original?.params ? original.inner : action.invoker;
  const tuned: TunedAction = {
    ...out,
    [APPLIED]: layers,
    [ORIGINAL_FORM]: ownForm,
    ...(form ? { params: form } : {}),
    ...(invoker && params.length ? { invoker: wrapInvoker(invoker, params) } : {}),
    ...(enabled ? { enabled: params.length ? wrapParams(enabled, layers, 3) : enabled } : {}),
    ...(params.length && typeof out.cursor === 'function' ? { cursor: wrapParams(out.cursor, layers, 0) } : {}),
    ...(params.length && out.preview ? { preview: wrapParams(out.preview, layers, 1) } : {}),
    ...(params.length && out.active ? { active: wrapParams(out.active, layers, 1) } : {}),
  };
  return tuned;
}
