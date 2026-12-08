import type { LoupeMode, LoupePoint } from '@weasel-js/loupe';
import type { ViewportSize } from '../../canvas/worldSpec';
import type { ViewTransform2D } from '../../instrument/types';

/** What a `<LensRegion render>` is handed: the camera to draw the content through again. */
export interface LoupeRenderArgs {
  /** The trial's own camera composed with the magnification, about the aimed
   *  point — so drawing the same content through it magnifies in place. */
  view: ViewTransform2D;
  /** The magnification on its own, for whatever must not scale with the
   *  camera. */
  factor: number;
  mode: LoupeMode;
  /** The size of the viewport `view` is written for: the trial's content well,
   *  not the lens. The lens shows a circle cut out of it. */
  size: ViewportSize;
}

/** The outline of a lens. On a box that is not square, `'circle'` is an ellipse. */
export type LoupeShape = 'circle' | 'square';

/** Where a host puts the lens for one aim, in the host's own CSS px. */
export interface LoupePlacement {
  /** Where the lens is drawn: the middle of its box. */
  center: LoupePoint;
  /** The host point the lens shows at its middle. Omitted, `center`; it
   *  differs when a lens is moved to stay on the host but keeps showing what
   *  it was placed over. */
  shows?: LoupePoint;
  width: number;
  height: number;
  /** The magnification for this placement. Omitted, the wheel's. */
  factor?: number;
}

/** Where a lens is drawn and what it shows, once `place` has had its say. */
export interface LoupeLens {
  /** Where the lens is drawn: the middle of its box. */
  center: LoupePoint;
  /** The host point the lens shows at its middle. */
  shows: LoupePoint;
  width: number;
  height: number;
  /** What it magnifies by: the wheel's, unless `place` chose another. */
  factor: number;
  shape: LoupeShape;
}

/** What `place` is asked with. */
export interface LoupePlaceArgs {
  aim: LoupePoint;
  factor: number;
}

/** How a lite lens magnifies and where it goes. Its interior comes from a `LensSource`. */
export interface LoupeOptions {
  /** Opening magnification, clamped to the bounds below. Default 6. */
  factor?: number;
  /** What the wheel clamps to. Defaults 2 and 32. */
  minFactor?: number;
  maxFactor?: number;
  /** `'vector'` (default) re-renders the content magnified; `'pixel'` blows up
   *  the pixels the instrument presented. A lens over a lab's regions routes the
   *  region's Live source first under `'vector'` and its Pixels source first under
   *  `'pixel'`, each falling back to the other; an explicit `source` shows what it
   *  shows whatever the mode. */
  mode?: LoupeMode;
  /** Lens diameter in CSS px. Default 200. */
  diameter?: number;
  /** Default `'circle'`. */
  shape?: LoupeShape;
  /**
   * Puts the lens somewhere other than a `diameter` box on the aim: the lens is
   * drawn with the returned box centered on `center`, and shows what is around
   * `shows` (or `center`) magnified by the returned `factor`, or by the wheel's when it
   * returns none. `factor` in the argument is always the wheel's, so a host
   * lowering it to fit something in keeps the wheel as the ceiling. Returning
   * `null` keeps the default. It is
   * called while the lens renders, so a host whose content moves under a still
   * pointer re-renders the lens to re-place it. The color under the aim is
   * still the one `onColorChange` reports.
   */
  place?: (at: LoupePlaceArgs) => LoupePlacement | null;
  /**
   * Draw only the lens's outline — ring, shadow, shape — and leave its inside
   * empty, so whatever is under it shows through: for a host that draws the
   * magnified view itself, into the box `onLens` reports. The source still
   * answers `onColorChange`. Under a tiled surface,
   * each move invalidates the tiles under the box it left and the box it now
   * covers, so the host redraws those and no others.
   */
  hollow?: boolean;
  /**
   * Called with where the lens is drawn and what it shows, in host CSS px,
   * whenever that changes — an aim, the wheel, `place`, `shape` — and with
   * `null` when a lens that was up goes away.
   */
  onLens?: (lens: LoupeLens | null) => void;
  /** Held for a momentary peek while the loupe is off. Default `'Alt'`; `null`
   *  turns hold-to-peek off. Matched against `KeyboardEvent.key`. */
  peekKey?: string | null;
  /** Called with the color under the aim, wherever the lens's source can say; `null` where it can't, or where
   *  nothing is drawn under the aim. */
  onColorChange?: (hex: string | null) => void;
}

/** {@link LoupeOptions} with every default filled in. */
export interface ResolvedLoupe {
  onColorChange?: (hex: string | null) => void;
  factor: number;
  minFactor: number;
  maxFactor: number;
  mode: LoupeMode;
  diameter: number;
  shape: LoupeShape;
  place?: (at: LoupePlaceArgs) => LoupePlacement | null;
  hollow: boolean;
  onLens?: (lens: LoupeLens | null) => void;
  peekKey: string | null;
}

/** What `resolveLoupe` fills in for anything a declaration leaves unset. */
export const LOUPE_DEFAULTS = {
  factor: 6,
  minFactor: 2,
  maxFactor: 32,
  mode: 'vector',
  diameter: 200,
  shape: 'circle',
  hollow: false,
  peekKey: 'Alt',
} as const satisfies Omit<ResolvedLoupe, 'onColorChange' | 'place' | 'onLens'>;

/** `options` with every default filled in and `factor` clamped to `[minFactor, maxFactor]`. */
export function resolveLoupe(options: LoupeOptions = {}): ResolvedLoupe {
  const minFactor = options.minFactor ?? LOUPE_DEFAULTS.minFactor;
  const maxFactor = options.maxFactor ?? LOUPE_DEFAULTS.maxFactor;
  return {
    onColorChange: options.onColorChange,
    minFactor,
    maxFactor,
    factor: Math.min(maxFactor, Math.max(minFactor, options.factor ?? LOUPE_DEFAULTS.factor)),
    diameter: options.diameter ?? LOUPE_DEFAULTS.diameter,
    shape: options.shape ?? LOUPE_DEFAULTS.shape,
    place: options.place,
    hollow: options.hollow ?? LOUPE_DEFAULTS.hollow,
    onLens: options.onLens,
    peekKey: options.peekKey === undefined ? LOUPE_DEFAULTS.peekKey : options.peekKey,
    mode: options.mode ?? LOUPE_DEFAULTS.mode,
  };
}
