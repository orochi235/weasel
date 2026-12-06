import type { Track } from '@weasel-js/animator';
import type { LaneProps } from './Lane';
import { trackAtPath } from './lanes';
import { graftTrack, insertKey, keyTime, moveKey, pathOfTrack, setKeys, type KeyEdit, type KeySeed } from './keys';

/**
 * A lane's edits as edits to the whole track list: live ones through `onInput`, and finished ones through `onChange`,
 * or `commit` where the edit also moves the selection. A key drag reads its track as it was at press, from `tracks`,
 * and lands on the list as it is `now`, so an edit to another track during the drag survives it. It lands where the
 * dragged track itself now sits, or the drag's own last preview of it, and lands nothing once neither is there.
 */
export function bindLaneEdits(tracks: readonly Track[], now: () => readonly Track[], trackPath: readonly number[], report: {
  onInput?: (next: Track[]) => void;
  onChange: (next: Track[]) => void;
  commit: (r: KeyEdit) => void;
  /** A key drag's preview, or `null` once it is put back. */
  preview: (r: KeyEdit | null) => void;
}, seed?: KeySeed): Pick<LaneProps, 'onKeyInput' | 'onKeyRevert' | 'onKeyChange' | 'onKeysInput' | 'onKeysChange' | 'onInsert'> {
  const { onInput } = report;
  const pressed = trackAtPath(tracks, trackPath);
  // The track the drag last previewed: a consumer echoing its input holds this in place of the pressed one.
  let shown: Track | undefined;
  /** `edited`'s track at `trackPath` put where the dragged track now sits, or `undefined` when it sits nowhere. */
  const landed = (edited: readonly Track[], keyIndex: number): KeyEdit | undefined => {
    const list = now();
    const path = (pressed && pathOfTrack(list, pressed, trackPath)) ?? (shown && pathOfTrack(list, shown, trackPath));
    const track = trackAtPath(edited, trackPath);
    if (!path || !track) return undefined;
    return { tracks: graftTrack(list, track, path), selection: { trackPath: path, keyIndex } };
  };
  // A key on the time it began from stays where it was among keys sharing that time, which `moveKey` would re-sort.
  const unmoved = (keyIndex: number, toMs: number): boolean => keyTime(tracks, { trackPath, keyIndex }) === Math.max(0, toMs);
  const moved = (keyIndex: number, toMs: number): KeyEdit | undefined => {
    if (unmoved(keyIndex, toMs)) return landed(tracks, keyIndex);
    const r = moveKey(tracks, { trackPath, keyIndex }, toMs);
    return landed(r.tracks, r.selection!.keyIndex);
  };
  return {
    // Unset when nothing takes input, so a drag records no preview to cancel.
    onKeyInput: onInput && ((keyIndex, toMs) => {
      const r = moved(keyIndex, toMs);
      report.preview(r ?? null);
      if (!r) return;
      shown = trackAtPath(r.tracks, r.selection!.trackPath);
      onInput(r.tracks);
    }),
    onKeyRevert: () => {
      report.preview(null);
      const r = landed(tracks, 0);
      shown = undefined;
      if (r) report.onInput?.(r.tracks);
    },
    onKeyChange: (keyIndex, toMs) => {
      report.preview(null);
      if (unmoved(keyIndex, toMs)) return;
      const r = moved(keyIndex, toMs);
      shown = undefined;
      if (r) report.commit(r);
    },
    onKeysInput: onInput && ((keys, keyIndex) => {
      const next = setKeys(tracks, trackPath, keys);
      report.preview(keyIndex === undefined ? null : { tracks: next, selection: { trackPath, keyIndex } });
      onInput(next);
    }),
    onKeysChange: (keys, keyIndex) => {
      const next = setKeys(tracks, trackPath, keys);
      if (keyIndex === null) {
        report.preview(null);
        report.onChange(next);
      } else report.commit({ tracks: next, selection: { trackPath, keyIndex } });
    },
    onInsert: (atMs) => {
      const r = insertKey(tracks, trackPath, atMs, seed);
      if (r.selection) report.commit(r);
    },
  };
}
