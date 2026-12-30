import type {
  CanvasDebugSink,
  DebugFlags,
  DebugSnapshot,
  HandleKind,
  HitShape,
} from './types';
import type { SnapDebugCandidate, SnapDebugWriter, View } from '@weasel-js/routing';
import { stampPaint } from './frameStats';

/** The records a paint shows once and the next paint drops. */
type PerPaint = 'hitboxes' | 'handles' | 'bounds' | 'origins' | 'layers';
const PER_PAINT: readonly PerPaint[] = ['hitboxes', 'handles', 'bounds', 'origins', 'layers'];

const sameView = (a: View, b: View): boolean =>
  a.x === b.x && a.y === b.y && a.scale.x === b.scale.x && a.scale.y === b.scale.y;

const now = (): number => (typeof performance !== 'undefined' ? performance.now() : Date.now());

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
  let painting = false;
  let viewportGesture: object | undefined;
  // The canvas's size at the last paint, which a viewport record is stamped with.
  let size: { width: number; height: number } | null = null;
  // Per list, where the records made since the last paint closed start; null when there are none.
  const heldFrom: Record<PerPaint, number | null> = { hitboxes: null, handles: null, bounds: null, origins: null, layers: null };
  const isHighlighted = (id: string): boolean => config.highlight?.includes(id) ?? false;
  /** Add `rec` to `list`. Between paints, replace a held record `same` matches rather than adding another. */
  const add = <K extends PerPaint>(list: K, rec: DebugSnapshot[K][number], same: (held: DebugSnapshot[K][number]) => boolean): void => {
    const arr = snap[list] as DebugSnapshot[K][number][];
    if (!painting) {
      const from = heldFrom[list] ??= arr.length;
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
    recordHitbox(id, kind, shape: HitShape, region) {
      if (!config.hitboxes) return;
      add('hitboxes', { id, kind, shape, ...(region === undefined ? {} : { region }) }, (h) => h.id === id && h.kind === kind && h.region === region);
    },
    recordHandle(id, position, kind: HandleKind, region) {
      if (!config.handles) return;
      add('handles', { id, position, kind, ...(region === undefined ? {} : { region }) }, (h) => h.id === id && h.kind === kind && h.region === region);
    },
    recordBounds(id, bounds) {
      if (!config.bounds && !config.ids && !isHighlighted(id)) return;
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
      if (at) size = { width: at.width, height: at.height };
      // A feature turned off forgets what it kept, so turning it back on shows nothing stale.
      if (!config.viewport) {
        snap.viewport = null;
        viewportGesture = undefined;
      }
      if (!config.snap) snapDebug.clear();
      if (config.fps) stampPaint(snap.paints, now());
      else {
        snap.frame = null;
        snap.paints.length = 0;
      }
      // Drop what the previous paint showed; keep what was recorded since, for this paint to show.
      for (const list of PER_PAINT) {
        const from = heldFrom[list];
        if (from === null) snap[list].length = 0;
        else snap[list].splice(0, from);
        heldFrom[list] = null;
      }
      painting = true;
    },
    endFrame() {
      painting = false;
    },
    wantsNodeRecords() {
      return config.bounds === true || config.ids === true || config.origins === true || (config.highlight?.length ?? 0) > 0;
    },
    snapshot() {
      return snap;
    },
  };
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
