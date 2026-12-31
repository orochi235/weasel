/**
 * The scene's registered ops: the kit's own kinds and a consumer's, each a
 * pair of functions over a serializable payload, and the engine `Op` built
 * from one.
 */
import type { Op } from 'core/ops/types';
import type { UnresolvableOp } from '@weasel-js/history';
import { createReflectable, ExtensionConflictError, type Reflection } from '@weasel-js/registry';
import { ADAPTER_OP_PREFIX } from './boundOps';
import { validNodeOpPayload, OpMemory, type OpMemoryEnv } from '../undo/opMemory';
import type { RegisteredOp } from '../types';

/** What the table asks of the scene when one of its ops runs. */
export interface OpTableEnv {
  /** Whether replaying this op would address a node that is no longer where
   *  its entry left it; such an op reports a no-op. */
  skips(memory: OpMemory, forward: boolean): boolean;
  /** What each op's memory reads of the scene. */
  memory: OpMemoryEnv;
  /** What an op built by {@link OpTable.op} is about to replace, read before it runs `forward`: the payload to take
   *  it back with, or `undefined` for its own. */
  preimage(kind: string, payload: unknown, forward: boolean, handler: RegisteredOp<unknown>): unknown;
  /** Called after an op built by {@link OpTable.op} has applied, with the
   *  direction it ran in and what {@link preimage} read before it ran. */
  applied(memory: OpMemory, reverted: boolean, restore: unknown): void;
  asRegistered<T>(run: () => T): T;
  /** Whether an edit of the scene's is running. An op applied outside one
   *  is a replay by a history the scene does not own: a mode journal's undo,
   *  redo or cancel. */
  driven(): boolean;
  /** Run `step` as a replay step of its own, and notify. */
  replayAlone(direction: 'undo' | 'redo', step: () => void): void;
  /** Called after any op ran, either way and by any path, with its kind and payload. */
  touched(kind: string, payload: unknown): void;
  /** Called before any op runs, either way and by any path, with its kind and payload. */
  touching(kind: string, payload: unknown): void;
}

export interface OpTable {
  /** Every kind registered, by name. */
  handlers: Reflection<RegisteredOp<unknown>>;
  /** Register `handler` for `kind`. The handler already registered again is no change; a different one throws
   *  {@link ExtensionConflictError} unless `replace` is passed, as for hot reload. */
  register(kind: string, handler: RegisteredOp<unknown>, options?: { replace?: boolean }): void;
  /** Apply a kind's forward half. Throws when nothing is registered for it. */
  run(kind: string, payload: unknown): void;
  /** {@link run}, answering the memory {@link ran} makes its op with. */
  runRemembered(kind: string, payload: unknown): OpMemory;
  /** As {@link op}, for one {@link runRemembered} has run. */
  ran(memory: OpMemory): Op;
  /** A registered op as an engine `Op`. `invert()` flips the direction with
   *  the same payload, so undo replays `revert` and redo replays `apply`; the
   *  inverse is named {@link revertName} of the kind, so its `name` and `args`
   *  rebuild it and not the edit it undoes. The handler is looked up at apply
   *  time, so a kind replaced with `replace: true` takes effect on replay; that
   *  one exists is checked here, to fail at the call site. */
  op(kind: string, payload: unknown): Op;
  /** The op a `name` and `args` describe: a registered kind's forward op, or
   *  its revert under {@link revertName}. `null` for a name nothing here owns, and `'malformed'`
   *  for an add or a removal whose `args` have an invalid node record. */
  rebuild(name: string, args: unknown): Op | UnresolvableOp | null;
}

const REVERT = 'revert:';

/** The `name` of the op that reverts a registered op of `kind`. */
export const revertName = (kind: string): string => `${REVERT}${kind}`;

export function createOpTable(env: OpTableEnv): OpTable {
  const handlers = createReflectable<RegisteredOp<unknown>>({ name: 'op handlers' });

  function requireHandler(kind: string): RegisteredOp<unknown> {
    const handler = handlers.get(kind);
    if (!handler) throw new Error(`Scene: no registered op for kind "${kind}"`);
    return handler;
  }

  /** Coalesce-grouping key. Kit ops are keyed by the node or layer they
   *  address; a consumer kind only by the `coalesceKey` it declares. Keys
   *  take effect only under `UseSceneOptions.coalesceWindowMs`. */
  function coalesceKeyFor(kind: string, payload: unknown): string | undefined {
    let token: string | undefined;
    if (kind.startsWith('kit:')) {
      if (payload === null || typeof payload !== 'object') return undefined;
      const p = payload as { id?: unknown; layer?: unknown; fromParent?: unknown; toParent?: unknown };
      if (kind === 'kit:move' && typeof p.id === 'string') {
        return JSON.stringify([kind, p.id, p.fromParent, p.toParent]);
      }
      token =
        typeof p.id === 'string' ? p.id
        : typeof p.layer === 'string' ? p.layer
        : undefined;
    } else {
      token = handlers.get(kind)?.coalesceKey?.(payload);
    }
    return token === undefined ? undefined : JSON.stringify([kind, token]);
  }

  function run(memory: OpMemory, forward: boolean): 'noop' | undefined {
    const { kind, payload } = memory;
    const handler = requireHandler(kind);
    if (env.skips(memory, forward)) return 'noop';
    const restore = env.preimage(kind, payload, forward, handler);
    memory.running(forward);
    env.touching(kind, payload);
    if (kind.startsWith('kit:')) {
      if (forward) handler.apply(payload);
      else handler.revert(payload);
    } else {
      env.asRegistered(() => { if (forward) handler.apply(payload); else handler.revert(payload); });
    }
    env.touched(kind, payload);
    memory.ran(forward);
    env.applied(memory, !forward, restore);
    return undefined;
  }

  function op(kind: string, payload: unknown, forward = true, memory = new OpMemory(env.memory, kind, payload)): Op {
    requireHandler(kind);
    return {
      name: forward ? kind : revertName(kind),
      args: payload,
      coalesceKey: coalesceKeyFor(kind, payload),
      replayMemory: memory,
      apply: () => {
        if (env.driven()) return run(memory, forward);
        let result: 'noop' | undefined;
        env.replayAlone(forward ? 'redo' : 'undo', () => { result = run(memory, forward); });
        return result;
      },
      invert: () => op(kind, payload, !forward, memory),
    };
  }

  return {
    handlers: handlers.reflection,
    register: (kind, handler, options) => {
      if (kind.startsWith(ADAPTER_OP_PREFIX)) throw new Error(`Scene: op kind "${kind}" is reserved (${ADAPTER_OP_PREFIX}* names an adapter op)`);
      if (kind.startsWith(REVERT)) throw new Error(`Scene: op kind "${kind}" is reserved (${REVERT}* names a kind's revert)`);
      const held = handlers.get(kind);
      if (held === handler) return;
      if (held && !options?.replace) throw new ExtensionConflictError('Scene op', kind);
      handlers.set(kind, handler);
    },
    run: (kind, payload) => {
      const handler = requireHandler(kind);
      env.touching(kind, payload);
      handler.apply(payload);
      env.touched(kind, payload);
    },
    runRemembered(kind, payload) {
      const handler = requireHandler(kind);
      const memory = new OpMemory(env.memory, kind, payload);
      memory.running(true);
      env.touching(kind, payload);
      handler.apply(payload);
      env.touched(kind, payload);
      return memory;
    },
    ran(memory) {
      memory.ran(true);
      return op(memory.kind, memory.payload, true, memory);
    },
    op: (kind, payload) => op(kind, payload),
    rebuild(name, args) {
      const forward = handlers.has(name);
      const kind = forward ? name : name.startsWith(REVERT) ? name.slice(REVERT.length) : null;
      if (kind === null || !handlers.has(kind)) return null;
      return validNodeOpPayload(kind, args) ? op(kind, args, forward) : { unresolved: 'malformed' };
    },
  };
}
