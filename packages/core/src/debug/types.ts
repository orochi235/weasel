/**
 * `DebugSink`, `HitShape` and `HandleKind` are declared in
 * `@weasel-js/routing`. Re-exported here, beside the overlay that reads one.
 */
import type { DebugSink, HitShape, HandleKind, View, ViewportMoveKind } from '@weasel-js/routing';
import type { DEBUG_FEATURES } from './features';
import type { DebugViewSnapshot } from './debugViews';
import type { Rect } from '@weasel-js/geom';
export type { DebugSink, HitShape, HandleKind, ViewportMoveKind };

/** One bit per debug feature; absent keys are off. */
export interface DebugFlags {
  hitboxes?: boolean;
  handles?: boolean;
  bounds?: boolean;
  origins?: boolean;
  snap?: boolean;
  layers?: boolean;
  /** Render each tracked node's id as a label at the top-left of its
   *  bounds. Pulls from the same `recordBounds` stream `bounds` uses, so
   *  no extra sink calls are required to enable. */
  ids?: boolean;
  /** Frame panel in the top-left corner: repaint rate and interval, the
   *  CPU cost and GL draw-call count of the last paint, and both again per
   *  render layer. The rate counts the paints the sink saw open, so it is
   *  the canvas's repaint rate, however slow — a canvas that is not
   *  repainting shows the last numbers, not zero. */
  fps?: boolean;
  /** The last viewport change a pan or zoom made: the viewport it started
   *  from, outlined in the current view, and the world point it held fixed. */
  viewport?: boolean;
  /** Ids of nodes to outline, the way the Elements panel outlines a hovered
   *  element. Their bounds are recorded whether or not `bounds` is on. */
  highlight?: readonly string[];
  /** Optional per-feature color overrides; falls back to the default theme. */
  theme?: Partial<DebugTheme>;
  /** Optional per-feature line-width / dash overrides; falls back to
   *  {@link DEFAULT_DEBUG_STROKES}. */
  strokes?: Partial<DebugStrokes>;
}

/** The name of one debug-overlay feature — the keys of {@link DebugFlags}
 *  that toggle a visualization. */
export type DebugFeature = (typeof DEBUG_FEATURES)[number];

/** Colors the debug overlay draws with, one entry per feature. */
export interface DebugTheme {
  hitboxFill: string;
  hitboxStroke: string;
  handle: string;
  bounds: string;
  origin: string;
  snap: string;
  layerText: string;
  layerTextBg: string;
  /** Color for the per-node id label rendered when `config.ids` is on. */
  idText: string;
  /** Foreground / background for the FPS panel. */
  fpsText: string;
  fpsTextBg: string;
  /** Previous-viewport outline, anchor trail and readout. */
  viewport: string;
  /** Outline of each highlighted node. */
  highlight: string;
}

/** Line width and dash pattern for one stroked debug feature. An empty (or
 *  omitted) `dash` is a solid line. */
export interface DebugStroke {
  width: number;
  dash?: readonly number[];
}

/** The stroked half of the debug overlay's appearance, split from
 *  {@link DebugTheme} because only some features draw a line at all — text
 *  panels and filled origin dots take color and nothing else. */
export interface DebugStrokes {
  hitbox: DebugStroke;
  bounds: DebugStroke;
  handle: DebugStroke;
  /** Rejected snap candidates only; accepted ones paint as a filled dot. */
  snap: DebugStroke;
  /** The previous-viewport outline and the anchor's trail. */
  viewport: DebugStroke;
  highlight: DebugStroke;
}



/** A hit region tested during the current frame. */
export interface RecordedHitbox {
  id: string;
  region?: string;
  kind: 'body' | 'handle' | 'rotation' | 'anchor';
  shape: HitShape;
}

/** A handle drawn during the current frame, and where. */
export interface RecordedHandle {
  id: string;
  region?: string;
  position: { x: number; y: number };
  kind: HandleKind;
}

/** A node's bounds as computed during the current frame. */
export interface RecordedBounds {
  id: string;
  bounds: Rect;
}

/** A node's transform origin as used during the current frame. */
export interface RecordedOrigin {
  id: string;
  point: { x: number; y: number };
}

/** A snap candidate considered during the current gesture, and whether it
 *  won. Unlike the other records these survive across frames, until the
 *  gesture ends. */
export interface RecordedSnap {
  point: { x: number; y: number };
  accepted: boolean;
}

/** A render layer that drew during the current frame. */
export interface RecordedLayer {
  id: string;
  label: string;
  space: 'world' | 'screen';
  index: number;
}

/** The last viewport change a gesture made. See `DebugSink.recordViewport`. */
export interface RecordedViewport {
  kind: ViewportMoveKind;
  from: View;
  to: View;
  /** World point the gesture held fixed, when it had one. */
  anchor?: { x: number; y: number };
  /** The canvas's size in CSS pixels when the gesture started from `from`, so
   *  the outline keeps the viewport that was there after a resize. Absent from
   *  a record made before the sink saw a paint; the overlay then uses the
   *  canvas's current size. */
  size?: { width: number; height: number };
}

/** What one render layer cost in a paint. */
export interface LayerFrameStats {
  id: string;
  /** GL draw calls issued while this layer's commands were dispatched. A
   *  batched run is drawn when it closes, so it counts toward the layer that
   *  closed it. */
  drawCalls: number;
  /** CPU milliseconds: building the layer's commands plus dispatching them. */
  ms: number;
  /** Member command-build costs when this row is a compositing group. */
  members?: readonly { id: string; buildMs: number }[];
}

/** What one paint cost, for the frame panel. */
export interface FrameStats {
  /** CPU milliseconds for the page thread’s paint — command build and dispatch. GPU
   *  time is not included; the GPU runs asynchronously. */
  paintMs: number;
  drawCalls: number;
  /** Some worker draw counts are unavailable. */
  partial?: true;
  layers: LayerFrameStats[];
  /** Worker runs in stack order, each placed before the page layer at its index. */
  workers?: readonly {
    id: string;
    beforeLayer: number;
    drawCalls: number | null;
    ms: number | null;
  }[];
}

/** Everything the sink collected, ready for the overlay to draw. */
export interface DebugSnapshot {
  /** The records and placement of each inset that drew in this paint. */
  views?: readonly DebugViewSnapshot[];
  hitboxes: RecordedHitbox[];
  handles: RecordedHandle[];
  bounds: RecordedBounds[];
  origins: RecordedOrigin[];
  snap: readonly RecordedSnap[];
  layers: RecordedLayer[];
  /** Latest viewport change; survives frames until replaced. */
  viewport: RecordedViewport | null;
  /** The previous paint's cost. The overlay draws before the paint it is part
   *  of is dispatched, so this is always one paint behind. */
  frame: FrameStats | null;
  /** `performance.now()` stamps of the recent paints the sink saw open, oldest
   *  first, while `fps` is on: what the frame panel's rate is taken from. A
   *  snapshot without them has the overlay layer count its own draws. */
  paints?: readonly number[];
}

/** The sink `<Canvas>` creates: what tools record into, plus the canvas-side
 *  half — the frame stats only the painter knows — and the read the overlay
 *  draws from. */
export interface CanvasDebugSink extends DebugSink {
  /** Open a paint, as `DebugSink.beginFrame`, of a canvas `size` CSS pixels
   *  big: the size a viewport record made from here is stamped with. */
  beginFrame(size?: { width: number; height: number }): void;
  recordFrame(stats: FrameStats): void;
  /** Close the paint `beginFrame` opened. What is recorded until the next
   *  `beginFrame` is held for that paint to show. A sink without one keeps a
   *  paint open from one `beginFrame` to the next. */
  endFrame?(): void;
  snapshot(): DebugSnapshot;
}

/**
 * Where the kit reports what it is doing so the debug overlay can draw it.
 *
 * Recording is push-based and cheap: hit-testers, handle painters and snap
 * strategies call these as they run, whether or not any overlay is watching.
 * Nothing here affects behavior — a sink that discards everything is a valid
 * sink.
 */
