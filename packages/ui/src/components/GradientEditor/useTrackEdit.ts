import { useRef } from 'react';
import type { GradStop, GradientPaint } from '@weasel-js/paint';
import type { ControlEdits } from '@weasel-js/ui-input';
import type { Thumb } from '../Slider';
import { stopPart } from './stopParts';
import { stopOffsets } from './useStopSelection';

/** A stop thumb carries its stored index, or the settled paint it will be added to. */
export type StopThumb = Thumb & { stop: number; base?: GradientPaint };

/**
 * The callbacks of a gradient's track, driving `edits`. The slider sends whole lists, but each of its edits is of one
 * stop, told by what the first input moved or left out, so the rest of the paint stays the caller's. While `refuses` answers true it begins none.
 */
export function useTrackEdit(
  edits: ControlEdits<GradientPaint>,
  stops: readonly GradStop[],
  refuses: () => boolean,
  remove: (index: number, commit: () => void) => void,
  insert: (at: number, base: GradientPaint) => void,
) {
  const held = useRef<number | null>(null);
  const track = edits.nested('track', () => (refuses() ? null : edits.begin(stopPart(stops, held.current!, 'offset'))));
  const send = (next: readonly StopThumb[], to: (offset: number | null) => void): void => {
    const gone = next.length < stops.length;
    // Against the places the thumbs were given, which a stop with no finite offset of its own has too.
    const offsets = stopOffsets(stops);
    const at = offsets.findIndex((offset, i) => {
      const thumb = next.find((t) => t.stop === i);
      return thumb ? !gone && thumb.value !== offset : gone;
    });
    if (at >= 0) held.current ??= at;
    if (held.current === null) return;
    const offset = next.find((t) => t.stop === held.current)?.value ?? null;
    if (offset === null) remove(held.current, () => to(null));
    else to(offset);
  };
  return {
    onInput: (next: StopThumb[]): void => {
      if (next.length === stops.length) send(next, track.onInput);
    },
    onChange: (next: StopThumb[]): void => {
      const added = next.find((thumb) => thumb.stop === -1);
      if (added?.base) insert(added.value, added.base);
      else send(next, track.onChange);
      held.current = null;
    },
    onCancel: (): void => {
      held.current = null;
      track.onCancel();
    },
  };
}
