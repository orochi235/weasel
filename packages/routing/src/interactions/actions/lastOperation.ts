/**
 * The last operation: the latest run of an action that declares `params` and
 * committed one history entry, kept so its params can be changed after the
 * fact. A change undoes that entry and runs the action again in its place: an
 * immediate action is run again with the params it was handed, and a gesture
 * is replayed by its handle (`OngoingHandle.replay`).
 */
import type { History } from '@weasel-js/history';
import { nestPrefValues, prefLeaves, prefValueAt, type PrefGroup } from '@weasel-js/prefs-schema';
import { createEmitter, getOwn, isPlainObject, setOwn } from '@weasel-js/registry';
import type { Action } from './action';
import { resolveParams, type ImmediateInvoker, type OngoingHandle, type OngoingInvoker } from './invoker';
import { runsInvoker, type ActionTuning } from './tuning';
import { handleWith } from './handleWith';

/** One operation that can still be adjusted. */
export interface LastOperation {
  id: string;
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
   * session, under any tuning. Returns whether it ran.
   */
  adjust(patch: Readonly<Record<string, unknown>>): boolean;
  /** Forget the operation; the scene and the history stay as they are. */
  dismiss(): void;
}

/** Every selection a host holds, captured: calling what `take` returns puts all of it back. */
export interface SelectionSnapshotDep {
  take(): () => void;
}

/** What the store reads from the scope an operation ran in. */
export interface LastOperationHost {
  history(): History | null;
  takeSelection(): (() => void) | null;
  /** The params a run of `id` handed `given` starts with: every tuning's, `given` laid over them. */
  paramsOf(id: string, given: Record<string, unknown> | undefined): Record<string, unknown>;
  /** Run the action live for `id` here with `params`, as `trigger` would, and say whether it ran: false when none
   *  is registered, its `eligible` rule or `enabled` refuses, or it passes. */
  rerun(id: string, params: Record<string, unknown>): boolean;
  /** Whether the action live for `id` here would run with `params`: one is registered, and neither its `eligible`
   *  rule nor `enabled` refuses. */
  admits(id: string, params: Record<string, unknown>): boolean;
  /** Hand `params`, which a panel change made `id`'s for the session, to each tuning of `id` that keeps them unbound
   *  to a run, and say whether any did. */
  keep(id: string, params: Readonly<Record<string, unknown>>): boolean;
  /** The keeps `id`'s tunings bind for the run being held now (`ActionTuning.bindKeep`), as one call; `null` where
   *  none binds. */
  bindKeep(id: string): ((params: Readonly<Record<string, unknown>>) => void) | null;
}

/** How a held run of `id` keeps its panel changes: the keeps bound as it was held, then every unbound one live at the
 *  change. Says whether any tuning keeps them. */
function keepOf(host: LastOperationHost, id: string): (values: Readonly<Record<string, unknown>>) => boolean {
  const bound = host.bindKeep(id);
  return (values) => {
    bound?.(values);
    return host.keep(id, values) || bound !== null;
  };
}

/** Where an edit lands: the history, or the journal open on it. */
type EditStack = Pick<History, 'seal' | 'observe' | 'entries' | 'undo' | 'redo'>;

/** The stack edits on `history` land on now: its active journal while one is open, which takes the entries an
 *  edit makes until it commits them to `history` as one. */
function editStackOf(history: History): EditStack {
  const journal = history.activeJournal?.();
  return journal?.isActive() ? journal : history;
}

interface Held {
  op: LastOperation;
  /** Whether a gesture made it, so leaving the tool that bound that gesture ends it. */
  gesture: boolean;
  entry: number | null;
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
  unobserve: () => void;
}

/** What a {@link watchEntry} saw: the id of the entry pushed meanwhile when exactly one was, later pushes having
 *  coalesced into it, and `clean` unless the history changed any other way. */
interface Watched { entry: number | null; clean: boolean }

/** Watch `stack` from now until `stop`. Seals first, so the entry stands alone rather than coalescing into the
 *  one before it. */
function watchEntry(stack: EditStack): { stop(): Watched } {
  stack.seal();
  let entry: number | null = null;
  let clean = true;
  const off = stack.observe((step) => {
    if (step.kind === 'push' && entry === null && step.entries.length === 1) entry = step.entries[0]!.id;
    else if (!(step.kind === 'coalesce' && step.entries[0]?.id === entry && entry !== null)) clean = false;
  });
  return {
    stop: () => {
      off();
      return clean ? { entry, clean } : { entry: null, clean };
    },
  };
}

/** Run `run`, and what {@link watchEntry} saw it do. */
function soleEntry<T>(stack: EditStack, run: () => T): Watched & { out: T } {
  const watch = watchEntry(stack);
  let out: T;
  try {
    out = run();
  } catch (err) {
    watch.stop();
    throw err;
  }
  return { out, ...watch.stop() };
}

/** One value per leaf of `schema`, by its path: what `read` gives for the path, else the leaf's default. */
function formValues(schema: PrefGroup, read: (path: string) => unknown): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [path, leaf] of prefLeaves(schema)) {
    const given = read(path);
    setOwn(out, path, given !== undefined ? given : leaf.default);
  }
  return out;
}

/** The leaves of nested `params`, read by path. */
const leavesOf = (params: Readonly<Record<string, unknown>>) => (path: string) => prefValueAt(params, path);

/** `params` with each of `values`, keyed by leaf path, set at its path, copying the groups on the way. */
function withValues(params: Readonly<Record<string, unknown>> | undefined, values: Readonly<Record<string, unknown>>): Record<string, unknown> {
  const out = { ...params };
  for (const [path, value] of Object.entries(values)) {
    const parts = path.split('.');
    let cursor = out;
    for (const part of parts.slice(0, -1)) {
      const branch = getOwn(cursor, part);
      const copy: Record<string, unknown> = isPlainObject(branch) ? { ...branch } : {};
      setOwn(cursor, part, copy);
      cursor = copy;
    }
    setOwn(cursor, parts.at(-1)!, value);
  }
  return out;
}

/** The leaves of the form `values` covers that `patch` sets, as `patch` sets them: what a panel change changed,
 *  rather than every value the rerun took. */
function patchedLeaves(patch: Readonly<Record<string, unknown>>, values: Readonly<Record<string, unknown>>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [path, value] of Object.entries(patch)) if (Object.hasOwn(values, path)) setOwn(out, path, value);
  return out;
}

/** The store one actions tree keeps at its root. `onSession` is told when an action's session params change. */
export class LastOperationKeeper implements LastOperationStore {
  private held: Held | null = null;
  private busy = false;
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

  /** The active tool changed: forget an operation a gesture made, whose tool is no longer the one in use. An
   *  operation a command made stays. */
  readonly toolLeft = (): void => {
    if (this.held?.gesture) this.dismiss();
  };

  /** The scope `host` reads unmounted: forget an operation that ran in it. */
  hostLeft(host: LastOperationHost): void {
    if (this.held?.host === host) this.dismiss();
  }

  readonly adjust = (patch: Readonly<Record<string, unknown>>): boolean => {
    const held = this.held;
    if (!held || this.busy) return false;
    const { stack } = held;
    const moved = editStackOf(held.history) !== stack;
    if (moved || (held.entry !== null && stack.entries().undo.at(-1)?.id !== held.entry)) {
      this.dismiss();
      return false;
    }
    const merged = { ...held.op.values, ...patch };
    const values = formValues(held.op.schema, (path) => getOwn(merged, path));
    this.busy = true;
    let clean = true;
    let ran = true;
    try {
      const undid = held.entry !== null;
      const back = held.restore ? held.takeSelection() : null;
      if (undid) stack.undo();
      held.restore?.();
      const watched = soleEntry(stack, () => {
        try {
          ran = held.rerun(values);
        } catch (err) {
          ran = false;
          console.error(`weasel last operation: rerunning "${held.op.id}" threw`, err);
        }
      });
      // An action gone, refusing or throwing since leaves the operation as it was, not undone with nothing in its
      // place. A throw after it committed something leaves that, as no redo can bring the operation back over it.
      if (!ran) {
        if (watched.entry === null && watched.clean) {
          if (undid) stack.redo();
          back?.();
        }
      } else {
        ({ entry: held.entry, clean } = watched);
      }
    } finally {
      this.busy = false;
    }
    if (!ran) {
      this.dismiss();
      return false;
    }
    held.op = { ...held.op, values };
    if (!held.keep(nestPrefValues(patchedLeaves(patch, values)))) this.remember(held.op.id, values);
    // More than one entry: the next adjustment could undo only one of them.
    if (!clean) this.dismiss();
    else this.listeners.emit();
    return true;
  };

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
      return { ...action, invoker: runsInvoker(this.ongoing(action.id, action.label, schemaOf, invoker, host), invoker) };
    }
    const run: ImmediateInvoker['run'] = (deps, given) => {
      const history = this.busy ? null : host.history();
      if (!history) return invoker.run(deps, given);
      const resolved = host.paramsOf(action.id, given);
      const schema = schemaOf(resolved);
      if (!schema) return invoker.run(deps, given);
      const restore = host.takeSelection();
      const values = formValues(schema, leavesOf(resolved));
      // Bound as the form is read, before the run can change what the tunings answer.
      const keep = keepOf(host, action.id);
      const stack = editStackOf(history);
      const { out, entry } = soleEntry(stack, () => invoker.run(deps, given));
      if (entry !== null && out !== 'pass') {
        const op = { id: action.id, label: schema.name || action.label, schema, values };
        const rerun = (v: Record<string, unknown>) => host.rerun(action.id, withValues(resolved, v));
        this.hold({ op, gesture: false, entry, stack, history, restore, takeSelection: host.takeSelection, keep, rerun, host });
      }
      return out;
    };
    return { ...action, invoker: runsInvoker({ timing: 'immediate', run }, invoker) };
  }

  /** `invoker` with each gesture whose handle can `replay` kept as the last operation when its commit leaves
   *  one entry. The selection is taken at the press and the params at the release, as the commit read them. */
  private ongoing(id: string, label: string, schemaOf: (params: Readonly<Record<string, unknown>>) => PrefGroup | null, invoker: OngoingInvoker, host: LastOperationHost): OngoingInvoker {
    const start: OngoingInvoker['start'] = (ctx, opts) => {
      const history = this.busy ? null : host.history();
      const restore = history ? host.takeSelection() : null;
      // Read before `start`, which may open a journal of its own that lands on this stack as one entry.
      const stack = history ? editStackOf(history) : null;
      // Sealed before `start`, as a command is before its run, so an edit `start` makes is the gesture's own entry.
      const watch = stack ? watchEntry(stack) : null;
      let handle: OngoingHandle;
      try {
        handle = invoker.start(ctx, opts);
      } catch (err) {
        watch?.stop();
        throw err;
      }
      const { onMove, onEnd, replay } = handle;
      if (!history || !stack || !watch || !onEnd || !replay) {
        watch?.stop();
        return handle;
      }
      // A UI-driven edit's params arrive on the ctx, the start's and then each update's in place of the last.
      let driven = ctx.params;
      const moved: OngoingHandle['onMove'] = (moveCtx) => {
        if (moveCtx.params) driven = moveCtx.params;
        return onMove?.call(handle, moveCtx);
      };
      const ended: OngoingHandle['onEnd'] = (endCtx, reason) => {
        let entry: number | null = null;
        try {
          onEnd.call(handle, endCtx, reason);
        } finally {
          entry = watch.stop().entry;
        }
        if (reason !== 'commit' || entry === null) return;
        const resolved = { ...host.paramsOf(id, { ...resolveParams(opts?.params), ...driven }), ...handle.params?.() };
        const schema = schemaOf(resolved);
        if (!schema) return;
        const values = formValues(schema, leavesOf(resolved));
        const op = { id, label: schema.name || label, schema, values };
        const keep = keepOf(host, id);
        const rerun = (v: Record<string, unknown>) => {
          const params = withValues(resolved, v);
          if (!host.admits(id, params)) return false;
          replay.call(handle, params);
          return true;
        };
        this.hold({ op, gesture: true, entry, stack, history, restore, takeSelection: host.takeSelection, keep, rerun, host });
      };
      return handleWith(handle, { onMove: moved, onEnd: ended });
    };
    return { ...invoker, start };
  }

  private hold(held: Omit<Held, 'unobserve'>): void {
    this.held?.unobserve();
    const ended = () => {
      if (!this.busy) this.dismiss();
    };
    const offs = [held.stack.observe(ended)];
    if (held.stack !== held.history) offs.push(held.history.observe(ended));
    const unobserve = () => { for (const off of offs) off(); };
    this.held = { ...held, unobserve };
    this.listeners.emit();
  }

  private remember(id: string, values: Readonly<Record<string, unknown>>): void {
    this.session.set(id, { params: nestPrefValues(values) });
    this.onSession();
  }
}
