import { useRef, useState, type ReactElement } from 'react';
import type { Keyframe, Track } from '@weasel-js/animator';
import { Lane, type LaneProps } from './Lane';
import { entriesOf } from './keys';
import { useTrackEdits } from './useTrackEdits';

/** A lane's props, with what its edits did to its track in place of `laneEdits`: to one key's time off the graph, and
 *  to the key list on it. */
export interface LaneUnderTestProps extends Omit<LaneProps, 'laneEdits'> {
  onKeyInput?: (keyIndex: number, toMs: number) => void;
  onKeyRevert?: () => void;
  onKeyChange?: (keyIndex: number, toMs: number) => void;
  onKeysInput?: (keys: readonly Keyframe<number>[]) => void;
  onKeysChange?: (keys: readonly Keyframe<number>[]) => void;
  onCancel?: () => void;
  onInsert?: (atMs: number) => void;
  /** Give the lane each preview back, as a consumer that keeps it does. */
  echo?: boolean;
}

const nothing = (): void => {};

/** One lane on a track list holding its track alone, its edits run as the timeline runs them. */
export function LaneUnderTest(props: LaneUnderTestProps): ReactElement {
  const { onKeyInput, onKeyRevert, onKeyChange, onKeysInput, onKeysChange, onCancel, onInsert, echo, row, ...rest } = props;
  const [kept, setKept] = useState<Track | null>(null);
  const track = kept ?? row.track;
  const graph = rest.mode === 'graph' && row.numeric;
  const keysOf = (next: Track[]) => entriesOf(next[0])! as readonly Keyframe<number>[];
  /** The one key whose time differs from the track as given, if any does. */
  const movedIn = (next: Track[]): [number, number] | null => {
    const [was, now] = [entriesOf(row.track)!, entriesOf(next[0])!];
    const to = now.find((k) => !was.includes(k));
    const index = was.findIndex((k) => !now.includes(k));
    return to && index !== -1 && to.t !== was[index]!.t ? [index, to.t] : null;
  };
  const root = useRef<HTMLDivElement | null>(null);
  const { lane } = useTrackEdits(root, [track], {
    refuses: rest.hold?.edits === false,
    onInput: (onKeysInput ?? onKeyInput) && ((next) => {
      const moved = movedIn(next);
      if (graph) onKeysInput?.(keysOf(next));
      else if (moved) onKeyInput?.(...moved);
      if (!moved) onKeyRevert?.();
      if (echo) setKept(next[0]!);
    }),
    onChange: (next) => {
      if (graph) onKeysChange?.(keysOf(next));
      else onKeyChange?.(...movedIn(next)!);
    },
    onCancel,
    send: nothing, selectKey: nothing, endEdit: nothing,
  });
  const laneEdits = Object.assign(lane([0]), { insert: onInsert ?? nothing });
  return <div ref={root}><Lane {...rest} row={{ ...row, track }} laneEdits={laneEdits} /></div>;
}
