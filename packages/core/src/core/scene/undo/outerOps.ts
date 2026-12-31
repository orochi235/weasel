/**
 * Ops built outside the scene and handed to `applyBatch` or `scene.history`.
 *
 * An undo entry holds the scene's own ops, so an outer op is recorded as the
 * kit ops it caused, beside the `external` op it names for what it wrote
 * elsewhere. One that wrote no scene state is recorded as itself. Either
 * needs an adapter to replay through: the one it was applied with, or after a
 * reload the one `setHistoryAdapter` supplies.
 */
import { _ownJournalInternal as engineJournal } from '@weasel-js/history';
import type { History, Journal, RebuildContext, UnresolvableOp } from '@weasel-js/history';
import type { Op } from 'core/ops/types';
import { defaultOpRegistry, type OpRegistry } from 'core/ops/registry';
import { ADAPTER_OP_PREFIX, bindOpToAdapter, bindOpToHistoryAdapter, recordedAdapterOp } from '../ops/boundOps';
import type { Recorder } from '../undoRecording/recorder';

/** What the outer ops need from the scene they are applied to. */
export interface OuterOpsEnv {
  /** The scene's own op for a kind it has registered, or why it cannot be read; `null` for any other. */
  own(name: string, args: unknown): Op | UnresolvableOp | null;
  /** Where an op the scene does not own finds its factory; `defaultOpRegistry` when unset. */
  opRegistry: OpRegistry | undefined;
  /** The scene's recorder, built after this is. */
  recorder(): Pick<Recorder, 'capturing' | 'joins' | 'join'>;
  /** Run a step that applies ops through a history engine: all-or-nothing,
   *  unrecorded by the scene, with subscribers called once after, and called
   *  even when no scene write was made if the step changed `stack`. */
  driving(step: () => void, stack: Pick<History, 'getVersion'>): void;
  /** Where `applyBatch` looks for an open journal until an accessor is set. */
  getActiveJournal: (() => Journal | null) | null;
  /** The innermost journal opened through `scene.history`, which edits go to
   *  ahead of the accessor's: it is opened inside that one, if anything. */
  openJournal(): Journal | null;
  /** Start tracking the journal an edit is about to go to, when the accessor answers one. */
  adoptJournal(): void;
}

export interface OuterOps {
  /** The op a restored history names: the scene's own, or an outer op from
   *  the scene's op registry bound to the adapter `setHistoryAdapter`
   *  supplies. `null` when nothing knows the name; `'no-adapter'` for an outer
   *  op while no adapter is wired. Without `context`, as for a replay, the
   *  rebuild is strict. */
  rebuild(name: string, args: unknown, context?: RebuildContext): Op | UnresolvableOp | null;
  /** `op` as an engine applies it: its entry records the kit ops it caused and its `external` part, or the op itself
   *  when it has neither. */
  causing(op: Op): Op;
  /** Apply `ops` against `adapter` as one entry: part of the open `batch`
   *  when there is one, else on the active journal, else on `engine`. */
  apply(engine: History, ops: Op[], label: string, adapter: unknown): void;
  setHistoryAdapter(fn: (() => unknown) | null): void;
  /** The registry `rebuild` resolves outer ops through. */
  readonly opRegistry: OpRegistry;
  setActiveJournalAccessor(fn: (() => Journal | null) | null): void;
  /** The journal edits go to now, or null for the scene's own history. */
  activeJournal(): Journal | null;
}

/** An op an outer op left in its place, under the key of that outer op, so two edits merge
 *  when their outer ops would have. */
function keyed(kit: Op, outerKey: string | undefined): Op {
  const key = outerKey === undefined || kit.coalesceKey === undefined ? undefined : JSON.stringify([outerKey, kit.coalesceKey]);
  return {
    name: kit.name, args: kit.args, coalesceKey: key, replayMemory: kit.replayMemory, sessionOnly: kit.sessionOnly,
    apply: kit.apply, invert: kit.invert,
  };
}

export function createOuterOps(env: OuterOpsEnv): OuterOps {
  let historyAdapter: (() => unknown) | null = null;
  const opRegistry = env.opRegistry ?? defaultOpRegistry;
  let activeJournal = env.getActiveJournal;

  function causing(op: Op, given: Op = op): Op {
    if (given.caused) return given;
    let caused: Op[] = [recordedAdapterOp(given)];
    return {
      get name() { return op.name; },
      get args() { return op.args; },
      get label() { return op.label; },
      // Read when asked: an arrange op has no key until it has applied.
      get coalesceKey() { return op.coalesceKey; },
      get elideNoop() { return op.elideNoop; },
      get sessionOnly() { return op.sessionOnly; },
      get replayMemory() { return op.replayMemory; },
      apply(adapter) {
        const { result, ops } = env.recorder().capturing(() => given.apply(adapter));
        const outside = result === false || result === 'noop' ? undefined : given.external?.();
        if (outside) ops.push(recordedAdapterOp(outside));
        if (ops.length > 0) {
          const key = op.coalesceKey;
          caused = ops.map((kit) => keyed(kit, key));
        }
        return result;
      },
      caused: () => caused,
      invert: () => given.invert(),
    };
  }

  return {
    rebuild(name, args, context) {
      const adapterOp = name.startsWith(ADAPTER_OP_PREFIX);
      if (!adapterOp) {
        const own = env.own(name, args);
        if (own !== null) return own;
      }
      const rebuilt = opRegistry.rebuild(adapterOp ? name.slice(ADAPTER_OP_PREFIX.length) : name, args);
      if (rebuilt === null) return adapterOp ? { unresolved: 'unknown' } : null;
      if (historyAdapter === null) return { unresolved: 'no-adapter' };
      return recordedAdapterOp(bindOpToHistoryAdapter(rebuilt, () => historyAdapter, context));
    },
    causing: (op) => causing(op),
    apply(engine, ops, label, adapter) {
      if (env.recorder().joins()) return env.recorder().join(ops, adapter);
      env.adoptJournal();
      const active = env.openJournal() ?? activeJournal?.() ?? null;
      const journal = active === null ? null : engineJournal(active);
      env.driving(() => {
        // Neither engine was built with an adapter, so an op is bound to
        // this call's before either applies or stores it.
        const bound = ops.map((op) => causing(op, bindOpToAdapter(op, adapter)));
        if (journal) journal.applyOps(bound, label);
        else engine.applyOps(bound, label);
      }, journal ?? engine);
    },
    setHistoryAdapter(fn) {
      historyAdapter = fn;
    },
    opRegistry,
    setActiveJournalAccessor(fn) {
      activeJournal = fn;
    },
    activeJournal: () => env.openJournal() ?? activeJournal?.() ?? null,
  };
}
