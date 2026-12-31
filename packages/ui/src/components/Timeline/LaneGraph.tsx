import { useLayoutEffect, useMemo, useRef, useState, type RefObject, type KeyboardEvent as ReactKeyboardEvent, type ReactElement } from 'react';
import { observeLaidOut } from '@weasel-js/react';
import { arrowMove } from '@weasel-js/quantity';
import { useElementSize } from '@weasel-js/routing/react';
import { inlineDirection } from '../../useRovingTabIndex';
import { type Keyframe } from '@weasel-js/animator';
import { maxOf, minOf } from '@weasel-js/geom';
import { LayeredCurveEditor } from '../CurveEditor/LayeredCurveEditor';
import { KeyframeLayer } from '../CurveEditor/KeyframeLayer';
import type { MarkHold } from '../Disabled/controlHold';
import s from './Timeline.module.css';
import { useFieldLocale } from '../../useFieldLocale';
import { inWindow, markPlacesOf, markTimeText, TICK_SPACING_PX, windowScale, type TimeWindow } from './timeScale';
import { fromRuler, keyBounds, keyTimeAt, toRuler, type RulerMap } from './rulerMap';
import { useLaneGraphEdits } from './useLaneGraphEdits';
import type { LaneEdits } from './useTrackEdits';

/** Keeps the extreme keys inside the lane: at the very edge a key centers on
 *  the lane's border and hangs half into its neighbor. As a percentage of
 *  the lane's height, applied top and bottom. */
const V_INSET_PCT = 8;

/** One arrow-key step along the ruler, in ms; shift multiplies by ten. */
const KEY_STEP_MS = 10;

export interface LaneGraphProps {
  keys: readonly Keyframe<number>[];
  label: string;
  window: TimeWindow;
  /** Where this track's own times sit on the ruler. */
  map: RulerMap;
  /** The ruler time no key moves past. Default `Infinity`. */
  limit?: number;
  /** The ruler times the timelines around this track play it between, either included, as `playedWindow` gives them: a
   *  key outside them is drawn past, as in the dope sheet. Default: every key plays. */
  played?: TimeWindow;
  /** Ruler times a dragged key snaps to. */
  snapTimes: readonly number[];
  selection: number | null;
  selectedSegment: number | null;
  onSelect: (keyIndex: number) => void;
  onSelectSegment?: (keyIndex: number) => void;
  laneEdits: LaneEdits;
  /** An edit made here changed the track. */
  onLanded: () => void;
  /** False: keys and segments still select, and nothing drags or steps. Default true. */
  edits?: boolean;
  /** Carried by every key, segment, and handle. Default: in the tab order, nothing held. */
  mark?: MarkHold;
}

/** The value range a lane plots: its keys' extent, padded so no key sits on
 *  the border. A flat track gets a unit span so it still has a middle. */
function valueRange(keys: readonly Keyframe<number>[]): [number, number] {
  const values = keys.map((k) => k.value);
  const lo = minOf(values);
  const hi = maxOf(values);
  const span = hi - lo || 1;
  const pad = (span * V_INSET_PCT) / (100 - 2 * V_INSET_PCT);
  const mid = (lo + hi) / 2;
  return [mid - span / 2 - pad, mid + span / 2 + pad];
}

/** A refused arrow step never reaches the layer, which would move the selection and focus to the key's new index. */
function refuseStep(e: ReactKeyboardEvent<HTMLDivElement>, dragging: boolean): void {
  if (!arrowMove(e.key, e.shiftKey) || !(e.target as Element).closest?.('[data-keyframe-index], [data-handle-index]')) return;
  e.stopPropagation();
  // A read-only lane leaves the key to the page, to scroll by.
  if (dragging) e.preventDefault();
}

const ALWAYS: TimeWindow = { from: -Infinity, to: Infinity };

/** The keyframe layer's configuration, each part kept by value so the layer is rebuilt only when one changes. */
function useLayerConfig(props: LaneGraphProps, { origin, scale }: RulerMap) {
  const { keys, window: win, limit = Infinity, played, snapTimes, mark } = props;
  const map = useMemo(() => ({ origin, scale }), [origin, scale]);
  // The layer works in track time; the snap candidates are ruler times. One on a key here is that key's own time,
  // which mapping the stop back can miss by a rounding error.
  const times = useMemo(() => keys.map((k) => k.t), [keys]);
  const { from, to } = win;
  const snapX = useMemo(() => {
    const window = { from, to };
    const stops: number[] = [];
    for (const t of snapTimes) if (inWindow(window, t)) stops.push(keyTimeAt(map, times, t));
    return stops;
  }, [snapTimes, map, times, from, to]);
  const [least, most] = keyBounds(map, times, limit);
  const xClamp = useMemo(() => [least, most] as const, [least, most]);
  const step = useMemo(() => ({ x: KEY_STEP_MS / Math.abs(scale) }), [scale]);
  const { from: playedFrom, to: playedTo } = played ?? ALWAYS;
  const playedX = useMemo(() => {
    const ends = [fromRuler(map, playedFrom), fromRuler(map, playedTo)] as const;
    return scale < 0 ? [ends[1], ends[0]] as const : ends;
  }, [playedFrom, playedTo, map, scale]);
  // Marks are named by the ruler time they sit at.
  const locale = useFieldLocale();
  const places = markPlacesOf(win);
  const formatX = useMemo(() => (x: number) => markTimeText(toRuler(map, x), locale, places), [map, locale, places]);
  // By value: a lane builds its hold afresh each render, and a new one rebuilds the layer.
  const { tabIndex = 0, 'aria-disabled': disabled, 'aria-readonly': readOnly, 'aria-describedby': describedBy } = mark ?? {};
  const markHold = useMemo<MarkHold>(
    () => ({ tabIndex, 'aria-disabled': disabled, 'aria-readonly': readOnly, 'aria-describedby': describedBy }),
    [tabIndex, disabled, readOnly, describedBy],
  );
  return { snapX, xClamp, step, played: playedX, formatX, markHold };
}

/** A click with no press behind it, as assistive technology sends to activate a button, selects the key or segment. */
function activate(target: Element, onSelect: (keyIndex: number) => void, onSelectSegment?: (keyIndex: number) => void): void {
  const key = target.closest?.('[data-keyframe-index]');
  if (key) { onSelect(Number(key.getAttribute('data-keyframe-index'))); return; }
  const segment = target.closest?.('[data-segment-index]');
  if (segment) onSelectSegment?.(Number(segment.getAttribute('data-segment-index')));
}

const VALUE_LABEL_GAP = 10;

/** Outside labels occupy the gutter only when they and the lane padding fit there. */
function useOutsideValueLabels(
  host: RefObject<HTMLDivElement | null>,
  probe: RefObject<HTMLSpanElement | null>,
  height: number,
  visible: boolean,
  range: readonly [number, number],
) {
  const [outside, setOutside] = useState(false);
  useLayoutEffect(() => {
    const graph = host.current;
    const reserve = probe.current;
    const gutter = graph?.closest(`.${s.root}`)?.querySelector(`:scope > .${s.body} > .${s.gutter}`);
    const labels = graph?.querySelector<SVGTextElement>('[data-plot-element="tick-label"][data-axis="y"]')?.parentNode as SVGGElement | undefined;
    if (!visible || !graph || !reserve || !gutter) return;

    const measure = (): void => {
      if (!labels) { setOutside(false); return; }
      const style = getComputedStyle(reserve);
      const width = Number.parseFloat(style.width);
      const padding = Number.parseFloat(style.paddingInlineEnd) || 0;
      const labelWidth = labels.getBBox?.().width ?? 0;
      const available = Number.isFinite(width) ? width : 32;
      setOutside(available + padding <= gutter.getBoundingClientRect().width
        && labelWidth + VALUE_LABEL_GAP <= available);
    };
    measure();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(measure);
    if (observer) {
      observeLaidOut(observer, reserve, { box: 'border-box' });
      observeLaidOut(observer, gutter, { box: 'border-box' });
      if (labels) observeLaidOut(observer, labels);
    }
    return () => observer?.disconnect();
  }, [host, probe, height, visible, range]);
  return visible && outside && host.current !== null && inlineDirection(host.current) === 'ltr';
}

/** A numeric lane's graph: one keyframe layer on a curve editor, sized to the
 *  lane and windowed to the ruler. */
export function LaneGraph(props: LaneGraphProps): ReactElement {
  const { label, window: win, onSelect, onSelectSegment, laneEdits, edits = true } = props;

  const hostRef = useRef<HTMLDivElement | null>(null);
  const probe = useRef<HTMLSpanElement | null>(null);
  const size = useElementSize(hostRef);
  const { state, map, snapTimes, host, onLayerChange, onLayerCancel, onLayerCommit } = useLaneGraphEdits(props);
  const layer = useLayerConfig({ ...props, keys: state.keys, snapTimes }, map);

  const times = state.keys.map((k) => k.t);
  const yRange = useMemo(() => valueRange(state.keys), [state.keys]);
  const visible = size.width > 0 && size.height > 0;
  const outside = useOutsideValueLabels(hostRef, probe, size.height, visible, yRange);
  const ticks = windowScale(win, size.width).spacedTicks({ minSpacing: TICK_SPACING_PX }).values;

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: it hears events bubbling from the plot's own buttons, and takes none itself
    // biome-ignore lint/a11y/useKeyWithClickEvents: the click it hears is a button's activation, whose keys the plot already takes
    <div
      ref={hostRef}
      className={s.graphHost}
      data-value-labels-outside={outside ? true : undefined}
      {...host}
      onKeyDownCapture={(e) => { if (!edits || laneEdits.active) refuseStep(e, laneEdits.active); }}
      onClick={(e) => { if (e.detail === 0) activate(e.target as Element, onSelect, onSelectSegment); }}
    >
      <span ref={probe} className={s.valueAxisProbe} aria-hidden="true" />
      {visible ? (
        <LayeredCurveEditor
          className={s.graph}
          aria-label={`${label} graph`}
          width={size.width}
          height={size.height}
          xRange={[keyTimeAt(map, times, win.from), keyTimeAt(map, times, win.to)]}
          yRange={yRange}
          grid={false}
          axes={false}
          // The ruler's ticks, carried into track time.
          xTicks={{ values: ticks.map((t) => fromRuler(map, t)), labels: false }}
          // Clears a key at the track's start edge, which hangs into the gutter.
          yTicks={{ labels: outside ? 'outside' : 'inside', gap: VALUE_LABEL_GAP }}
          history={false}
          // Read-only still selects; `edits` refuses what a press would change.
          readOnlyPresses
        >
          <KeyframeLayer
            id="keys"
            label={label}
            {...layer}
            // The label column is beside the plot.
            clip
            state={state}
            onInput={onLayerChange}
            onChange={onLayerCommit}
            onCancel={onLayerCancel}
          />
        </LayeredCurveEditor>
      ) : null}
    </div>
  );
}
