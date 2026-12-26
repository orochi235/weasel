import type { ReactNode } from 'react';
import type { TrackRun } from '@weasel-js/geom';
import type { SliderStop as Stop } from '@weasel-js/ui-input';
import type { Display, Endless, Quantity, Retagged } from '@weasel-js/quantity';
import type { ContinuousScaleFactory } from '@weasel-js/scale';
import type { HoldProps } from '../Disabled';

/**
 * Passed to a custom thumb renderer: the thumb box in CSS px as it is laid
 * out, and whether this thumb is the one being dragged. The box is 0 by 0 on
 * the render before the first layout, which is never painted.
 */
export type ThumbRenderCtx = {
  width: number;
  height: number;
  active: boolean;
};

/** The box a thumb draws: a `tab` spanning the track, a `dot` centered on it, or a `notched` pentagon. */
export type ThumbBox = 'tab' | 'dot' | 'notched';

/**
 * A thumb's appearance: one of the boxes, `tab` by default, with the thumb's
 * `label` in it, or a custom renderer for what goes in the box instead. `box`
 * says which box that is, `tab` by default.
 */
export type ThumbShape = ThumbBox | { render: (ctx: ThumbRenderCtx) => ReactNode; box?: ThumbBox };

/** The box a thumb of `shape` draws. */
export const thumbBoxOf = (shape: ThumbShape | undefined): ThumbBox => (typeof shape === 'object' ? shape.box : shape) ?? 'tab';

/**
 * One handle on a {@link Slider}. `bounds` narrows the range this particular
 * thumb may move within, either fixed or computed from the current thumb
 * list, whether it is dragged, stepped by a key, or moved with others in a
 * region or shift-all drag.
 *
 * `value` is a bare number, or with `Thumb<Tagged>` a tagged one, which every
 * edit hands back with its unit and display.
 */
export type Thumb<F extends Quantity = number> = {
  value: F;
  /** Tells this thumb from the others, unique among them. With ids, a drag follows its thumb when the list is reordered
   *  or changes length under it; without them the drag holds an index, and ends if the length changes. */
  id?: string;
  label?: string;
  shape?: ThumbShape;
  bounds?: [number, number] | ((ctx: BoundsCtx) => [number, number]);
  /**
   * Spoken form of `value`, published as `aria-valuetext`. Required by ARIA
   * whenever `value` is not the quantity the user is choosing — an index into
   * a value list, a log-scaled position — since `aria-valuenow` alone then
   * announces a number that means nothing.
   *
   * A function is called with the value the thumb shows, in the terms `value`
   * is given in, so the text follows a drag or a key press while `value` itself
   * waits for the commit. It is declared as a method so its parameter is
   * bivariant, and a thumb of bare numbers still passes for one of any quantity.
   */
  valueText?: string | { valueText(value: F): string }['valueText'];
};

/**
 * A thumb as a {@link Slider} hands it back: `T` with its value widened to a plain number, or a tagged one around a plain
 * number, since an edit can write any number there (`{ value: 0 | 100 }` comes back as `{ value: number }`). `T` is never
 * inferred from here: a slider's thumb type comes from its `thumbs`. A value typed `any`, as TypeScript erases `T` to
 * when it compares `Slider`'s overloads, reads as a plain number, so `Parameters<typeof Slider>` still has a match.
 */
export type RetaggedThumb<T extends Thumb<Quantity>> = Omit<NoInfer<T>, 'value'> & {
  value: 0 extends 1 & NoInfer<T>['value'] ? number : Retagged<NoInfer<T>['value']>;
};

/**
 * Passed to a thumb's `bounds` function: the full thumb list and this thumb's
 * index in it, so a bound can be expressed relative to its neighbors. Each
 * `value` here is the bare amount, whatever the thumb was given.
 */
export type BoundsCtx = {
  thumbs: readonly Thumb[];
  index: number;
};

/**
 * Passed to `renderTrack`: the track's width in CSS px, a mapping from a
 * slider value to its 0..1 position along the value span, and the CSS `left`
 * (a `calc()` against the painted box's width) of a 0..1 fraction of that
 * span, from the box's left edge under `direction: rtl` as well. A painter places everything that must line up with the thumbs
 * through `fractionToPosition`: under `thumbFit: 'inside'` the span stops half
 * a thumb short of each end of the track.
 *
 * `shape` is the value span as a run in the painted layer's px, in reading
 * order: `shape.at(valueToFraction(v))` is where a thumb at `v` sits, on a
 * line or a curve. When `along` is set the slider sits inside an `Along` and
 * lies along its shape, a line one included: the run's `shape`, `from` and `to` place the span on the
 * whole band, which runs past it under `thumbFit: 'inside'`, `trackWidth` is
 * the run's length, and `fractionToPosition` means nothing; a painter there
 * draws through `shape`.
 */
export type TrackCtx = {
  shape: TrackRun;
  trackWidth: number;
  valueToFraction: (v: number) => number;
  fractionToPosition: (f: number) => string;
  along: boolean;
};

/**
 * Passed to `renderRegion`: one stretch of track between neighboring thumbs,
 * as values. Region `i` runs from thumb `i - 1` to thumb `i` in list order, so
 * region 0 starts at `min` and region `thumbs.length` ends at `max`.
 */
export type SliderRegionCtx = {
  index: number;
  from: number;
  to: number;
};

/** A {@link Slider} stop that carries a label, drawn under the track at the stop. */
export type SliderStop = Stop<ReactNode>;

/**
 * Props for {@link Slider}.
 *
 * `onInput`, `onChange` and `onCancel` follow the kit's edit protocol (`docs/conventions.md`, "Edit callbacks"): a
 * drag, a key step, a track press and an added or removed thumb are each one edit. Escape cancels a drag.
 *
 * `stops` are attractors: a drag that passes within a few pixels of one lands
 * on it, and the arrow keys move stop to stop. `step` still quantizes the
 * values between them. Each one is drawn on the track as a mark; pass
 * `showStops: false` for a track whose own paint already reads as the stops.
 * A stop given as a {@link SliderStop} with a `label` gets that label drawn
 * under it; `stopLabels` narrows the row to the two ends or turns it off.
 *
 * `snap: 'strict'` makes every stop a detent the thumb must rest on: drags,
 * track presses and keys land only on one inside its bounds, and `step` no
 * longer applies, so an ordered thumb reaches any stop short of its neighbor's.
 * `spacing: 'even'` places the stops at equal intervals, runs the track from
 * the first stop to the last, and maps values linearly within each gap. Both
 * need stops; with fewer than two, `'even'` falls back to linear.
 *
 * `trackClick: 'move-nearest'` makes a press on bare track send the closest
 * thumb there, focus it, and continue as a drag. It is the default for a
 * single thumb. With several it defaults to `'none'`; `onAddThumb`, where it
 * is set, keeps the track press.
 *
 * `keyStep` takes over the arrow and Page keys, for a track whose values are
 * not what the user counts in (a logarithmic one, say): it returns where a
 * thumb lands `steps` key presses away. Home and End still go to the ends.
 *
 * `constraint: 'ordered'` keeps thumbs from crossing each other. Supplying
 * `onAddThumb` makes a click on empty track create a thumb (in value order under
 * `'ordered'`, otherwise appended), and supplying
 * `onRemoveThumb` lets a right-click or a drag off the track remove one —
 * both callbacks can decline by returning `null`/`false`. `allowShiftAll`
 * makes shift-drag translate every thumb together, each rounded onto the `step`
 * grid by itself, and under `snap: 'strict'` each the same number of stops on;
 * the first thumb to meet a track end or its own `bounds` stops them all.
 *
 * `renderRegion` draws something across each stretch of track between
 * neighboring thumbs, and before the first and after the last, in the tab
 * order between the thumbs either side of it. It suits thumbs kept in order,
 * by `constraint: 'ordered'` or by their `bounds`, and is drawn only on a
 * straight track. `regionDrag` makes a drag on a region between two thumbs
 * move both of them: one lands on a stop or the `step` grid and the other is
 * carried the same track distance, so the region keeps its span, and under
 * `snap: 'strict'` each moves the same number of stops, so the span may change.
 * Under `constraint: 'ordered'` the two keep off their outer neighbors; free,
 * only the track and their own `bounds` hold them, as they hold a free thumb.
 * Thumbs moved together land only where every one of them may rest; a press that does not
 * travel past the drag threshold is left as a click on what the region drew,
 * and a press on a region is never a track press. Without `regionDrag`, a
 * press on a control a region drew (a button, a link) is left to it, and a
 * press elsewhere on a region is a track press.
 *
 * `scale` maps values onto the track some other way than linearly: it is
 * called with `{ domain: [min, max], range: [0, 1] }`, so `logScale` from
 * `@weasel-js/scale` gives even ratios even steps. The arrow keys still
 * step by value; pass `keyStep` to step along the track instead.
 *
 * With neither `onInput` nor `onChange` it only displays: every press and key is left to the page.
 *
 * `disabled` and `readOnly`, from its own props or a `Disabled` or `ReadOnly` scope, refuse every drag, key step,
 * and press. Held for a reason, or read-only, its thumbs stay focusable and describe why; disabled with no reason
 * anywhere, they leave the tab order.
 *
 * `thumbFit: 'inside'`, the default, runs the value span half a thumb short of
 * each end of the track, so a thumb at `min` or `max` sits flush with the
 * track's edge. `'overhang'` runs the span edge to edge and centers an end
 * thumb on the edge.
 */
export type SliderProps<T extends Thumb<Quantity> = Thumb> = HoldProps & {
  thumbs: readonly T[];
  onInput?: (next: RetaggedThumb<T>[]) => void;
  onChange?: (next: RetaggedThumb<T>[]) => void;
  min: number;
  max: number;
  step?: number;
  /** The value `steps` key presses from `thumb`: 1 or -1 for an arrow key, 10
   *  or -10 with shift or for a Page key. The result is still held to the
   *  track, the thumb's bounds, and `constraint`, and under `snap: 'strict'`
   *  lands on the nearest stop within them. */
  keyStep?: (thumb: RetaggedThumb<T>, steps: number, index: number) => number;
  stops?: readonly (number | SliderStop)[];
  showStops?: boolean;
  /** How close a drag has to come to a stop, in px, to land on it. Default the
   *  `targets.sliderStopSnapPx` kit setting. Holding alt through a drag
   *  defeats a magnetic stop. */
  stopSnapPx?: number;
  stopLabels?: 'all' | 'ends' | 'none';
  snap?: 'magnetic' | 'strict';
  spacing?: 'linear' | 'even';
  trackClick?: 'none' | 'move-nearest';
  constraint?: 'free' | 'ordered';
  onAddThumb?: (atValue: number) => T | null;
  onRemoveThumb?: (index: number) => boolean;
  allowShiftAll?: boolean;
  renderTrack?: (ctx: TrackCtx) => ReactNode;
  renderRegion?: (ctx: SliderRegionCtx) => ReactNode;
  regionDrag?: boolean;
  /** Not under `spacing: 'even'`, which places values by its stops. Default linear. */
  scale?: ContinuousScaleFactory;
  /** A drag ended with nothing to keep: Escape, a canceled pointer, a lost origin, an unmount, the thumb removed or the
   *  slider held under it, or a release where it began. */
  onCancel?: () => void;
  /** Called alone where a cancel would send `onInput` the start and then `onCancel`, for a caller that puts the start back
   *  itself and tells that from a move back to it. {@link useDetents} does. */
  onRollback?: () => void;
  thumbFit?: 'inside' | 'overhang';
  /** The track's height: a number in px, or a CSS length such as `var(--wzl-slider-track-h)`. On a curve it defaults to
   *  half the stop ticks' length, which `--rp-tick-length` sets (14px). */
  trackHeight?: number | string;
  /** The thumb's width, and a dot's height: a number in px, or a CSS length. */
  thumbSize?: number | string;
  /** The shape of every thumb that names none of its own. Default `tab`. */
  thumbShape?: ThumbShape;
  renderReadout?: (thumb: RetaggedThumb<T>, index: number) => ReactNode;
  /** How a thumb's value shows in the default readout and is spoken as its
   *  `aria-valuetext` when the thumb gives no `valueText` of its own. Default:
   *  three decimals shown; a thumb resting on a labeled stop speaks the stop's
   *  label, and one elsewhere nothing beyond `aria-valuenow`. */
  display?: Display;
  /** Where each thumb's value shows. On a curved track `'inline-after'` is drawn as `'below-thumb'`, there being no row beside a curve. */
  readoutPlacement?: 'none' | 'inline-after' | 'below-thumb';
  /** Which end gets a stop for infinity, one `step` beyond `min` or `max`
   *  (under `spacing: 'even'`, one stop beyond the first or last): a thumb
   *  there reports `Infinity` (`-Infinity` below `min`), and a thumb given
   *  ±Infinity sits there. Its readout and spoken text are `display`'s word
   *  for infinity — `withInfinity(unit('ms'), 'never')` — else `∞`. */
  endless?: Endless;
  'aria-label'?: string;
  /** The element naming the slider. Inside a `Field`, with neither this nor `aria-label`, the field's label names it. */
  'aria-labelledby'?: string;
  'aria-describedby'?: string;
  className?: string;
};

/** A slider's props as its body takes them, its thumbs' values plain numbers, so what it hands back is `T` itself. */
export type PlainSliderProps<T extends Thumb> = Omit<SliderProps<T>, 'onInput' | 'onChange' | 'keyStep' | 'renderReadout'> & {
  onInput?: (next: T[]) => void;
  onChange?: (next: T[]) => void;
  keyStep?: (thumb: T, steps: number, index: number) => number;
  renderReadout?: (thumb: T, index: number) => ReactNode;
};
