import type {
  CanvasDebugSink,
  DebugFlags,
  DebugSnapshot,
  HandleKind,
  HitShape,
} from './types';

/**
 * Build a sink that stores recorded primitives in arrays keyed by feature.
 * A `recordX` call no-ops when its flag in `config` is off, so callers can
 * record unconditionally.
 *
 * `beginFrame()` clears every per-frame array. Snap, the latest viewport
 * record, and the last frame's stats survive across frames while their
 * features stay on; `beginFrame()` drops those of a feature `config` has off. `snapshot()`
 * returns live references — no copy. `config.highlight` is read on each
 * call, so an owner may replace it or change its entries in place.
 */
export function createDebugSink(config: DebugFlags): CanvasDebugSink {
  const snap: DebugSnapshot = {
    hitboxes: [],
    handles: [],
    bounds: [],
    origins: [],
    snap: [],
    layers: [],
    viewport: null,
    frame: null,
  };
  // Read whole on every call: an owner may replace the list or change its entries in place.
  const isHighlighted = (id: string): boolean => config.highlight?.includes(id) ?? false;
  return {
    recordHitbox(id, kind, shape: HitShape) {
      if (!config.hitboxes) return;
      snap.hitboxes.push({ id, kind, shape });
    },
    recordHandle(id, position, kind: HandleKind) {
      if (!config.handles) return;
      snap.handles.push({ id, position, kind });
    },
    recordBounds(id, bounds) {
      if (!config.bounds && !config.ids && !isHighlighted(id)) return;
      snap.bounds.push({ id, bounds });
    },
    recordOrigin(id, point) {
      if (!config.origins) return;
      snap.origins.push({ id, point });
    },
    recordSnapCandidate(point, accepted) {
      if (!config.snap) return;
      snap.snap.push({ point, accepted });
    },
    recordLayer(id, label, space, index) {
      if (!config.layers) return;
      snap.layers.push({ id, label, space, index });
    },
    recordViewport(kind, from, to, anchor) {
      if (!config.viewport) return;
      snap.viewport = anchor ? { kind, from, to, anchor } : { kind, from, to };
    },
    recordFrame(stats) {
      if (!config.fps) return;
      snap.frame = stats;
    },
    beginFrame() {
      // A feature turned off forgets what it kept, so turning it back on shows nothing stale.
      if (!config.viewport) snap.viewport = null;
      if (!config.fps) snap.frame = null;
      if (!config.snap) snap.snap.length = 0;
      snap.hitboxes.length = 0;
      snap.handles.length = 0;
      snap.bounds.length = 0;
      snap.origins.length = 0;
      snap.layers.length = 0;
    },
    clearSnap() {
      snap.snap.length = 0;
    },
    snapshot() {
      return snap;
    },
  };
}
