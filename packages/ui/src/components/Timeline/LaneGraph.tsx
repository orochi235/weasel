import { useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactElement } from 'react';
import { arrowMove } from '@weasel-js/quantity';
import { useElementSize } from '@weasel-js/routing/react';
import { inlineDirection } from '../../useRovingTabIndex';
import { useLatest } from '@weasel-js/react';
import { type Keyframe } from '@weasel-js/animator';
import { maxOf, minOf } from '@weasel-js/geom';
import { deepEqual } from '@weasel-js/registry';
import { LayeredCurveEditor } from '../CurveEditor/LayeredCurveEditor';
import { applyKeyframeDrag, type KeyframeLayerState } from '../CurveEditor/createKeyframeLayer';
import { KeyframeLayer } from '../CurveEditor/KeyframeLayer';
import type { MarkHold } from '../Disabled/controlHold';
import s from './Timeline.module.css';
import { useFieldLocale } from '../../useFieldLocale';
import { markPlacesOf, markTimeText, TICK_SPACING_PX, windowScale, type TimeWindow } from './timeScale';

/** Keeps the extreme keys inside the lane: at the very edge a key centers on
 *  the lane's border and hangs half into its neighbor. As a percentage of
 *  the lane's height, applied top and bottom. */
const V_INSET_PCT = 8;

/** One arrow-key step, in ms; shift multiplies by ten. */
const KEY_STEP = { x: 10 };

export interface LaneGraphProps {
  keys: readonly Keyframe<number>[];
  label: string;
  window: TimeWindow;
  /** Ruler time of this track's zero. */
  offset: number;
  /** The ruler time no key moves past. Default `Infinity`. */
  limit?: number;
  /** The ruler times the timelines around this track play it between: a key outside them is drawn past, as in the
   *  dope sheet. Default: every key plays. */
  played?: TimeWindow;
  /** Ruler times a dragged key snaps to. */
  snapTimes: readonly number[];
  selection: number | null;
  selectedSegment: number | null;
  onSelect: (keyIndex: number) => void;
  onSelectSegment?: (keyIndex: number) => void;
  /** Live during a key drag, with the dragged key's index in `keys`; with none, the drag's preview is put back. */
  onKeysInput?: (keys: readonly Keyframe<number>[], keyIndex?: number) => void;
  /** Once per edit: a drag's end, a handle's release, a key press. `keyIndex` is the selected key's index in `keys`. */
  onKeysChange: (keys: readonly Keyframe<number>[], keyIndex: number | null) => void;
  /** A moved handle drag, or a key drag that sent a preview, was canceled, after that preview was put back. */
  onCancel?: () => void;
  /** False: keys and segments still select, and nothing drags or steps. Default true. */
  edits?: boolean;
  /** Carried by every key, segment, and handle. Default: in the tab order, nothing held. */
  mark?: MarkHold;
  /** Asked as a drag is canceled: false puts back no preview and reports no cancel, for a lane unmounting with a
   *  track the consumer may have removed. Default: always true. */
  putsBack?: () => boolean;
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
function refuseSteps(e: ReactKeyboardEvent<HTMLDivElement>): void {
  if (!arrowMove(e.key, e.shiftKey)) return;
  if ((e.target as Element).closest?.('[data-keyframe-index], [data-handle-index]')) e.stopPropagation();
}

/** A numeric lane's graph: one keyframe layer on a curve editor, sized to the
 *  lane and windowed to the ruler. */
export function LaneGraph(props: LaneGraphProps): ReactElement {
  const {
    keys, label, window: win, offset, limit = Infinity, played, snapTimes, selection, selectedSegment,
    onSelect, onSelectSegment, onKeysInput, onKeysChange, onCancel, edits = true, mark, putsBack,
  } = props;

  const hostRef = useRef<HTMLDivElement | null>(null);
  const size = useElementSize(hostRef);

  // The layer works in track time; the snap candidates are ruler times. One on a key here is that key's own time,
  // which `t - offset` can miss by a rounding error. The layer attracts before it clamps, so a stop the key cannot
  // reach would pull it onto the clamp's edge.
  const snapX = useMemo(() => snapTimes
    .filter((t) => t >= offset && t <= Math.max(offset, limit))
    .map((t) => keys.find((k) => k.t + offset === t)?.t ?? t - offset), [snapTimes, offset, limit, keys]);
  // Marks are named by the ruler time they sit at.
  const xClamp = useMemo(() => [0, Math.max(0, limit - offset)] as const, [limit, offset]);
  const playedFrom = played ? played.from - offset : -Infinity;
  const playedTo = played ? played.to - offset : Infinity;
  const playedX = useMemo(() => [playedFrom, playedTo] as const, [playedFrom, playedTo]);
  const locale = useFieldLocale();
  const places = markPlacesOf(win);
  const formatX = useMemo(() => (x: number) => markTimeText(x + offset, locale, places), [offset, locale, places]);
  // By value: a lane builds its hold afresh each render, and a new one rebuilds the layer.
  const { tabIndex = 0, 'aria-disabled': disabled, 'aria-readonly': readOnly, 'aria-describedby': describedBy } = mark ?? {};
  const markHold = useMemo<MarkHold>(
    () => ({ tabIndex, 'aria-disabled': disabled, 'aria-readonly': readOnly, 'aria-describedby': describedBy }),
    [tabIndex, disabled, readOnly, describedBy],
  );

  const committed = useMemo<KeyframeLayerState>(
    () => ({ keys, selectedKey: selection, selectedSegment, drag: null }),
    [keys, selection, selectedSegment],
  );
  // Held only while a gesture is in flight, so a consumer echoing live input
  // back through `keys` cannot move the keys out from under the drag.
  const [live, setLive] = useState<KeyframeLayerState | null>(null);
  // The keys a previewed drag began from, to put back if it is canceled.
  const previewed = useRef<readonly Keyframe<number>[] | null>(null);
  // Whether the gesture in flight has moved a handle, so its cancel is reported; a key drag's preview says so for it.
  const edited = useRef(false);
  const state = live ?? committed;
  const stateRef = useLatest(state);
  // Whether the last press took a key or handle, by the layer's own hit test, which reaches past the mark's element.
  const pressedMark = useRef(false);

  const onLayerChange = (next: KeyframeLayerState): void => {
    const prev = stateRef.current;
    if (next.drag) pressedMark.current = true;
    // A refused drag's release re-sorts keys that never moved, and its selection with them.
    if (!edits && !deepEqual(next.keys, prev.keys)) { setLive(null); return; }
    // An edit's settled keys arrive here ahead of its commit, which reports their selection: an index into them, not
    // into the keys the consumer still holds.
    if (!next.drag && !deepEqual(next.keys, prev.keys)) { setLive(null); return; }
    if (next.selectedKey !== null && next.selectedKey !== prev.selectedKey) onSelect(next.selectedKey);
    if (next.selectedSegment !== null && next.selectedSegment !== prev.selectedSegment) onSelectSegment?.(next.selectedSegment);
    if (!next.drag || !edits) { setLive(null); return; }
    setLive(next);
    const applied = applyKeyframeDrag(next);
    if (applied.keys === next.keys) return;
    // A handle drag writes a fresh easing spec per move; publishing those
    // would grow the consumer's easing cache by one entry per pixel.
    if (next.drag.kind !== 'key') { edited.current = true; return; }
    // With no one taking input, a key drag sends no preview and so has none to cancel.
    if (!onKeysInput) return;
    previewed.current ??= prev.keys;
    onKeysInput(applied.keys, applied.selectedKey ?? undefined);
  };

  const onLayerCancel = (): void => {
    setLive(null);
    const from = previewed.current;
    const was = edited.current;
    previewed.current = null;
    edited.current = false;
    if (putsBack && !putsBack()) return;
    if (from) onKeysInput?.(from);
    if (was || from) onCancel?.();
  };

  // A gesture that changed only the selection leaves its keys as they were, so a preview it sent is put back.
  const onLayerCommit = (next: KeyframeLayerState, prev: KeyframeLayerState): void => {
    if (edits && !deepEqual(next.keys, prev.keys)) {
      setLive(null);
      previewed.current = null;
      edited.current = false;
      onKeysChange(next.keys, next.selectedKey);
    } else onLayerCancel();
  };

  const [yLo, yHi] = valueRange(state.keys);
  // The plot draws outside value labels only off its physical left, where an RTL lane meets the scrollport, not the
  // label column; there they go inside.
  const valueLabels = hostRef.current && inlineDirection(hostRef.current) === 'rtl' ? 'inside' : 'outside';
  const ticks = windowScale(win, size.width).spacedTicks({ minSpacing: TICK_SPACING_PX }).values;

  return (
    <div
      ref={hostRef}
      className={s.graphHost}
      onKeyDownCapture={edits ? undefined : refuseSteps}
      onPointerDownCapture={() => { pressedMark.current = false; }}
      // A double-click on a key inserts no key beside it.
      onDoubleClick={(e) => { if (pressedMark.current) e.stopPropagation(); }}
    >
      {size.width > 0 && size.height > 0 ? (
        <LayeredCurveEditor
          className={s.graph}
          aria-label={`${label} graph`}
          width={size.width}
          height={size.height}
          xRange={[win.from - offset, win.to - offset]}
          yRange={[yLo, yHi]}
          grid={false}
          axes={false}
          // The ruler's ticks, carried into track time.
          xTicks={{ values: ticks.map((t) => t - offset), labels: false }}
          // Clears a key at the track's start edge, which hangs into the gutter.
          yTicks={{ labels: valueLabels, gap: 10 }}
          history={false}
          // Read-only still selects; `edits` refuses what a press would change.
          readOnlyPresses
        >
          <KeyframeLayer
            id="keys"
            label={label}
            formatX={formatX}
            snapX={snapX}
            xClamp={xClamp}
            step={KEY_STEP}
            markHold={markHold}
            played={playedX}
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
