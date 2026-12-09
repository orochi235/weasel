import type { Track } from '@weasel-js/animator';
import type { LaneProps } from './Lane';
import { trackAtPath } from './lanes';
import { entriesOf, insertKey, keyTime, moveKey, pathOfEntry, pathOfTrack, setKeys, type KeyEdit, type KeySeed } from './keys';

/**
 * A lane's edits as edits to the whole track list: live ones through `onInput`, and finished ones through `onChange`,
 * or `commit` where the edit also moves the selection. A key drag moves its key on the list as it is `now`, changing
 * only that key's time, so any other edit during the drag, to its own track's other keys too, survives it. It finds
 * the dragged track where it now sits, itself, its last preview, or the track now holding the dragged key, and the key
 * there by its own object or its preview's, else its index at press; it lands nothing once no track is found.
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
  // The drag's last preview of its track and key: a consumer echoing its input holds these in place of the pressed ones.
  let shown: { track: Track; key: object; keyIndex: number } | undefined;
  /** Key `keyIndex`, as it was at press, moved to `toMs` on its track as it is now, or `undefined` when it is nowhere. */
  const moved = (keyIndex: number, toMs: number): KeyEdit | undefined => {
    const list = now();
    const key = entriesOf(pressed)?.[keyIndex];
    const path = (pressed && pathOfTrack(list, pressed, trackPath)) ?? (shown && pathOfTrack(list, shown.track, trackPath))
      ?? (key && pathOfEntry(list, key, trackPath)) ?? (shown && pathOfEntry(list, shown.key, trackPath));
    const entries = path && entriesOf(trackAtPath(list, path));
    if (!path || !entries) return undefined;
    const found = entries.findIndex((e) => e === key || e === shown?.key);
    const at = found !== -1 ? found : keyIndex < entries.length ? keyIndex : -1;
    if (at === -1) return undefined;
    // Back on its own time, it goes back to its place among keys sharing that time.
    const home = key && Math.max(0, toMs) === key.t ? keyIndex : undefined;
    return moveKey(list, { trackPath: path, keyIndex: at }, toMs, home);
  };
  const unmoved = (keyIndex: number, toMs: number): boolean => keyTime(tracks, { trackPath, keyIndex }) === Math.max(0, toMs);
  return {
    // Unset when nothing takes input, so a drag records no preview to cancel.
    onKeyInput: onInput && ((keyIndex, toMs) => {
      const r = moved(keyIndex, toMs);
      report.preview(r ?? null);
      if (!r) return;
      const track = trackAtPath(r.tracks, r.selection!.trackPath)!;
      shown = { track, key: entriesOf(track)![r.selection!.keyIndex]!, keyIndex };
      onInput(r.tracks);
    }),
    // Puts back only the dragged key's time, leaving its track's other keys as the consumer last set them.
    onKeyRevert: () => {
      report.preview(null);
      const was = shown;
      const from = was && keyTime(tracks, { trackPath, keyIndex: was.keyIndex });
      const r = was && from !== undefined ? moved(was.keyIndex, from) : undefined;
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
