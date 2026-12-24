import { useMemo, useRef, useState, type MouseEvent as ReactMouseEvent } from 'react';
import { useLatest } from '@weasel-js/react';
import { type Keyframe } from '@weasel-js/animator';
import { deepEqual } from '@weasel-js/registry';
import type { Edit } from '@weasel-js/ui-input';
import { applyKeyframeDrag, type KeyframeDrag, type KeyframeLayerState } from '../CurveEditor/createKeyframeLayer';
import type { KeyPatch } from './keyPart';
import type { LaneGraphProps } from './LaneGraph';
import type { RulerMap } from './rulerMap';
import { useDrawn } from './useTrackEdits';

/** A press that took a key or a handle, until the layer reports how it ended. */
interface GraphDrag {
  /** Null where the timeline takes no edit. */
  edit: Edit<KeyPatch> | null;
  /** It began while another key was held, so nothing it sends is heard. */
  ignored: boolean;
  moved: boolean;
  at: PressPlace;
}

/** What a drag reads of the ruler, as it was at the press. */
interface PressPlace {
  /** Where the keys sat. */
  map: RulerMap;
  /** The times a key snaps to. The timeline's own follow the preview it is sent, the dragged key's time among them. */
  snapTimes: readonly number[];
}

/** The key an edit of the plot changed: its index before, and what it changed to. One object may stand at several
 *  indexes, so it is the one whose removal leaves the keys the edit left alone, at its new index where several do. */
function changedKey(before: readonly Keyframe<number>[], after: readonly Keyframe<number>[]): { index: number; to: Keyframe<number> } | null {
  const was = new Set(before);
  const at = after.findIndex((k) => !was.has(k));
  if (at === -1 || after.length !== before.length) return null;
  const left = after.filter((_, i) => i !== at);
  const leaves = (index: number): boolean => left.every((k, i) => k === before[i < index ? i : i + 1]);
  const index = leaves(at) ? at : before.findIndex((k, i) => k !== left[i]);
  return leaves(index) ? { index, to: after[at]! } : null;
}

const patchOf = (drag: KeyframeDrag): KeyPatch =>
  (drag.kind === 'key' ? { t: drag.t, value: drag.value } : { easing: { bezier: drag.bezier } });

/**
 * A graph lane's keyframe layer state, and what the layer's input, commit and cancel make of the timeline's edit. The
 * layer edits the lane's whole key list; the timeline's edit is of the one key that changed. The layer draws the keys
 * as they were at the press while a drag runs, placed on the ruler by `map` and snapping to `snapTimes`. `host` goes
 * on the element around the plot: a double-click whose presses took a key or handle, by the layer's own hit test, which
 * reaches past the mark's element, goes no further, so it inserts no key beside it.
 */
export function useLaneGraphEdits(props: LaneGraphProps) {
  const { keys, map, snapTimes, selection, selectedSegment, onSelect, onSelectSegment, laneEdits, onLanded } = props;
  const committed = useMemo<KeyframeLayerState>(
    () => ({ keys, selectedKey: selection, selectedSegment, drag: null }),
    [keys, selection, selectedSegment],
  );
  // Held only while a gesture is in flight, so a consumer echoing live input
  // back through `keys` cannot move the keys out from under the drag.
  const [live, setLive] = useState<{ state: KeyframeLayerState; edit: Edit<KeyPatch>; at: PressPlace } | null>(null);
  const dragged = live?.edit.open ? live : null;
  const state = dragged?.state ?? committed;
  const stateRef = useLatest(state);
  const pressedMark = useRef(false);
  const drag = useRef<GraphDrag | null>(null);
  const mounted = useDrawn(true);

  const begin = (on: KeyframeDrag): Edit<KeyPatch> | null => {
    const own = { live: () => mounted.current, landed: onLanded };
    return on.kind === 'key' ? laneEdits.begin(on.index, ['t', 'value'], own) : laneEdits.begin(on.segment, ['easing'], own);
  };

  const onLayerChange = (next: KeyframeLayerState): void => {
    const prev = stateRef.current;
    if (next.drag) pressedMark.current = true;
    if (!drag.current) {
      const ignored = laneEdits.active;
      if (next.drag) drag.current = { edit: ignored ? null : begin(next.drag), ignored, moved: false, at: { map, snapTimes } };
      if (ignored) return;
    }
    const now = drag.current;
    if (now?.ignored) return;
    // An edit's settled keys arrive here ahead of its commit, which reports their selection: an index into them, not
    // into the keys the consumer still holds.
    if (!next.drag && !deepEqual(next.keys, prev.keys)) return;
    if (next.selectedKey !== null && next.selectedKey !== prev.selectedKey) onSelect(next.selectedKey);
    if (next.selectedSegment !== null && next.selectedSegment !== prev.selectedSegment) onSelectSegment?.(next.selectedSegment);
    if (!next.drag || !now?.edit) { setLive(null); return; }
    setLive({ state: next, edit: now.edit, at: now.at });
    now.moved ||= applyKeyframeDrag(next).keys !== next.keys;
    if (!now.moved) return;
    // A handle drag writes a fresh easing spec per move; publishing those
    // would grow the consumer's easing cache by one entry per pixel.
    if (next.drag.kind === 'key') now.edit.input(patchOf(next.drag));
    else now.edit.draft(patchOf(next.drag));
  };

  const settle = (): GraphDrag | null => {
    const now = drag.current;
    drag.current = null;
    setLive(null);
    return now;
  };
  const onLayerCancel = (): void => {
    const now = settle();
    // A lane on its way out leaves it to the timeline, which knows what the render that dropped it brought.
    if (mounted.current) now?.edit?.cancel();
  };
  // A gesture that changed only the selection leaves its keys as they were, which puts back a preview it sent.
  const onLayerCommit = (next: KeyframeLayerState, prev: KeyframeLayerState): void => {
    const now = settle();
    const changed = changedKey(prev.keys, next.keys);
    if (now) {
      if (now.edit) now.edit.commit(changed ? pick(changed.to, now.edit.from) : now.edit.from);
      return;
    }
    if (!changed) return;
    const { t, value, easing } = changed.to;
    const eased = prev.keys[changed.index]!.easing !== easing;
    laneEdits.step(changed.index, eased ? { easing } : { t, value }, onLanded);
  };

  const host = {
    onPointerDownCapture: (): void => { pressedMark.current = false; },
    onDoubleClick: (e: ReactMouseEvent): void => { if (pressedMark.current) e.stopPropagation(); },
  };

  return { state, ...(dragged?.at ?? { map, snapTimes }), host, onLayerChange, onLayerCancel, onLayerCommit };
}

/** `key`'s values for the fields `patch` names. */
const pick = (key: Keyframe<number>, patch: KeyPatch): KeyPatch =>
  Object.fromEntries(Object.keys(patch).map((f) => [f, key[f as keyof KeyPatch]]));
