/**
 * A scene larger than memory, loaded around the view: a source answers the nodes of one cell of a
 * grid over the world, and the stream adds a cell's nodes as it lands and drops them once the view
 * has left it, outside undo history, so a pan records nothing and the visibility index hears of each
 * node by its id rather than rebuilding.
 */
import { createEmitter } from '@weasel-js/registry';
import { TileStream, type PlaneTileKey } from '@weasel-js/tiles';
import type { Dims } from 'core/layers/dims';
import type { View } from '@weasel-js/geom';
import type { AddNodeSpec, Scene } from 'core/scene/types';
import type { NodeId } from '@weasel-js/routing';
import { observeStreamHistory } from './streamHistory';
import { createSceneCellScheme, type SceneCellView } from './sceneCellScheme';
import { planStreamCells, type StreamPayload } from './streamCellPlan';
import { createStreamOwnership } from './streamOwnership';

/** One cell of the grid a source answers by: `x, y` count cells from the world's origin. */
export interface SceneCell {
  readonly x: number;
  readonly y: number;
  /** Its world box, `[x0, y0, x1, y1]`. */
  readonly box: readonly [number, number, number, number];
}

/** A node a scene source answers: what `scene.add` takes, with its `id` required. */
export type StreamNodeSpec<TData, TLayer extends string, TPose> = AddNodeSpec<TData, TLayer, TPose> & { id: NodeId };

/** Where a streamed scene's nodes come from. */
export interface SceneSource<TData, TLayer extends string, TPose> {
  /** World units a cell spans a side. */
  readonly cellSize: number;
  /**
   * The nodes of `cell`, each with an `id` unique across every cell, as roots or under each other.
   * A node belongs to the cell that answers it: it is added when the cell lands and removed when the
   * cell is dropped, unless a recorded edit has touched it, which keeps it in the scene for good and
   * leaves persisting it to the source's owner. Honor `signal`: the view may leave before the load ends.
   */
  load(cell: SceneCell, signal: AbortSignal): Promise<readonly StreamNodeSpec<TData, TLayer, TPose>[]>;
}

/** How `streamScene` loads: how many cells at once, how many held, and how far past the view. */
export interface StreamSceneOptions {
  /** Cells loading at once. Default 4. */
  maxConcurrent?: number;
  /** Cells held at once, past those the view wants. Default 64. */
  maxCells?: number;
  /** Hard cap on wanted and held cells, even when the view shows more. Default 4,096. */
  maxWantedCells?: number;
  /** Cells past the screen's edge to keep loaded. Default 1. */
  margin?: number;
  /** Frames of the view's last motion ahead to load where a fling lands. Default 12. */
  lead?: number;
  /** A load that failed; the cell is asked for again on a later update. */
  onError?(cell: SceneCell, error: unknown): void;
}

/** A scene streamed from a source. */
export interface SceneStream {
  /** Follow the view: load what it shows, its margin and where it is heading; drop what it left. */
  update(view: View, dims: Dims): void;
  /** Cells held and loading, and nodes the stream has in the scene. */
  stats(): { cells: number; loading: number; waiting: number; nodes: number; capped: boolean };
  /** Call `listener` each time `stats()` has changed and settled: after an `update`, after a cell lands, fails or is
   *  dropped, after adoption, and on `dispose`. A cell that lands with no nodes changes the scene in no way its subscribers hear, so
   *  a readout of `stats()` follows this rather than the scene. Returns the unsubscribe. */
  subscribe(listener: () => void): () => void;
  /** Remove every streamed node and stop loading. A node a recorded edit touched stays: it is the
   *  document's now, and undo has to find it. */
  dispose(): void;
}

/** Stream `source`'s nodes into `scene` around the view each `update` names. */
export function streamScene<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  source: SceneSource<TData, TLayer, TPose>,
  opts: StreamSceneOptions = {},
): SceneStream {
  const cap = opts.maxWantedCells ?? 4_096;
  if (!Number.isSafeInteger(cap) || cap <= 0) throw new RangeError('streamScene: maxWantedCells must be a positive safe integer');
  const scheme = createSceneCellScheme(source.cellSize, cap);
  const cellOf = (k: PlaneTileKey): SceneCell => {
    const b = scheme.boundsOf(k);
    return { x: k.x, y: k.y, box: [b[0]!, b[1]!, b[2]!, b[3]!] };
  };
  type Spec = StreamNodeSpec<TData, TLayer, TPose>;
  type Payload = StreamPayload<Spec>;
  const ownership = createStreamOwnership(scene);
  const changed = createEmitter();
  const stopHistory = observeStreamHistory(scene.history, ownership.adopt, changed.emit);
  const pending = new Map<Payload, PlaneTileKey>();
  let settling = false;
  let arrived = false;

  function landReady(): void {
    const plan = planStreamCells(pending.keys(), (id) => scene.get(id) !== undefined, ownership.fresh);
    for (const cell of pending.keys()) {
      const group = plan(cell);
      if (!group) continue;
      try {
        ownership.land(group);
        for (const member of group.cells) pending.delete(member);
      } catch (error) {
        for (const member of group.cells) {
          const tile = pending.get(member);
          if (tile) stream.failHeld(tile, member, error);
        }
      }
    }
  }

  function settle(): void {
    if (settling) return;
    settling = true;
    try {
      if (arrived) {
        arrived = false;
        landReady();
      }
      if (stream.inFlight !== 0) return;
      for (const [cell, key] of pending) {
        const error = new Error(`streamScene: cell (${key.x}, ${key.y}) has an unavailable parent or dependency`);
        stream.failHeld(key, cell, error);
      }
    } finally {
      settling = false;
      changed.emit();
    }
  }

  const stream = new TileStream<PlaneTileKey, SceneCellView, Payload>({
    onChange: () => { if (pending.size > 0) settle(); else if (!settling) changed.emit(); },
    onHeld: (key, payload) => {
      if (payload.specs.length === 0) return;
      pending.set(payload, key);
      arrived = true;
    },
    scheme, level: 0, maxConcurrent: opts.maxConcurrent ?? 4, maxHeld: opts.maxCells ?? 64, maxWanted: cap,
    load: async (key, signal) => {
      const cell = cellOf(key);
      const specs = await source.load(cell, signal);
      signal.throwIfAborted();
      for (const spec of specs) {
        if (typeof spec.id !== 'string') throw new TypeError(`streamScene: cell (${cell.x}, ${cell.y}) has a node without an id`);
      }
      return { ids: new Set(), specs };
    },
    release: (_key, payload) => {
      pending.delete(payload);
      payload.specs = [];
      ownership.release(payload);
    },
    ...(opts.onError ? { onError: (k: PlaneTileKey, e: unknown) => opts.onError!(cellOf(k), e) } : {}),
  });
  const margin = opts.margin ?? 1;
  const lead = opts.lead ?? 12;
  let last: View | null = null;
  let current: SceneCellView | undefined;
  let ahead: SceneCellView | undefined;
  return {
    update(view, dims) {
      const x0 = view.x, y0 = view.y;
      const x1 = view.x + dims.width / view.scale.x, y1 = view.y + dims.height / view.scale.y;
      const box = [Math.min(x0, x1), Math.min(y0, y1), Math.max(x0, x1), Math.max(y0, y1)];
      current = { box, pxPerUnit: 1, ring: margin, capped: false };
      const dx = last ? (view.x - last.x) * lead : 0, dy = last ? (view.y - last.y) * lead : 0;
      last = { x: view.x, y: view.y, scale: { ...view.scale } };
      const moving = dx !== 0 || dy !== 0;
      ahead = moving
        ? { box: [box[0]! + dx, box[1]! + dy, box[2]! + dx, box[3]! + dy], pxPerUnit: 1, ring: 0, capped: false }
        : undefined;
      stream.update(current, ahead);
    },
    stats: () => ({ cells: stream.count, loading: stream.inFlight, waiting: stream.waiting, nodes: ownership.count(),
      capped: Boolean(current?.capped || ahead?.capped || stream.capped) }),
    subscribe: changed.subscribe,
    dispose: () => {
      current = ahead = undefined;
      stream.dispose();
      stopHistory();
    },
  };
}
