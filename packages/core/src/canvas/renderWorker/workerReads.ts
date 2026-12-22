/** What a page asks a render worker to read off its last frame, each answer a round trip away. */
import type { IdBuffer } from '@weasel-js/renderer';
import type { SceneRenderWorker } from './startSceneRenderWorker';
import type { FromWorker, ToWorker } from './protocol';
import { createRequests } from './requests';

export interface WorkerReads extends Pick<SceneRenderWorker<unknown, string, unknown>, 'readIds' | 'sampleColor' | 'snapshot'> {
  /** Hand `msg` to the read it answers, if it answers one. */
  settle(msg: FromWorker): void;
  /** Answer everything still waiting as missing. */
  drain(): void;
}

/** @param stopped Once true, every read answers `null` and asks nothing. */
export function createWorkerReads(at: {
  post: (msg: ToWorker) => void; timeout: number; onTimeout: () => void; stopped: () => boolean;
}): WorkerReads {
  const { post, stopped } = at;
  const bounds = { missing: () => null, timeout: at.timeout, onTimeout: at.onTimeout };
  const snapshots = createRequests<ImageBitmap | null>({ ...bounds, discard: (b) => b?.close() });
  const ids = createRequests<IdBuffer | null>(bounds);
  const colors = createRequests<Uint8ClampedArray | null>(bounds);
  return {
    readIds(rect, options) {
      if (stopped()) return Promise.resolve(null);
      return ids.ask((id) => post({
        type: 'readIds', id, rect,
        ...(options?.minAlpha !== undefined ? { minAlpha: options.minAlpha } : {}),
        ...(options?.exclude && options.exclude.size > 0 ? { exclude: [...options.exclude] } : {}),
      }));
    },
    sampleColor(point, alpha) {
      if (stopped()) return Promise.resolve(null);
      return colors.ask((id) => post({
        type: 'sample', id, point: { x: point.x, y: point.y },
        ...(alpha && alpha.length > 0 ? { alpha: alpha.map(([node, a]) => [node, a]) } : {}),
      }));
    },
    snapshot: () => (stopped() ? Promise.resolve(null) : snapshots.ask((id) => post({ type: 'snapshot', id }))),
    settle(msg) {
      // A snapshot settles even after the stop, which drained its request, so its bitmap is closed.
      if (msg.type === 'snapshot') snapshots.settle(msg.id, msg.bitmap);
      else if (msg.type === 'ids') ids.settle(msg.id, msg.ids);
      else if (msg.type === 'color') colors.settle(msg.id, msg.rgba);
    },
    drain() {
      try { snapshots.drain(); } finally {
        try { ids.drain(); } finally { colors.drain(); }
      }
    },
  };
}
