import { rangeIsPressed } from '../InlineRange/pressedRanges';
import { isContextPress, isPrimaryPress } from '@weasel-js/gestures';
import { useId, useState, type ReactElement, type ReactNode } from 'react';
import { useLatest } from '@weasel-js/react';
import type { ControlDrag, ControlDragRun, ControlPress } from '@weasel-js/routing';
import { useControlDrags } from '@weasel-js/routing/react';
import { decimal, normalizeBands, type Band, type Display, type Quantity, type RangeEdge, type Retagged } from '@weasel-js/quantity';
import s from './BandEditor.module.css';
import { QuantityText } from '../QuantityText';
import type { ContinuousScaleFactory } from '@weasel-js/scale';
import { useBandAxis } from './useBandAxis';
import { maxTagged, retagBands, type BandStructure, untag } from './retag';
import { edgeRescale, RANGE_EDGE_ATTR, RangeEdgeHandle } from './RangeEdgeHandle';
import { DraftGhost } from './DraftGhost';
import { BandRuler, rulerDisplay, type BandTick } from './BandRuler';
import { BandStrip } from './BandStrip';
import type { HoldProps } from '../Disabled';
import { useControlHold } from '../Disabled/controlHold';
import { drawn as drawsNode } from '../MotifFrame/root';
import { useBandEdits } from './useBandEdits';
import { BAND_EDITOR, createBandCommands, useBandFocus } from './bandCommands';
import { useBandSelection } from './useBandSelection';

export type { Band, RangeEdge, BandTick };

/** Props for {@link BandEditor}. Disabled or read-only, no seam, edge, or band moves, and nothing splits, merges, or
 *  locks; read-only, a band can still be selected. */
export interface BandEditorProps<T, F extends Quantity = number> extends HoldProps {
  /** Ascending by `from`. `value[0].from` is normalized to `min` on read. A
   *  tagged `from` stays tagged through every edit, with its display and unit. */
  value: Band<T, F>[];
  /** `onInput`, `onChange` and `onCancel` are the kit's edit protocol (`docs/conventions.md`, "Edit callbacks"): a
   *  seam drag, a key step, a split, a merge and a lock are each one edit. Escape cancels a drag. `onCancel` also
   *  ends an edge drag, whose preview went to `onRangeInput`. */
  onInput?: (next: Band<T, Retagged<F>>[]) => void;
  onChange: (next: Band<T, Retagged<F>>[]) => void;
  onCancel?: () => void;
  min: number;
  max: number;
  /**
   * Makes `min` and `max` draggable. Dragging an end rescales the whole
   * sequence with the other end held: locked bands keep their length and the
   * rest stretch in proportion. Carries the refitted bands too, so one gesture
   * is one call, at its end — `onChange` is not called for it. Without it the
   * range is fixed and no edge handles are drawn.
   */
  onRangeChange?: (min: number, max: number, bands: Band<T, Retagged<F>>[]) => void;
  /** `onRangeChange`'s `onInput`, live during an edge drag. */
  onRangeInput?: (min: number, max: number, bands: Band<T, Retagged<F>>[]) => void;
  /** How far outward `min` and `max` may be dragged. Default unbounded. */
  limits?: readonly [number, number];
  /** Default `'log'`, which over an axis not above zero warns once in development and is drawn linear. */
  scale?: 'linear' | 'log' | ContinuousScaleFactory;
  /**
   * A tick with no `label` of its own is labeled through `display`, when given. Where labels
   * would crowd, some give way and leave their notch unlabeled; see {@link BandTick.level}.
   */
  ticks?: BandTick[];
  /**
   * How a seam's value shows and is spoken — `fraction()` makes a seam at
   * 1/12 announce `1 over 12` rather than `0.08333333333333333`. A tagged
   * `from` uses its own display instead. Default: three decimals.
   */
  display?: Display;
  /** Snap a dragged seam to a tick within ~6px. Default true; `alt` defeats it per-drag. */
  snap?: boolean;
  renderBand?: (band: Band<T, Retagged<F>>, index: number) => ReactNode;
  /** A band's name, ahead of its range in what a screen reader announces. Start it with the text `renderBand` shows, so a voice user can say what they see. Default `Band N`. */
  bandLabel?: (band: Band<T, Retagged<F>>, index: number) => string;
  /** The selected band, or null for none. Left undefined, the editor keeps the selection itself. */
  selectedIndex?: number | null;
  onSelectionChange?: (index: number) => void;
  /** Payload for a band split off an existing one. Default reuses `from` itself, so both halves hold one payload
   *  object; return a copy to give each its own. */
  splitBand?: (at: number, from: T) => T;
  label?: ReactNode;
  className?: string;
}

const SEAM_DISPLAY = decimal();

/** The caller's previews and cancel, each taking untagged bands and handing them on in the caller's tagging. */
function previewsRetagged<T, F extends Quantity>(props: BandEditorProps<T, F>, retagged: (next: Band<T>[], structure?: BandStructure) => Band<T, Retagged<F>>[]) {
  const { onInput, onRangeInput, onRangeChange } = props;
  return {
    onInput: onInput && ((next: Band<T>[], structure?: BandStructure) => onInput(retagged(next, structure))),
    onCancel: props.onCancel,
    onRangeInput: onRangeInput && ((lo: number, hi: number, next: Band<T>[]) => onRangeInput(lo, hi, retagged(next))),
    onRangeChange: onRangeChange && ((lo: number, hi: number, next: Band<T>[]) => onRangeChange(lo, hi, retagged(next))),
  };
}

function keepData<T>(_at: number, from: T): T {
  return from;
}

/**
 * Divides a numeric axis into contiguous bands and lets you drag the seams
 * between them. Each band carries a payload the consumer supplies and
 * renders through `renderBand`.
 *
 * The range is always fully covered — N bands, N−1 interior seams, no gaps and
 * no overlaps. Seams clamp at their neighbors rather than crossing, so a drag
 * can never destroy a band: removal is only ever the explicit `x` / `Delete`
 * merge. The first band has its left edge pinned to `min` and its body
 * immovable, and it has no left neighbor to merge into.
 *
 * | Gesture | Effect |
 * |---|---|
 * | drag a seam | resize the two bands either side |
 * | drag `min` / `max` | rescale the whole range, locked bands holding their length (with `onRangeChange`) |
 * | right-click a band, or `l` | lock or unlock it (with `onRangeChange`, the only thing a lock holds against) |
 * | drag a band body | move both its seams, keeping its drawn width: its span on a linear scale, its ratio on a log one |
 * | click the ruler | split the band under the pointer |
 * | `s` | split the selected band at the middle of its drawn span |
 * | `x` / `Delete` / `Backspace` | merge the selected band into its left neighbor |
 * | click a band | select it |
 * | `←` `→` on a focused seam | move it by one step; `shift` for ten |
 */
export function BandEditor<T, F extends Quantity = number>(given: BandEditorProps<T, F>): ReactElement {
  // The bands are buttons, which take no aria-readonly; the range ends add it for their slider role.
  const hold = useControlHold(given, { readonlyRole: false });
  const props = hold.callbacks(given, { looks: ['onSelectionChange'] });
  const { value: tagged, display = SEAM_DISPLAY, min, max, limits, scale, ticks, renderBand, bandLabel, label, className } = props;
  const { selectedIndex, onSelectionChange } = useBandSelection(props);
  const snap = props.snap ?? true;
  const splitBand = props.splitBand ?? keepData;

  const labelId = useId();
  const labeled = drawsNode(label);
  const value = tagged.map(untag);
  const retagged = (next: Band<T>[], structure?: BandStructure): Band<T, Retagged<F>>[] => retagBands(tagged, next, structure);
  const onChange = (next: Band<T>[], structure?: BandStructure) => props.onChange(retagged(next, structure));
  const committed = normalizeBands(value, min, max);
  const focus = useBandFocus(committed, selectedIndex, onSelectionChange);
  const { drag, drawn, bandStep, editing: editingBands, seamInput, seamCommit, seamCancel, rangeRun, rangeStep } = useBandEdits<T>({
    committed, min, max, refuses: hold.refuses, onChange, ...previewsRetagged(props, retagged),
  });
  const editing = (): boolean => editingBands() || rangeIsPressed(
    focus.rootRef.current?.querySelector('[data-band-strip] [data-slider-track]') ?? null,
  );
  // Every edit reads `committed`, whatever is drawn.
  const shown = retagged(drawn.bands);
  const {
    trackRef, sc, unit: axis, lo, hi, axisMin, axisMax, bandScale, toUnit, fromUnit, snapRadiusPx, valueAt, rawUnitAt, pointerUnit,
  } = useBandAxis({ scale, axis: drawn.axis, range: drawn.range, snap, ticks });

  // The band handlers go to the strip as they are named.
  const { splitAt, onRootKeyDown, ...bandHandlers } = createBandCommands({
    committed, min, max, selectedIndex, onSelectionChange, onChange: bandStep,
    canLock: !!props.onRangeChange, splitBand, toUnit, fromUnit, focus, editing,
  });

  const maxShown = maxTagged(shown, hi);

  const edgeProps = {
    committed, min, max, limits, scale: sc, display, toUnit, hold, onStep: (edit: Parameters<typeof rangeStep>[0]) => { if (!editing()) rangeStep(edit); },
  };
  // On the editor rather than each end, which can stop being drawn mid-drag. The strip's own drags have already had
  // their say by the time a press comes here.
  const liveLimits = useLatest(limits);
  const beginEdge = useLatest((press: ControlPress): ControlDragRun | null => {
    const mark = press.element.closest(`[${RANGE_EDGE_ATTR}]`);
    if (editing() || !mark || mark.closest(`[${BAND_EDITOR}]`) !== focus.rootRef.current) return null;
    const edge = mark.getAttribute(RANGE_EDGE_ATTR) as RangeEdge;
    const start = edge === 'min' ? 0 : 1;
    const offset = start - rawUnitAt(press.at.x);
    let bounds = liveLimits.current;
    let rescale = edgeRescale({ ...edgeProps, edge, limits: bounds });
    return rangeRun(edge, (clientX, alt) => {
      const latest = liveLimits.current;
      if (bounds?.[0] !== latest?.[0] || bounds?.[1] !== latest?.[1]) {
        bounds = latest;
        rescale = edgeRescale({ ...edgeProps, edge, limits: bounds });
      }
      return rescale.fit(clientX === press.at.x ? start : pointerUnit(clientX, alt, offset));
    });
  });
  const splitRuler = useLatest((at: number): void => {
    if (!hold.refuses && !editing()) splitAt(at);
  });
  const beginRuler = useLatest((press: ControlPress): ControlDragRun | null => {
    if (hold.refuses || editing() || !isPrimaryPress(press.event) || isContextPress(press.event)
      || press.element.closest('[data-band-ruler]') !== trackRef.current
      || press.element.closest(`[${BAND_EDITOR}]`) !== focus.rootRef.current) return null;
    const at = valueAt(press.at.x, press.event.altKey);
    return {
      move() {},
      end(_how, _release, why) {
        if (why === 'click') splitRuler.current(at);
      },
    };
  });
  const [drags] = useState((): ControlDrag[] => [
    { id: 'band.ruler.split', label: 'Split band', opens: 'travel', begin: (press) => beginRuler.current(press) },
    { id: 'band.range.move', label: 'Move range end', opens: 'press', begin: (press) => beginEdge.current(press) },
  ]);
  useControlDrags(focus.rootRef, drags);
  const edgeHandle = (edge: RangeEdge): ReactNode => (
    <RangeEdgeHandle
      {...edgeProps}
      edge={edge}
      at={edge === 'min' ? lo : hi}
      tagged={edge === 'min' ? shown[0]?.from : maxShown}
    />
  );

  return hold.wrap(
    <div
      ref={focus.rootRef}
      {...{ [BAND_EDITOR]: '' }}
      className={[s.root, className].filter(Boolean).join(' ')} role="group"
      aria-label={labeled && typeof label === 'string' ? label : undefined}
      aria-labelledby={labeled && typeof label !== 'string' ? labelId : undefined}
      onKeyDown={hold.gate(onRootKeyDown)}
      data-dragging={drag ? (drag.ghost && 'from' in drag.ghost ? 'band' : 'seam') : undefined} data-held={hold.held}
    >
      {labeled && <div id={labelId} className={s.label}>{label}</div>}
      <BandRuler
        ref={trackRef}
        scale={axis}
        ticks={ticks?.filter((tick) => tick.at >= axisMin && tick.at <= axisMax)}
        display={props.display}
        ends={
          props.onRangeChange && [
            { edge: 'min', at: lo, label: <QuantityText value={shown[0]?.from ?? lo} display={rulerDisplay(display)} mute /> },
            { edge: 'max', at: hi, label: <QuantityText value={maxShown} display={rulerDisplay(display)} mute /> },
          ]
        }
      />
      <div className={s.bands}>
        {props.onRangeChange && edgeHandle('min')}
        <BandStrip
          bands={drawn.bands}
          shown={shown}
          lo={lo}
          hi={hi}
          scale={bandScale}
          toUnit={toUnit}
          fromUnit={fromUnit}
          snapTo={snap && ticks && ticks.length > 0 ? ticks.map((tick) => tick.at) : undefined}
          snapPx={snapRadiusPx}
          display={display}
          selectedIndex={selectedIndex}
          renderBand={renderBand}
          bandLabel={bandLabel}
          {...bandHandlers}
          hold={hold}
          onInput={seamInput}
          onChange={seamCommit}
          onCancel={seamCancel}
        />
        {props.onRangeChange && edgeHandle('max')}
        {drag?.ghost && <DraftGhost ghost={drag.ghost} toUnit={toUnit} />}
      </div>
    </div>
  );
}
