import { useLayoutEffect, useMemo, useRef, type CSSProperties, type ReactElement, type ReactNode, type RefObject } from 'react';
import { colorRampKey, type GradStop, type GradientPaint, type Paint } from '@weasel-js/paint';
import { useStableByContent } from '@weasel-js/react';
import { compositeKey, identityKeyOf } from '@weasel-js/registry';
import { Slider } from '../Slider';
import { POSITION_FORMAT, StopEditor } from './StopEditor';
import { stopOffsets, stopOrder, useStopSelection } from './useStopSelection';
import s from './GradientStops.module.css';
import { useFieldLocale } from '../../useFieldLocale';
import { useControlEdits } from '../../useControlEdits';
import { pressedRangeIn } from '../InlineRange/pressedRanges';
import { useFocusAfterCommit } from './useFocusAfterCommit';
import { finishColorPicksWithin } from '../ColorField/usePickerClose';
import { stopTrack } from './stopTrack';
import { addedStopColor, readableStopColor } from './stopColors';
import { STOPS, stopPart } from './stopParts';
import { useTrackEdit, type StopThumb } from './useTrackEdit';

/** Fewer than two stops is not a gradient any renderer can ramp between. */
const MIN_STOPS = 2;

const HANDLE = '[role="slider"]';

/** A handle's face: the stop's own color over the checker, so a translucent stop reads as one. */
function StopFace({ color, selected, dragged }: { color: string; selected: boolean; dragged: boolean }): ReactElement {
  return (
    <span
      className={s.stop}
      data-stop=""
      data-selected={selected ? '' : undefined}
      data-dragged={dragged ? '' : undefined}
      style={{ '--stop': readableStopColor(color) } as CSSProperties}
    />
  );
}

/** One handle per stop, in `stops`' order, each named by its place along the gradient. */
function stopThumbs(
  stops: readonly GradStop[], offsets: readonly number[], order: number[], selected: number, position: Intl.NumberFormat,
): StopThumb[] {
  return stops.map((stop, index) => ({
    value: offsets[index]!,
    stop: index,
    color: stop.color,
    label: String(order.indexOf(index) + 1),
    valueText: position.format(offsets[index]!),
    shape: { render: ({ active }) => <StopFace color={stop.color} selected={index === selected} dragged={active} /> },
  }));
}

/** Props for {@link GradientStops}. */
export interface GradientStopsProps {
  value: GradientPaint;
  owner?: unknown;
  /** Drawn under the stop editor: the blend-space switch, when the editor shows one. */
  spaceBar: ReactNode;
  selectedStop?: number;
  onSelectionChange?: (index: number) => void;
  /** The editor around this is inert, so nothing here can be removed. */
  disabled?: boolean;
  /** A read-only scope holds the editor: the stops' own controls refuse their edits, and nothing is removed. */
  readOnly?: boolean;
  onInput?: (next: Paint) => void;
  onChange: (next: Paint) => void;
  onCancel?: () => void;
}

/**
 * The stops of a linear, radial or conic gradient: a track carrying one handle
 * per stop, and under it the editor for the one selected stop. A handle is
 * selected by taking focus, which a press on it gives it.
 */
export function GradientStops(props: GradientStopsProps): ReactElement {
  const { spaceBar } = props;
  const positionInput = useRef<HTMLInputElement>(null);
  const beforeInsert = useRef<{ value: GradientPaint } | null>(null);
  const { shown: value, edits } = useControlEdits<GradientPaint>(props.value, {
    onInput: props.onInput,
    onChange: (next) => {
      if (beforeInsert.current) beforeInsert.current.value = next;
      focusNext.committed(next.stops);
      props.onChange(next);
    },
    onCancel: props.onCancel,
  }, { refuses: props.disabled || props.readOnly, owner: props.owner });
  const stops = value.stops;
  const offsets = stopOffsets(stops);
  const order = stopOrder(stops);
  const locale = useFieldLocale();
  const position = useMemo(() => new Intl.NumberFormat(locale, POSITION_FORMAT), [locale]);
  const { selected, select, afterRemoval } = useStopSelection(stops, props.selectedStop, props.onSelectionChange);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const handleEls = (): HTMLElement[] => trackHandles(trackRef.current);
  const { focusNext, landing } = useHandleLanding(stops, rootRef, handleEls, select);

  // A press on the track or on the opacity has the gradient from the moment it lands, before its drag has moved anything.
  // A typed position is left out: the press that takes its focus is what commits it.
  const pressed = (): Element | null => pressedRangeIn(rootRef.current);
  const onTrack = (range: Element): boolean => trackRef.current?.contains(range) ?? false;
  const track = useTrackEdit(edits, stops, () => {
    const range = pressed();
    return range !== null && !onTrack(range);
  }, removeThrough, insert);
  const color = edits.nested<string | null>('color', () => {
    const range = pressed();
    return range !== null && onTrack(range) ? null : edits.begin(stopPart(stops, selected, 'color'));
  });

  const removable = !props.disabled && !props.readOnly && stops.length > MIN_STOPS;
  function removeThrough(index: number, commit: () => void, refocus = false): void {
    const { next, lost } = afterRemoval(index);
    const track = trackRef.current;
    const focus = refocus || (track?.contains((track.getRootNode() as Document | ShadowRoot).activeElement) ?? false);
    focusNext.during({ from: props.value.stops, index: next, how: { focus, report: lost }, removed: index }, commit);
  }

  const settlePending = (base: { value: GradientPaint }): void => settleOpenEdits(rootRef.current, positionInput.current, beforeInsert, base);
  const canInsert = (): boolean => {
    if (pressed()) return false;
    if (edits.active) settlePending({ value });
    return !edits.active;
  };

  function insert(at: number): void {
    if (pressed()) return;
    const base = { value };
    settlePending(base);
    if (edits.active) return;
    const from = base.value.stops;
    const next = [...from, { offset: at, color: addedStopColor(base.value, at) }];
    focusNext.during({ from: props.value.stops, index: from.length, how: { focus: true, report: false } }, () => edits.step(next, STOPS));
  }

  const remove = (index: number, refocus: boolean): void => {
    if (!removable || edits.active || pressed()) return;
    removeThrough(index, () => edits.step(null, stopPart(stops, index, 'offset')), refocus);
  };

  const thumbs = stopThumbs(stops, offsets, order, selected, position);

  return (
    <div ref={rootRef} className={s.stops} onFocus={(e) => {
      if (landing.current) return;
      const index = handleEls().indexOf(e.target as HTMLElement);
      focusNext.moved(index < 0 ? selected : index);
      if (index >= 0) select(index);
    }}>
      <GradientStopTrack
        rootRef={rootRef}
        trackRef={trackRef}
        ramp={value}
        thumbs={thumbs}
        track={track}
        removable={removable}
        canInsert={canInsert}
        remove={(index) => remove(index, true)}
      />

      {/* Keyed by the owner and the stop, so a selection or owner change mid-edit unmounts the fields, canceling their edit,
          a typed position's draft with it, on the stop it began on. */}
      {stops.length > 0 && <StopEditor
        key={compositeKey([identityKeyOf(props.owner), selected])}
        positionInput={positionInput}
        position={position}
        positionKeysHeld={() => pressed() !== null}
        stop={{ ...stops[selected], offset: offsets[selected]! }}
        place={order.indexOf(selected) + 1}
        count={stops.length}
        removable={removable}
        onAdd={props.disabled || props.readOnly ? undefined : () => {
          const place = order.indexOf(selected);
          const neighbor = order[place + 1] ?? order[place - 1];
          const offset = offsets[selected]!;
          const other = neighbor === undefined ? (offset >= 1 ? 0 : 1) : offsets[neighbor]!;
          insert(Math.max(0, Math.min(1, (offset + other) / 2)));
        }}
        onColorInput={color.onInput}
        onColorChange={color.onChange}
        onColorCancel={color.onCancel}
        onOffsetChange={(offset) => edits.step<number | null>(offset, stopPart(stops, selected, 'offset'))}
        // The button goes inert at the last two stops and would drop focus on the page.
        onRemove={() => remove(selected, stops.length - 1 <= MIN_STOPS || afterRemoval(selected).next !== selected)}
      />}

      {spaceBar}
    </div>
  );
}

/** Where a commit that adds or removes a stop lands: the stop it leaves selected, and its handle focused when `how` says
 *  so. `landing` is set while that focus happens, since the selection it reports is already sent. */
function useHandleLanding(
  stops: readonly GradStop[],
  root: RefObject<HTMLDivElement | null>,
  handles: () => HTMLElement[],
  select: (index: number, report?: boolean) => void,
) {
  const landing = useRef(false);
  const focusNext = useFocusAfterCommit(stops, root, (index, how) => {
    select(index, how.report);
    if (!how.focus) return;
    landing.current = true;
    try { handles()[index]?.focus(); } finally { landing.current = false; }
  });
  return { focusNext, landing };
}

/** Commits what is still open before a stop is added, each commit landing in `base` through `into`: a color pick in a
 *  picker that stays up beside the page, and a typed position, which blurring its field commits. */
function settleOpenEdits(
  root: HTMLElement | null, positionInput: HTMLInputElement | null,
  into: RefObject<{ value: GradientPaint } | null>, base: { value: GradientPaint },
): void {
  into.current = base;
  try {
    finishColorPicksWithin(root);
    positionInput?.blur();
  } finally { into.current = null; }
}

function trackHandles(track: HTMLElement | null): HTMLElement[] {
  return Array.from(track?.querySelectorAll<HTMLElement>(HANDLE) ?? []);
}

function GradientStopTrack({
  rootRef, trackRef, ramp, thumbs, track, removable, canInsert, remove,
}: {
  rootRef: RefObject<HTMLDivElement | null>;
  trackRef: RefObject<HTMLDivElement | null>;
  ramp: GradientPaint;
  thumbs: StopThumb[];
  track: ReturnType<typeof useTrackEdit>;
  removable: boolean;
  canInsert: () => boolean;
  remove: (index: number) => void;
}): ReactElement {
  const drawn = useStableByContent({ ramp, key: colorRampKey(ramp) }, (a, b) => a.key === b.key);
  const renderTrack = useMemo(() => stopTrack(drawn.ramp), [drawn]);
  useLayoutEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    const refuseDuringOtherPress = (event: PointerEvent): void => {
      const range = pressedRangeIn(rootRef.current);
      if (!range || track.contains(range)) return;
      event.preventDefault();
      event.stopPropagation();
    };
    track.addEventListener('pointerdown', refuseDuringOtherPress, true);
    return () => track.removeEventListener('pointerdown', refuseDuringOtherPress, true);
  }, [rootRef, trackRef]);

  return (
    <div
      ref={trackRef}
      onKeyDown={(event) => {
        if (event.key !== 'Delete' && event.key !== 'Backspace') return;
        // A chord with Alt, Control or Meta is the page's shortcut, as it is to the slider's own keys.
        if (event.altKey || event.ctrlKey || event.metaKey) return;
        const index = trackHandles(trackRef.current).indexOf(event.target as HTMLElement);
        if (index < 0) return;
        event.preventDefault();
        remove(index);
      }}
    >
      <Slider<StopThumb>
        className={s.track}
        min={0}
        max={1}
        step={0.005}
        constraint="free"
        thumbs={thumbs}
        aria-label="Gradient stop"
        readoutPlacement="none"
        onInput={track.onInput}
        onChange={track.onChange}
        onCancel={track.onCancel}
        onAddThumb={(at) => canInsert() ? { value: at, stop: -1, color: addedStopColor(ramp, at) } : null}
        onRemoveThumb={() => removable}
        renderTrack={renderTrack}
      />
    </div>
  );
}
