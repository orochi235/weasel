import type {
  CanvasDebugSink,
  DebugFlags,
  DebugSnapshot,
  HandleKind,
  HitShape,
} from './types';
import { getOwn, setOwn } from '@weasel-js/registry';
import type { SnapDebugCandidate, SnapDebugWriter, View } from '@weasel-js/routing';
import { debugViews, registerDebugViews, type ManagedDebugSink } from './debugViews';
import { stampPaint } from './frameStats';

/** The records a paint shows once and the next paint drops. */
type PerPaint = 'hitboxes' | 'handles' | 'bounds' | 'origins' | 'layers';
const PER_PAINT: readonly PerPaint[] = ['hitboxes', 'handles', 'bounds', 'origins', 'layers'];

const sameView = (a: View, b: View): boolean =>
  a.x === b.x && a.y === b.y && a.scale.x === b.scale.x && a.scale.y === b.scale.y;

const now = (): number => (typeof performance !== 'undefined' ? performance.now() : Date.now());

function paintRecords(snap: DebugSnapshot, config: DebugFlags, keepsBounds: (id: string) => boolean) {
  let painting = false;
  const lists: Pick<DebugSnapshot, PerPaint> = snap;
  // Per list, where the records made since the last paint closed start; null when there are none.
  const heldFrom: Record<PerPaint, number | null> = { hitboxes: null, handles: null, bounds: null, origins: null, layers: null };
  function forgetDisabled(): void {
    const enabled = { hitboxes: config.hitboxes, handles: config.handles, origins: config.origins, layers: config.layers };
    for (const list of PER_PAINT) {
      if (list === 'bounds' || getOwn(enabled, list)) continue;
      getOwn<DebugSnapshot[PerPaint]>(lists, list)!.length = 0;
      setOwn(heldFrom, list, null);
    }
    if (config.bounds || config.ids) return;
    let from = heldFrom.bounds;
    for (let i = snap.bounds.length - 1; i >= 0; i--) {
      if (keepsBounds(snap.bounds[i]!.id)) continue;
      snap.bounds.splice(i, 1);
      if (from !== null && i < from) from--;
    }
    heldFrom.bounds = from;
  }
  /** Add `rec` to `list`. Between paints, replace a held record `same` matches rather than adding another. */
  const add = <K extends PerPaint>(list: K, rec: DebugSnapshot[K][number], same: (held: DebugSnapshot[K][number]) => boolean): void => {
    const arr = getOwn<DebugSnapshot[PerPaint]>(lists, list) as DebugSnapshot[K][number][];
    if (!painting) {
      const from = getOwn(heldFrom, list) ?? arr.length;
      setOwn(heldFrom, list, from);
      for (let i = from; i < arr.length; i++) {
        if (same(arr[i]!)) {
          arr[i] = rec;
          return;
        }
      }
    }
    arr.push(rec);
  };
  return {
    add,
    forgetDisabled,
    begin() {
      for (const list of PER_PAINT) {
        const from = getOwn(heldFrom, list);
        const records = getOwn<DebugSnapshot[PerPaint]>(lists, list)!;
        if (from == null) records.length = 0;
        else records.splice(0, from);
        setOwn(heldFrom, list, null);
      }
      painting = true;
    },
    end() { painting = false; },
  };
}

/**
 * Build a sink that stores recorded primitives in arrays keyed by feature.
 * A `recordX` call no-ops when its flag in `config` is off, so callers can
 * record unconditionally.
 *
 * A paint runs from `beginFrame()` to `endFrame()`. What is recorded inside
 * one is shown by it and dropped by the next `beginFrame()`. What is recorded
 * between paints, as an action reports its hit math on input, is held for the
 * next paint to show, the latest per id, kind, and region, so pointer moves with no
 * repaint cannot grow it. A sink whose owner never calls `endFrame()` keeps a
 * paint open from one `beginFrame()` to the next.
 *
 * Snap, the latest viewport record, the last frame's stats, and the stamps of
 * recent paints survive across frames while their features stay on;
 * `beginFrame()` drops those of a feature `config` has off. `snapshot()`
 * returns live references — no copy. `config` is read on each call, so an
 * owner may replace `config.highlight` or change its entries in place.
 */
export function createDebugSink(config: DebugFlags): CanvasDebugSink {
  return createManagedDebugSink(config);
}

/** {@link createDebugSink}, with the calls the surface that owns the sink makes. */
export function createManagedDebugSink(config: DebugFlags): ManagedDebugSink {
  return makeDebugSink(config, false);
}

function makeDebugSink(config: DebugFlags, scoped: boolean): ManagedDebugSink {
  const snap: DebugSnapshot & { paints: number[] } = {
    hitboxes: [],
    handles: [],
    bounds: [],
    origins: [],
    snap: [],
    layers: [],
    viewport: null,
    frame: null,
    paints: [],
  };
  const snapDebug = createSnapDebugFrames(config, (frame) => { snap.snap = frame; });
  const views = debugViews(() => makeDebugSink(config, true));
  let viewportGesture: object | undefined;
  // The canvas's size at the last paint, which a viewport record is stamped with.
  let size: { width: number; height: number } | null = null;
  const keepsBounds = (id: string): boolean => config.bounds === true || config.ids === true
    || (config.highlight?.includes(id) ?? false);
  const records = paintRecords(snap, config, keepsBounds);
  const { add } = records;
  function forgetDisabled(): void {
    views.forgetDisabled();
    if (!config.viewport) {
      snap.viewport = null;
      viewportGesture = undefined;
    }
    if (!config.snap) snapDebug.clear();
    if (!config.fps) {
      snap.frame = null;
      snap.paints.length = 0;
    }
    records.forgetDisabled();
  }
  const setDebugSize: ManagedDebugSink['setDebugSize'] = (at) => {
    size = { width: at.width, height: at.height };
  };
  const sink: ManagedDebugSink = {
    forgetDisabled,
    setDebugSize,
    recordHitbox(id, kind, shape: HitShape, region) {
      if (!config.hitboxes) return;
      add('hitboxes', { id, kind, shape, ...(region === undefined ? {} : { region }) }, (h) => h.id === id && h.kind === kind && h.region === region);
    },
    recordHandle(id, position, kind: HandleKind, region) {
      if (!config.handles) return;
      add('handles', { id, position, kind, ...(region === undefined ? {} : { region }) }, (h) => h.id === id && h.kind === kind && h.region === region);
    },
    recordBounds(id, bounds) {
      if (!keepsBounds(id)) return;
      add('bounds', { id, bounds }, (b) => b.id === id);
    },
    recordOrigin(id, point) {
      if (!config.origins) return;
      add('origins', { id, point }, (o) => o.id === id);
    },
    snapWriter: snapDebug.writer,
    recordLayer(id, label, space, index) {
      if (!config.layers) return;
      add('layers', { id, label, space, index }, (l) => l.id === id);
    },
    recordViewport(kind, from, to, anchor, gesture) {
      if (!config.viewport) return;
      const prev = snap.viewport;
      const at = gesture && gesture === viewportGesture && prev && sameView(prev.from, from)
        ? prev.size : size ?? undefined;
      viewportGesture = gesture;
      snap.viewport = { kind, from, to, ...(anchor ? { anchor } : {}), ...(at ? { size: at } : {}) };
    },
    recordFrame(stats) {
      if (!config.fps) return;
      snap.frame = stats;
    },
    beginFrame(at) {
      if (at) setDebugSize(at);
      forgetDisabled();
      if (!scoped && config.fps) stampPaint(snap.paints, now());
      records.begin();
      views.begin();
    },
    endFrame() {
      records.end();
      views.end();
    },
    wantsNodeRecords() {
      return config.bounds === true || config.ids === true || config.origins === true || (config.highlight?.length ?? 0) > 0;
    },
    snapshot() {
      const placed = views.snapshot();
      if (placed.length) snap.views = placed;
      else delete snap.views;
      return snap;
    },
  };
  registerDebugViews(sink, views);
  return sink;
}

function createSnapDebugFrames(
  config: DebugFlags,
  show: (frame: readonly SnapDebugCandidate[]) => void,
): { writer(): SnapDebugWriter; clear(): void } {
  const frames = new Map<object, readonly SnapDebugCandidate[]>();
  const publish = () => {
    let latest: readonly SnapDebugCandidate[] = [];
    for (const frame of frames.values()) latest = frame;
    show(latest);
  };
  return {
    writer() {
      const owner = {};
      return {
        enabled: () => config.snap === true,
        write(candidates) {
          if (!config.snap) return;
          frames.set(owner, candidates);
          publish();
        },
        end() {
          if (frames.delete(owner)) publish();
        },
      };
    },
    clear() {
      if (frames.size === 0) return;
      frames.clear();
      publish();
    },
  };
}
