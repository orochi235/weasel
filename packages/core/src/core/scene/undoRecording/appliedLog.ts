/**
 * The scene's atomic-revert log: every kit op applied since the innermost
 * `atomically` opened, so an edit that is refused partway can take back what
 * it already did.
 */
import { appendAll, type Reflection } from '@weasel-js/registry';
import type { Op } from '@weasel-js/history';
import type { OpMemory } from '../undo/opMemory';
import type { RegisteredOp } from '../types';
import type { NodeId } from '@weasel-js/routing';

/** What the log needs from the scene it reverts. */
export interface AppliedLogEnv {
  /** The op table a logged kind is reverted through. */
  registered: Pick<Reflection<RegisteredOp<unknown>>, 'get'>;
  /** Run with the lock guard lifted: a revert restores a state that was legal. */
  lifted<T>(fn: () => T): T;
  /** Run with scene recording suppressed: a revert that writes through scene methods takes an edit back, and makes
   *  none of its own. */
  unrecorded<T>(fn: () => T): T;
  /** Call `fn` with every open session's selection: a removal narrows them all, so a revert restores them all. */
  eachSelection(fn: (selection: { get(): readonly NodeId[]; replace(ids: readonly NodeId[]): void }) => void): void;
  notify(): void;
  /** Called after an op is taken back, with its kind and payload. */
  touched(kind: string, payload: unknown): void;
  /** Called before an op is taken back, with its kind and payload. */
  touching(kind: string, payload: unknown): void;
  /** Mark what the open edit has noted of its writes (its arrivals, its passes' summary), when `atomically`
   *  opens; the answer puts that back once a throw's writes are taken back. */
  savepoint(): () => void;
  /** Called once a throw's writes are taken back, inside another edit that is still open. */
  tookBack(): void;
}

export class RestoreAppliedPayload {
  constructor(readonly payload: unknown) {}
}

export class RestoreAppliedNodes {
  constructor(readonly restore: () => void) {}
}

export interface AppliedLog {
  /**
   * Run `fn` as all-or-nothing: if it throws, every logged write is
   * reverted, newest first, and every session's selection and the edit's own notes of its writes go back to
   * where they were. A
   * revert that throws is logged and skipped; `fn`'s throw is the one rethrown.
   * The log is at kit-op grain rather than per external op, because one
   * external op can issue several scene mutations (a container move cascading
   * to its children) and fail halfway through its own.
   *
   * On success the ops join an enclosing log only when `ownsEntry` says no
   * history entry holds them: reverting ops an entry still claims would leave
   * undo replaying a change that is no longer there.
   */
  atomically<T>(fn: () => T, ownsEntry: () => boolean): T;
  /** Note a kit op that was just applied, or with `reverted`, just reverted. `restore`, when given, is the payload to
   *  take it back with: one whose other half holds what the scene held before the op ran, rather than what the op's
   *  own payload says it replaced. Does nothing outside `atomically`. Its memory hears of it being taken back, as of
   *  any run. */
  logApplied(op: OpMemory, reverted: boolean, restore?: unknown): void;
  /** Note an already-applied operation whose inverse owns its outside write. */
  logOutside(op: Op): void;
  /** A successful registered handler owns its nested adapter writes. Keep their log entries if it throws. */
  ownedByRegistered<T>(fn: () => T): T;
  /** Remember a replay marker before it changes, so a refused step can restore it. */
  logSkip(op: OpMemory): void;
  /** Whether an `atomically` is open, so a {@link logApplied} would be kept. */
  open(): boolean;
}

export function createAppliedLog(env: AppliedLogEnv): AppliedLog {
  type Applied = { op: OpMemory; reverted: boolean; restore: unknown } | { outside: Op };
  type Skip = { op: OpMemory; skipped: OpMemory['skipped'] };
  let applied: Applied[] | null = null;
  let skips: Skip[] | null = null;

  const discardInverseWrites = {};
  function undoOutside(op: Op): void {
    try {
      logApi.atomically(() => {
        op.invert().apply(undefined);
        throw discardInverseWrites;
      }, () => false);
    } catch (err) {
      if (err !== discardInverseWrites) throw err;
    }
  }

  const logApi: AppliedLog = {
    atomically(fn, ownsEntry) {
      const outer = applied;
      const outerSkips = skips;
      const skipLog: Skip[] = [];
      const log: NonNullable<typeof applied> = [];
      const selectionsBefore: (() => void)[] = [];
      env.eachSelection((selection) => {
        const ids = selection.get();
        selectionsBefore.push(() => selection.replace(ids));
      });
      const restoreNotes = env.savepoint();
      applied = log;
      skips = skipLog;
      try {
        const result = fn();
        if (outer && !ownsEntry()) {
          appendAll(outer, log);
          appendAll(outerSkips!, skipLog);
        }
        return result;
      } catch (err) {
        applied = null;
        skips = null;
        // Best-effort, as the history engine unwinds a failed step: the caller sees the first throw, and one taking
        // back an op is only logged, so the ops before it are still taken back and the selection restored.
        env.unrecorded(() => env.lifted(() => {
          for (let i = log.length - 1; i >= 0; i--) {
            const entry = log[i]!;
            const kind = 'outside' in entry ? entry.outside.name ?? '?' : entry.op.kind;
            try {
              if ('outside' in entry) {
                undoOutside(entry.outside);
                continue;
              }
              const { op, reverted, restore } = entry;
              const payload = restore instanceof RestoreAppliedPayload ? restore.payload
                : restore === undefined || restore instanceof RestoreAppliedNodes ? op.payload : restore;
              const handler = env.registered.get(kind)!;
              op.running(reverted);
              env.touching(kind, payload);
              if (restore instanceof RestoreAppliedNodes) restore.restore();
              else if (reverted) handler.apply(payload);
              else handler.revert(payload);
              env.touched(kind, payload);
              op.ran(reverted);
            } catch (back) {
              console.warn(`[weasel] Scene: taking back op "${kind}" after a failed edit threw: ${String(back)}`);
            }
          }
        }));
        for (let i = skipLog.length - 1; i >= 0; i--) {
          const { op, skipped } = skipLog[i]!;
          op.skipped = skipped;
        }
        for (const restore of selectionsBefore) restore();
        restoreNotes();
        if (log.length > 0) env.notify();
        applied = outer;
        skips = outerSkips;
        if (outer !== null) env.tookBack();
        throw err;
      } finally {
        applied = outer;
        skips = outerSkips;
      }
    },
    logApplied(op, reverted, restore) {
      applied?.push({ op, reverted, restore });
    },
    logOutside(op) { applied?.push({ outside: op }); },
    ownedByRegistered(fn) {
      const log = applied;
      const start = log?.length ?? 0;
      const result = fn();
      if (log !== null) {
        let kept = start;
        for (let i = start; i < log.length; i++) {
          const entry = log[i]!;
          if (!('outside' in entry) && entry.op.kind.startsWith('kit:')) log[kept++] = entry;
        }
        log.length = kept;
      }
      return result;
    },
    logSkip(op) { skips?.push({ op, skipped: op.skipped }); },
    open: () => applied !== null,
  };
  return logApi;
}
