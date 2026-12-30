/**
 * The primitives the routing surface is typed in.
 *
 * Routing has to name a viewport, a rect, a node id, and a selection, but it
 * never constructs, projects, or renders any of them. So they are declared
 * here as structural interfaces with no dependencies, and `@weasel-js/core`
 * re-exports each. The behavior behind them stays in core: changing one of
 * these shapes is a change to core's contract that happens to be spelled here.
 */

import type { FramedRect, Path, View, Rect } from '@weasel-js/geom';
import type { SelectIntent, SelectionExtendKey, SelectionMode } from '@weasel-js/select';
export type { SelectIntent, SelectionExtendKey, SelectionMode };

/** An opaque scene-node identifier. Branded so a bare string cannot stand in. */
export type NodeId = string & { readonly __brand: 'NodeId' };

export type { View };

/** Axis-aligned rectangle in world space, with the frame it is drawn in;
 *  geom's `FramedRect`. */
export type Bounds = FramedRect;


/** The selection as routing reads and writes it. */
export interface SelectionApi {
  /** Current selection. Re-renders trigger when this reference changes. */
  current: readonly NodeId[];
  /** Imperative read for use inside event callbacks (avoids stale closures). The store's own array:
   *  copy it before sorting or otherwise changing it. */
  get(): readonly NodeId[];
  /** Replace selection. */
  set(ids: readonly NodeId[]): void;
  /** Add id (`multiple` mode appends; `single` mode replaces). */
  add(id: NodeId): void;
  /** Remove id from selection. */
  remove(id: NodeId): void;
  /** Toggle id in/out of selection. */
  toggle(id: NodeId): void;
  /** Clear selection. */
  clear(): void;
  /** True if id is selected. */
  contains(id: NodeId): boolean;
  /**
   * Apply a click to the selection per the configured mode/extend key.
   * - `single`: replaces selection with `[id]`, regardless of modifiers.
   * - `multiple`: with the extend key held, toggles `id` in/out of the selection;
   *   with the range key held, selects from the range's start through `id`;
   *   otherwise replaces with `[id]`.
   *
   * A range starts from the id the last click anchored on, or from the selection's last id when
   * something else set the selection since. `between` is what the surface pressed counts as a range
   * from that start to `id` (a canvas: the nodes in the box the two span). Without it a range walks the
   * selection's configured `order`, else the scene's paint order, so it can take in ids not selected
   * now. With neither order, or with an end that is not in it, the press replaces the selection with
   * `[id]`. Apply `selectable`, when supplied, to the proposed ids before writing them to the store
   * and remembering the resulting snapshot for the range anchor.
   */
  applyClick(
    id: NodeId,
    modifiers: { shift: boolean; meta: boolean; ctrl: boolean },
    between?: (from: NodeId, to: NodeId) => readonly NodeId[],
    selectable?: (ids: readonly NodeId[]) => readonly NodeId[],
  ): void;
  /** What a click with `modifiers` would do under the configured mode and keys: the one
   *  answer every press reads, so a tool never assumes which key extends. */
  intentOf(modifiers: { shift: boolean; meta: boolean; ctrl: boolean }): SelectIntent;
  /** Pre-built methods for spreading into an adapter that needs them. */
  adapterMethods: {
    getSelection: () => readonly NodeId[];
    setSelection: (ids: readonly NodeId[]) => void;
  };
}

/**
 * Facts about the device the canvas is running on, as the eligibility rules
 * read them (`coarsePointer`, `canHover`). Deliberately not a form-factor
 * concept — there is no `isPhone` here and there should never be one.
 */
export interface DeviceProfile {
  /** `matchMedia('(pointer: coarse)')` — the primary pointer is imprecise. */
  readonly coarsePointer: boolean;
  /** `matchMedia('(hover: hover)')` — the primary pointer can hover. */
  readonly canHover: boolean;
  /** Live device pixel ratio. */
  readonly dpr: number;
  /** Multiplier for handle sizes and hit radii. Derived from `coarsePointer`
   *  unless explicitly overridden. */
  readonly targetScale: number;
}

/** Which kind of handle a recorded hit region belongs to. */
export type HandleKind = 'corner' | 'rotation' | 'anchor';

/** The geometry a hit region actually tests against, as reported to the debug
 *  sink so the overlay can draw the real shape rather than its bounding box. */
export type HitShape =
  | { kind: 'rect'; x: number; y: number; width: number; height: number; rotation?: number }
  | { kind: 'circle'; cx: number; cy: number; r: number }
  /** A world-space polygon — for a region that is a turned square on screen,
   *  which under non-uniform zoom is no rotated rect in world. */
  | { kind: 'polygon'; points: readonly { x: number; y: number }[] }
  /** A world-space path, the geometry `pathContainsPoint` tests. */
  | { kind: 'path'; path: Path };

/** What a recorded viewport change was: a translation or a scale change. */
export type ViewportMoveKind = 'pan' | 'zoom';

/** A point a snap session considered, and whether the snap landed on it. */
export interface SnapDebugCandidate {
  point: { x: number; y: number };
  accepted: boolean;
}

/** One session's debug frame. The newest writer to claim the sink is shown. */
export interface SnapDebugWriter {
  enabled(): boolean;
  write(candidates: readonly SnapDebugCandidate[]): void;
  end(): void;
}

/**
 * Where an action reports its hit math so the debug overlay can draw it. An
 * action reaches the canvas's sink as its `debug` dep; routing never calls one.
 * What an action records between paints is shown by the next paint, then
 * dropped; what a paint records is shown by that paint.
 */
export interface DebugSink {
  /** Name distinct regions that share an id and kind when recording between paints. */
  recordHitbox(id: string, kind: 'body' | 'handle' | 'rotation' | 'anchor', shape: HitShape, region?: string): void;
  /** Name distinct handles that share an id and kind when recording between paints. */
  recordHandle(id: string, position: { x: number; y: number }, kind: HandleKind, region?: string): void;
  recordBounds(id: string, bounds: Rect): void;
  recordOrigin(id: string, point: { x: number; y: number }): void;
  snapWriter(): SnapDebugWriter;
  recordLayer(id: string, label: string, space: 'world' | 'screen', index: number): void;
  /**
   * A viewport change a gesture made: the view it started from, the view it
   * produced, and the world point it held fixed — a pan's grab point, a zoom's
   * focal point — when it had one. Survives `beginFrame`; the next record
   * replaces it. Record before applying the view so synchronous paints see it.
   * Pass the same gesture object for successive samples of one ongoing gesture.
   */
  recordViewport(kind: ViewportMoveKind, from: View, to: View, anchor?: { x: number; y: number }, gesture?: object): void;
  /** Opens a paint: drops the per-paint records the previous paint showed,
   *  keeping those made since for this one to show. Called at the start of each
   *  Canvas paint. */
  beginFrame(): void;
  /**
   * Whether a node painted now would be recorded: its bounds (for bounds, ids or a highlight) or its origin. A
   * painter that would skip drawing nodes, as a tiled layer drawing from kept tiles does, draws them live while
   * this answers true. A sink without it is taken to want them.
   */
  wantsNodeRecords?(): boolean;
}

/**
 * Snapshot of modifier-key state at dispatch. Distinct from
 * `EventModifiers` in `@weasel-js/gestures`, which mirrors the DOM's
 * `altKey`/`ctrlKey` spelling; this is the kit-facing one.
 */
export interface ModifierState {
  alt: boolean;
  shift: boolean;
  meta: boolean;
  ctrl: boolean;
}

/** Which edges a resize gesture pins. `free` means the axis is unconstrained. */
export type ResizeAnchor = {
  x: 'min' | 'max' | 'free';
  y: 'min' | 'max' | 'free';
};
