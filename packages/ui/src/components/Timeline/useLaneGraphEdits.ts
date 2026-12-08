import { useMemo, useRef, useState, type MouseEvent as ReactMouseEvent } from 'react';
import { useLatest } from '@weasel-js/react';
import { type Keyframe } from '@weasel-js/animator';
import { deepEqual } from '@weasel-js/registry';
import { applyKeyframeDrag, type KeyframeLayerState } from '../CurveEditor/createKeyframeLayer';
import type { LaneGraphProps } from './LaneGraph';

/**
 * A graph lane's keyframe layer state and its edit protocol: what the layer's input, commit, and cancel report to the
 * lane, and the state the layer draws, held apart from `keys` while a gesture is in flight. `host` goes on the element
 * around the plot: a double-click whose presses took a key or handle, by the layer's own hit test, which reaches past
 * the mark's element, goes no further, so it inserts no key beside it.
 */
export function useLaneGraphEdits(props: LaneGraphProps) {
  const { keys, selection, selectedSegment, onSelect, onSelectSegment, onKeysInput, onKeysChange, onCancel, edits = true, putsBack } = props;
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

  const host = {
    onPointerDownCapture: (): void => { pressedMark.current = false; },
    onDoubleClick: (e: ReactMouseEvent): void => { if (pressedMark.current) e.stopPropagation(); },
  };

  return { state, host, onLayerChange, onLayerCancel, onLayerCommit };
}
