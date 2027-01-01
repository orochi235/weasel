/**
 * The last operation: the latest run of an action that declares `params` and
 * committed one history entry, kept so its params can be changed after the
 * fact. A change undoes that entry and runs the action again in its place: an
 * immediate action is run again with the params it was handed, and a gesture
 * is replayed by its handle (`OngoingHandle.replay`).
 */
import type { History } from '@weasel-js/history';
import { nestPrefValues, type PrefGroup } from '@weasel-js/prefs-schema';
import { createEmitter, createWarnOnce, isDev, setOwn } from '@weasel-js/registry';
import type { Action, Carried } from './action';
import { resolveParams, type ImmediateInvoker, type OngoingHandle, type OngoingInvoker } from './invoker';
import { actionTunings, invokedParams, observeInvocationParams, runsInvoker, tunedParams, withResolvedParams, type ActionTuning } from './tuning';
import { immediateOrigin, originOf, type InvocationOrigin, type PressScope } from './pressScope';
import { handleWith, invokerWithStart } from './handleWith';
import { editStackOf, retireReplaced, soleEntry, watchEntry, watchReplayJournals, type EditStack } from './lastOperationStack';
import { formValueAt, formValues, leavesOf, withValues } from './lastOperationValues';

/** One operation that can still be adjusted. */
export interface LastOperation {
  id: string;
  /** Identifies one run, including all adjustments to it. */
  runId?: number;
  /** What a panel titles it: the form's name, else the action's label. */
  label: string;
  /** The action's `params` form. */
  schema: PrefGroup;
  /** What it ran with, one value per leaf of `schema`, by the leaf's path. */
  values: Readonly<Record<string, unknown>>;
}

/** The last operation of one actions tree, and the two things to do with it. */
export interface LastOperationStore {
  /** The operation, or `null` once anything else reached the history, or it was dismissed. */
  get(): LastOperation | null;
  subscribe(listener: () => void): () => void;
  /**
   * Undo the operation's entry, put back the selection it ran on, and run it again with `patch` laid over its
   * values (a gesture is replayed by its handle), keeping the entry that makes in place of the old one: the
   * history, or the journal open on it, still holds one entry for it. Each tuning that keeps the action's params
   * is handed the leaves `patch` sets, nested (`ActionTuning.keep`), so a value the panel did not touch is not
   * written over a newer one; for an action none keeps, the merged values become its params for the rest of the
   * session, over the tunings marked `under` and under every other. Returns whether it ran.
   */
  adjust(patch: Readonly<Record<string, unknown>>): boolean;
  /** Forget the operation; the scene and the history stay as they are. */
  dismiss(): void;
}

/** Every selection a host holds, captured: calling what `take` returns puts all of it back. */
export interface SelectionSnapshotDep {
  take(): () => void;
}

/** Where a gesture was offered, as the dispatcher's `enabled` gate read it at the press. */
export interface GestureWhere {
  at: { x: number; y: number } | undefined;
  carried: Carried | undefined;
  viewId: string | null | undefined;
  /** The scope of the view it was offered in, asked again when the operation reruns. */
  scope?: PressScope | undefined;
}

/** What the store reads from the scope an operation ran in. */
export interface LastOperationHost {
  history(origin?: InvocationOrigin): History | null;
  takeSelection(origin?: InvocationOrigin): (() => void) | null;
  /** The params a run of `id` handed `given` starts with: every tuning's, `given` laid over them. */
  paramsOf(id: string, given: Record<string, unknown> | undefined): Record<string, unknown>;
  /** Run the action live for `id` here with `params`, as `trigger` would, and say whether it ran: false when none
   *  is registered, its `eligible` rule or `enabled` refuses, or it passes. */
  rerun(id: string, params: Record<string, unknown>, origin?: InvocationOrigin): boolean;
  /** Whether the action live for `id` here would run with `params`: one is registered, and neither its `eligible`
   *  rule nor `enabled` refuses, asked at `where` a gesture was offered, else at the point `params` carry. */
  admits(id: string, params: Record<string, unknown>, where?: GestureWhere): boolean;
  /** The descriptor live for `id` here as it was registered, whose identity is its registration: a tuning leaves it,
   *  and an action registered in its place is another. */
  registered(id: string): Action | undefined;
  /** Hand `params`, which a panel change made `id`'s for the session, to each tuning of `id` that keeps them unbound
   *  to a run, and say whether any did. */
  keep(id: string, params: Readonly<Record<string, unknown>>, tunings?: readonly ActionTuning[]): boolean;
  /** The keeps `id`'s tunings bind for the run being held now (`ActionTuning.bindKeep`), as one call; `null` where
   *  none binds. */
  bindKeep(id: string, tunings?: readonly ActionTuning[]): ((params: Readonly<Record<string, unknown>>) => void) | null;
}

/** Keep panel changes through the tunings that supplied the held operation. */
function keepOf(host: LastOperationHost, action: Action): (values: Readonly<Record<string, unknown>>) => boolean {
  const tunings = actionTunings(action);
  const bound = host.bindKeep(action.id, tunings);
  return (values) => {
    bound?.(values);
    return host.keep(action.id, values, tunings) || bound !== null;
  };
}

interface Held {
  op: LastOperation;
  entry: number | null;
  version: number;
  historyVersion: number;
  /** The stack the operation's entry is on. */
  stack: EditStack;
  /** The history that stack belongs to, any change on which ends the operation. */
  history: History;
  restore: (() => void) | null;
  /** The selection as it stands, to put back when a rerun cannot run. */
  takeSelection: () => (() => void) | null;
  /** Run the operation again with `values`, laid over what its first run was handed beyond them, such as the
   *  point a binding carried. False when it could not run. */
  rerun: (values: Record<string, unknown>) => boolean;
  /** Hand the params `values` make to the tunings that keep the action's params, and say whether any did. */
  keep: (values: Readonly<Record<string, unknown>>) => boolean;
  /** The scope it ran in, whose leaving ends it. */
  host: LastOperationHost;
  origin?: InvocationOrigin | undefined;
  unobserve: () => void;
}

/** The leaves of the form `values` covers that `patch` sets, as `patch` sets them: what a panel change changed,
 *  rather than every value the rerun took. */
function patchedLeaves(patch: Readonly<Record<string, unknown>>, values: Readonly<Record<string, unknown>>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [path, value] of Object.entries(patch)) if (Object.hasOwn(values, path)) setOwn(out, path, value);
  return out;
}

function stillAdjustable(held: Omit<Held, 'unobserve'>): boolean {
  const { stack, history, entry } = held;
  return editStackOf(history) === stack
    && (stack === history || history.getVersion() === held.historyVersion)
    && (entry === null ? stack.getVersion() === held.version : stack.entries().undo.at(-1)?.id === entry);
}

let nextRunId = 0;
const warnMissingReplay = createWarnOnce();

/** The store one actions tree keeps at its root. `onSession` is told when an action's session params change. */
export class LastOperationKeeper implements LastOperationStore {
  private held: Held | null = null;
  private busy = false;
  private adjusting = false;
  private readonly listeners = createEmitter();
  private readonly session = new Map<string, ActionTuning>();

  constructor(private readonly onSession: () => void) {}

  readonly get = (): LastOperation | null => this.held?.op ?? null;

  readonly subscribe = (listener: () => void): (() => void) => this.listeners.subscribe(listener);

  readonly dismiss = (): void => {
    const held = this.held;
    if (!held) return;
    this.held = null;
    held.unobserve();
    this.listeners.emit();
  };

  /** Forget an operation owned by the tool leaving one of these dispatchers. */
  readonly toolLeft = (ownerId: string, dispatchers: Iterable<object>): void => {
    const origin = this.held?.origin;
    if (origin?.ownerId !== ownerId || !origin.dispatcher) return;
    for (const dispatcher of dispatchers) {
      if (dispatcher !== origin.dispatcher) continue;
      this.dismiss();
      return;
    }
  };

  /** The scope `host` reads unmounted: forget an operation that ran in it. */
  hostLeft(host: LastOperationHost): void {
    if (this.held?.host === host) this.dismiss();
  }

  readonly adjust = (patch: Readonly<Record<string, unknown>>): boolean => {
    if (this.busy || this.adjusting || !this.held) return false;
    this.adjusting = true;
    let updated: Held | null;
    try {
      updated = this.adjustHeld(this.held, patch);
    } finally {
      this.adjusting = false;
    }
    if (updated && this.held === updated) this.listeners.emit();
    return updated !== null;
  };

  private adjustHeld(held: Held, patch: Readonly<Record<string, unknown>>): Held | null {
    const { stack } = held;
    // The scope may have been handed another history since, whose entries the held one's undo would not reach.
    const moved = held.host.history(held.origin) !== held.history;
    if (moved || !stillAdjustable(held)) {
      this.dismiss();
      return null;
    }
    const merged = { ...held.op.values, ...patch };
    const values = formValues(held.op.schema, (path) => formValueAt(merged, path));
    this.busy = true;
    let clean = true;
    let ran = true;
    let releaseBranches: (() => void) | undefined;
    try {
      const undid = held.entry !== null;
      if (undid && stack === held.history) releaseBranches = held.history.deferBranchLimit?.();
      const back = held.restore ? held.takeSelection() : null;
      if (undid) stack.undo();
      const journals = watchReplayJournals(held.history, stack);
      const watched = soleEntry(stack, () => {
        try {
          held.restore?.();
          ran = held.rerun(values);
        } catch (err) {
          ran = false;
          console.error(`weasel last operation: rerunning "${held.op.id}" threw`, err);
        } finally {
          journals.stop();
        }
      });
      // An action gone, refusing or throwing since leaves the operation as it was, not undone with nothing in its
      // place. A throw after it committed something leaves that, as no redo can bring the operation back over it.
      if (!ran) {
        if (journals.cancel() && watched.entry === null && watched.clean) {
          if (undid) stack.redo();
          back?.();
        }
      } else {
        const replaced = held.entry;
        ({ entry: held.entry, clean } = watched);
        if (replaced !== null) retireReplaced(stack, held.history, replaced, watched);
        held.version = stack.getVersion();
        held.historyVersion = held.history.getVersion();
      }
    } finally {
      try { releaseBranches?.(); } finally { this.busy = false; }
    }
    if (!ran) {
      this.dismiss();
      return null;
    }
    held.op = { ...held.op, values };
    // The edit has landed by now: a tuning failing to store its values must not keep the panel from hearing of it.
    let kept = true;
    try {
      kept = held.keep(nestPrefValues(patchedLeaves(patch, values)));
    } catch (err) {
      console.error(`weasel last operation: a tuning keeping the params of "${held.op.id}" threw`, err);
    }
    if (!kept) this.remember(held.op.id, values);
    // More than one entry: the next adjustment could undo only one of them.
    if (!clean) this.dismiss();
    return held;
  }

  /** The tuning holding `id`'s session params, laid under every other; `null` before it has any. */
  sessionTuning(id: string): ActionTuning | null {
    return this.session.get(id) ?? null;
  }

  /** `action` with its run kept as the last operation when it commits one entry: an immediate action declaring
   *  `params`, or an ongoing one declaring them whose gesture's handle can `replay`, and in either case only a
   *  run its `params` answers a form for. Any other action comes back as it is. */
  wrap(action: Action, host: LastOperationHost): Action {
    const { params: form, invoker } = action;
    if (!form || !invoker) return action;
    const schemaOf = typeof form === 'function' ? form : () => form;
    if (invoker.timing === 'ongoing') {
      if (!invoker.replays) {
        if (!isDev()) return action;
        const start: OngoingInvoker['start'] = (ctx, opts) => {
          const handle = invoker.start(ctx, opts);
          if (handle.replay) warnMissingReplay(`weasel last operation: "${action.id}" returned replay without declaring replays: true`, action.id);
          return handle;
        };
        return { ...action, invoker: runsInvoker(invokerWithStart(invoker, start), invoker) };
      }
      return { ...action, invoker: runsInvoker(this.ongoing(action, schemaOf, invoker, host), invoker) };
    }
    const run: ImmediateInvoker['run'] = (deps, given) => {
      const origin = immediateOrigin(deps);
      const history = this.busy ? null : host.history(origin);
      if (!history) return invoker.run(deps, given);
      const resolved = invokedParams(action, given);
      const schema = schemaOf(resolved);
      if (!schema) return withResolvedParams(action, resolved, (params) => invoker.run(deps, params));
      const restore = host.takeSelection(origin);
      const values = formValues(schema, leavesOf(resolved));
      const read = this.atRelease(host, action, () => resolved);
      if (!read) return withResolvedParams(action, resolved, (params) => invoker.run(deps, params));
      const { keep } = read;
      const stack = editStackOf(history);
      const { out, entry } = soleEntry(stack, () => withResolvedParams(action, resolved, (params) => invoker.run(deps, params)));
      if (entry !== null && out !== 'pass') {
        const op = { id: action.id, label: schema.name || action.label, schema, values };
        const rerun = (v: Record<string, unknown>) => host.rerun(action.id, withValues(resolved, v), origin);
        this.hold({ op, entry, stack, history, restore, takeSelection: () => host.takeSelection(origin), keep, rerun, host, origin });
      }
      return out;
    };
    return { ...action, invoker: runsInvoker({ timing: 'immediate', run }, invoker) };
  }

  /** The params a gesture's commit is about to read, and the keep bound for them: read ahead of it, since a commit may
   *  move what the thunks answer on to the next run's. `null` where a thunk throws, so the gesture still ends. */
  private atRelease(host: LastOperationHost, action: Action, given: () => Record<string, unknown> | undefined): { params: Record<string, unknown>; keep: Held['keep'] } | null {
    try {
      return { params: given() ?? {}, keep: keepOf(host, action) };
    } catch (err) {
      console.error(`weasel last operation: reading the params of "${action.id}" threw`, err);
      return null;
    }
  }

  /** `invoker` with each gesture whose handle can `replay` kept as the last operation when its commit leaves
   *  one entry. The selection is taken at the press, and the params follow the gesture’s reads. */
  private ongoing(action: Action, schemaOf: (params: Readonly<Record<string, unknown>>) => PrefGroup | null, invoker: OngoingInvoker, host: LastOperationHost): OngoingInvoker {
    const { id, label } = action;
    const start: OngoingInvoker['start'] = (ctx, opts) => {
      const origin = originOf(ctx);
      const history = this.busy ? null : host.history(origin);
      const restore = history ? host.takeSelection(origin) : null;
      const registered = history ? host.registered(id) : undefined;
      // Read before `start`, which may open a journal of its own that lands on this stack as one entry.
      const stack = history ? editStackOf(history) : null;
      const watch = stack ? watchEntry(stack) : null;
      const within = <T>(run: () => T): T => watch ? watch.within(run) : run();
      const uiDriven = ctx.params !== undefined;
      let observed: { params: Record<string, unknown> | undefined } | undefined;
      let recording = true;
      let releaseVersion: number | undefined;
      const startOpts = !uiDriven && watch ? observeInvocationParams(invoker, opts, (params) => {
        if (recording && (releaseVersion === undefined || stack?.getVersion() === releaseVersion)) observed = { params };
      }) : opts;
      let driven: Record<string, unknown> | undefined;
      let handle: OngoingHandle;
      try {
        driven = uiDriven ? invokedParams(action, ctx.params) : undefined;
        handle = within(() => driven
          ? withResolvedParams(action, driven, (params) => invoker.start({ ...ctx, params }, opts))
          : invoker.start(ctx, startOpts));
      } catch (err) {
        watch?.stop();
        throw err;
      }
      const { onMove, onWheel, onEnd, replay } = handle;
      if (!history || !stack || !watch || !onEnd || !replay) {
        recording = false;
        watch?.stop();
        return handle;
      }
      // A control's edit was offered with no point; its rerun is asked at the point its params carry, as `begin` asks.
      const where: GestureWhere | undefined = uiDriven ? undefined : origin ?? {
        at: ctx.gatePoint, viewId: ctx.viewId, carried: ctx.carry ? { items: [], carry: ctx.carry } : undefined,
      };
      const moved: OngoingHandle['onMove'] = (moveCtx) => {
        if (!uiDriven) return within(() => onMove?.call(handle, moveCtx));
        const next = invokedParams(action, moveCtx.params);
        const result = within(() => withResolvedParams(action, next, (params) => onMove?.call(handle, { ...moveCtx, params })));
        driven = next;
        return result;
      };
      const ended: OngoingHandle['onEnd'] = (endCtx, reason) => {
        // A UI-driven edit's last update replaced its params whole; a gesture runs on what its binding passed.
        releaseVersion = stack.getVersion();
        const read = reason === 'commit' ? this.atRelease(host, action, () =>
          uiDriven ? driven : observed ? observed.params : invokedParams(action, resolveParams(opts?.params))) : null;
        let entry: number | null = null;
        try {
          within(() => onEnd.call(handle, endCtx, reason));
        } finally {
          recording = false;
          entry = watch.stop().entry;
        }
        if (!read || entry === null) return;
        const { keep } = read;
        const params = uiDriven || !observed ? read.params : observed.params ?? {};
        const resolved = tunedParams([{ params }], handle.params?.());
        const schema = schemaOf(resolved);
        if (!schema) return;
        const values = formValues(schema, leavesOf(resolved));
        const op = { id, label: schema.name || label, schema, values };
        const rerun = (v: Record<string, unknown>) => {
          const again = withValues(resolved, v);
          // An action registered under the id since answers for its own runs, not for this handle's.
          if (host.registered(id) !== registered || !host.admits(id, again, where)) return false;
          // A replay that committed nothing leaves the operation as it was, as a refusing action does.
          return replay.call(handle, again) !== false;
        };
        this.hold({ op, entry, stack, history, restore, takeSelection: () => host.takeSelection(origin), keep, rerun, host, origin });
      };
      const wheeled: OngoingHandle['onWheel'] = (wheelCtx) => within(() => onWheel?.call(handle, wheelCtx));
      return handleWith(handle, { onMove: moved, onWheel: wheeled, onEnd: ended });
    };
    return invokerWithStart(invoker, start);
  }

  private hold(run: Omit<Held, 'unobserve' | 'version' | 'historyVersion'>): void {
    const held = { ...run, version: run.stack.getVersion(), historyVersion: run.history.getVersion() };
    if (!stillAdjustable(held)) return;
    this.held?.unobserve();
    const ended = () => {
      if (!this.busy && this.held && !stillAdjustable(this.held)) this.dismiss();
    };
    const offs = [held.stack.observe(ended)];
    const journalChanged = ended;
    const offHistoryJournal = held.history.observeJournal?.(journalChanged);
    if (offHistoryJournal) offs.push(offHistoryJournal);
    if (held.stack !== held.history) {
      offs.push(held.history.observe(ended));
      // A journal suspended, committed, or canceled reports no step, only that it changed.
      offs.push(held.stack.subscribe(journalChanged));
      const offNestedJournal = held.stack.observeJournal?.(journalChanged);
      if (offNestedJournal) offs.push(offNestedJournal);
    }
    const unobserve = () => { for (const off of offs) off(); };
    this.held = { ...held, op: { ...held.op, runId: ++nextRunId }, unobserve };
    this.listeners.emit();
  }

  private remember(id: string, values: Readonly<Record<string, unknown>>): void {
    this.session.set(id, { params: nestPrefValues(values) });
    this.onSession();
  }
}
