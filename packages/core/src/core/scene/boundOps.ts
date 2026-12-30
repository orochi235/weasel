import type { RebuildContext, RebuildOp } from '@weasel-js/history';
import type { Op } from 'core/ops/types';

/** The history name namespace for an op recorded through an adapter. */
export const ADAPTER_OP_PREFIX = 'adapter:';

export function recordedAdapterOp(op: Op): Op {
  return {
    get name() { return op.name !== undefined ? `${ADAPTER_OP_PREFIX}${op.name}` : undefined; },
    get args() { return op.args; },
    get label() { return op.label; },
    get coalesceKey() { return op.coalesceKey; },
    get elideNoop() { return op.elideNoop; },
    get sessionOnly() { return op.sessionOnly; },
    get replayMemory() { return op.replayMemory; },
    apply: (adapter) => op.apply(adapter),
    invert: () => recordedAdapterOp(op.invert()),
  };
}

/** A restore's own `rebuildOp`, asked for an op recorded through an adapter by the name its maker gave it. What it
 *  answers keeps the recorded name, so the history saves again as it was. */
export function rebuildingAdapterOps(rebuild: RebuildOp): RebuildOp {
  return (name, args, context) => {
    if (!name.startsWith(ADAPTER_OP_PREFIX)) return rebuild(name, args, context);
    const op = rebuild(name.slice(ADAPTER_OP_PREFIX.length), args, context);
    return op === null || 'unresolved' in op ? op : recordedAdapterOp(op);
  };
}

/** Rebind an external op to the adapter supplied at the `applyBatch` call
 *  site — the scene's engine was constructed without an adapter, so ops
 *  it stores and later replays must close over the right one. Forwards
 *  the apply return value (no-op detection) and reads through
 *  `coalesceKey`/`name`/`args`/`label` for coalescing, eviction, and saving, and
 *  `caused`, each op it names bound the same way. See
 *  `bindOpToHistoryAdapter` for RESTORED entries (lazy accessor). */
export function bindOpToAdapter(op: Op, adapter: unknown): Op {
  return {
    // Read when asked: an op may settle its key, its args, or its label only once it has applied.
    get name() { return op.name; },
    get args() { return op.args; },
    get label() { return op.label; },
    get coalesceKey() { return op.coalesceKey; },
    get elideNoop() { return op.elideNoop; },
    get sessionOnly() { return op.sessionOnly; },
    get replayMemory() { return op.replayMemory; },
    apply: () => op.apply(adapter),
    // What the op says it caused replays against the same adapter.
    ...(op.caused && { caused: () => op.caused!().map((c) => bindOpToAdapter(c, adapter)) }),
    invert: () => bindOpToAdapter(op.invert(), adapter),
  };
}

/** Take back ops that wrote outside the scene, newest first. The scene's own
 *  writes are reverted by the applied log. */
export function unwind(outer: readonly Op[]): void {
  for (let i = outer.length - 1; i >= 0; i--) {
    try {
      outer[i]!.invert().apply(undefined);
    } catch {
      // The throw being unwound is the one the caller sees.
    }
  }
}

/** A restored external op that could not apply during an undo, redo or goto. The step changed
 *  nothing and its entry stayed where it was. */
export class RestoredOpError extends Error {
  constructor(
    /** The op's name. */
    readonly op: string,
    /** The entry it belongs to, as the restored snapshot numbered it. */
    readonly entry: { readonly id: number; readonly label: string } | undefined,
    /** `'no-adapter'` when `setHistoryAdapter` was cleared; `'threw'` when its apply threw. */
    readonly reason: 'no-adapter' | 'threw',
    options?: { cause?: unknown },
  ) {
    const where = entry ? ` in entry ${entry.id} "${entry.label}"` : '';
    const why = reason === 'no-adapter' ? 'no history adapter is set' : `it threw: ${String(options?.cause)}`;
    super(`Scene: restored op "${op}"${where} cannot apply: ${why}`, options);
    this.name = 'RestoredOpError';
  }
}

/** Wrap an external op rebuilt for a restored history so its apply resolves
 *  the history adapter when it runs. Under strict recovery (or no `context`)
 *  an apply with no adapter, or one that throws, throws `RestoredOpError`, and
 *  the engine keeps the entry where it was. Under best-effort recovery a
 *  missing adapter skips the op and reports it; a throw still throws, since
 *  swallowing it would hide a partial write. */
export function bindOpToHistoryAdapter(op: Op, accessor: () => (() => unknown) | null, context?: RebuildContext): Op {
  const name = op.name ?? '?';
  return {
    get name() { return op.name; },
    get args() { return op.args; },
    get label() { return op.label; },
    get coalesceKey() { return op.coalesceKey; },
    get elideNoop() { return op.elideNoop; },
    get sessionOnly() { return op.sessionOnly; },
    get replayMemory() { return op.replayMemory; },
    apply: () => {
      const get = accessor();
      if (!get) {
        if (context?.recovery === 'best-effort') {
          context.skipped(name, op.args, 'no-adapter');
          return 'noop';
        }
        throw new RestoredOpError(name, context?.entry, 'no-adapter');
      }
      try {
        return op.apply(get());
      } catch (err) {
        throw new RestoredOpError(name, context?.entry, 'threw', { cause: err });
      }
    },
    ...(op.caused && { caused: () => op.caused!().map((c) => bindOpToHistoryAdapter(c, accessor, context)) }),
    invert: () => bindOpToHistoryAdapter(op.invert(), accessor, context),
  };
}
