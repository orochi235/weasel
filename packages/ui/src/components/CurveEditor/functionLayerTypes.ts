import type { ColorSource } from '@weasel-js/paint';
import type { ReactNode } from 'react';
import type { InterpolationMode } from '@weasel-js/geom';

/** One anchor of a curve, in model space. */
export interface ControlPoint {
  x: number;
  y: number;
  /** When true, this control point can't be moved or deleted by the
   *  user. Render as a smaller diamond with locked styling. */
  locked?: boolean;
  /** Names this point across a consumer's edits: a drag follows the point with this id through a list that was copied
   *  or reordered, and ends when none has it. Without one, a drag follows the point object, else its place while the
   *  list keeps its length. */
  id?: string;
}

/**
 * Whether a curve's points keep their x order, ascending or descending. In `'1d'` an anchor cannot be
 * dragged past its neighbors and a new point is inserted at its x position;
 * in `'2d'` points are free to move anywhere and keep their list order.
 */
export type CurveDomain = '1d' | '2d';
/**
 * How much of a curve's first and last anchor the user may move: everything,
 * only their y, or nothing.
 */
export type EndpointMode = 'free' | 'pinned-x' | 'pinned-both';
/**
 * Where a click adds a new anchor — on the curve itself where it is drawn
 * (anywhere in the plot while fewer than two anchors make no curve, drawn
 * or not), anywhere in the plot, or nowhere.
 */
export type AddPointMode = 'click-curve' | 'click-empty' | 'never';

/**
 * What a `renderAnchor` function is given for one anchor: the point, its
 * index, its position in plot space (`cx`/`cy`), and the states that change
 * how it should look.
 */
export interface AnchorRenderCtx {
  point: ControlPoint;
  index: number;
  cx: number;
  cy: number;
  active: boolean;
  locked: boolean;
  pinned: boolean;
  endpoint: boolean;
}

/**
 * Per-instance curve-rendering overrides. Currently empty — passing `{}`
 * means "draw the curve", and `false`/`null` means don't.
 */
export type CurveSettings = object;

/** Shades the region between the curve and one edge of the plot. */
export interface FillSettings {
  side: 'below' | 'above';
  color?: ColorSource;
}

/** Options for {@link createFunctionLayer}. */
export interface FunctionLayerOptions {
  /** Layer id, the group's `data-layer-id`; default `'function'`. */
  id?: string;
  domain?: CurveDomain;
  endpoints?: EndpointMode;
  interpolation?: InterpolationMode;
  constrain?: 'none' | 'function';
  addPointMode?: AddPointMode;
  /** Vertical arrow step in model units, counted from the lower bound. Default: one hundredth of the range. */
  yKeyStep?: number;
  minPoints?: number;
  maxPoints?: number;
  curve?: CurveSettings | false | null;
  fill?: FillSettings | false | null;
  /** Leave undrawn, and out of reach of a press, each anchor the user cannot move: a locked one, and a
   *  `'pinned-both'` endpoint. A `'pinned-x'` endpoint still moves in y, so it stays. */
  hideNonInteractive?: boolean;
  renderAnchor?: (info: AnchorRenderCtx) => ReactNode;
  /** When false, the layer renders the curve+fill but doesn't render
   *  anchors and doesn't accept pointer input. For derived read-only
   *  curves (e.g. plotting f'(x) alongside f(x)). Default true. */
  interactive?: boolean;
  /** The x range the layer's anchors are dragged, nudged and added in, inside the plot's. Defaults
   *  to the editor's modelRange x. Use this to constrain a layer to a
   *  sub-range of the plot (e.g. a bevel curve occupying x ∈ [0, b]
   *  while the editor's xRange is [0, halfWidth]). A `'pinned-x'` endpoint
   *  keeps its own x whatever this says. */
  xClamp?: readonly [number, number];
  /** Names the curve in each anchor's accessible name. Default `'Point'`. */
  label?: string;
}

/**
 * The state a function layer owns. Treat it as opaque and round-trip it
 * through the layer's `onChange`; `points` is the part worth
 * reading.
 */
export interface FunctionLayerState {
  points: readonly ControlPoint[];
  /** Layer-internal: the index of the anchor currently being dragged.
   *  Cleared between gestures. Consumers treat the whole state as
   *  opaque and round-trip it via the layer's `onChange`. */
  activeIndex: number | null;
}
