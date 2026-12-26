/**
 * `Scene.replay`: another scene's recorded ops applied here, unrecorded.
 */
import type { SerializedOp, UnresolvableOp } from '@weasel-js/history';
import type { Op } from 'core/ops/types';
import { unwind } from './boundOps';

export interface SceneReplayEnv {
  /** Whether an edit is running, which a replay may not join. */
  open(): boolean;
  /** The scene's own op a `name` and `args` describe (a kit kind's, or a kind `registerOp` taught), or null. */
  own(name: string, args: unknown): Op | UnresolvableOp | null;
  /** The op a `name` and `args` describe, as a restored history rebuilds it. */
  rebuild(name: string, args: unknown): Op | UnresolvableOp | null;
  /** Apply a step's ops as a history replays its own: unrecorded, all or
   *  nothing, with the lock guard lifted. */
  replaying(step: () => void): void;
  /** End the coalescing run, so no later edit merges across the change. */
  seal(): void;
  notify(): void;
}

export function replayOps(env: SceneReplayEnv, serialized: readonly SerializedOp[]): void {
  if (env.open()) throw new Error('Scene: cannot replay inside another edit');
  const built = serialized.map(({ name, args }) => {
    const own = env.own(name, args);
    const op = own ?? env.rebuild(name, args);
    if (op === null) throw new Error(`Scene: cannot replay "${name}": no op of that name is registered`);
    if ('unresolved' in op) throw new Error(`Scene: cannot replay "${name}": ${op.unresolved}`);
    return { op, own: own !== null };
  });
  if (built.length === 0) return;
  // Each op has one owner taking it back. The applied log takes back the scene's own ops, registered kinds included,
  // which it logged as they ran; an op that wrote outside the scene is taken back here, inside the step, so the kit
  // ops its inverse writes are logged too and the whole step nets out.
  env.replaying(() => {
    const applied: Op[] = [];
    try {
      for (const { op, own } of built) {
        const result = op.apply(undefined);
        if (!own && result !== false && result !== 'noop') applied.push(op);
      }
    } catch (err) {
      unwind(applied);
      throw err;
    }
  });
  env.seal();
  env.notify();
}
