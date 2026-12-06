import { useLayoutEffect, useRef, type ReactElement, type ReactNode } from 'react';
import { isBlitsEasing, resolveKeyEasing, type Keyframe, type SampledTrack, type Track } from '@weasel-js/animator';
import { useLatest } from '@weasel-js/react';
import { deepEqual } from '@weasel-js/registry';
import s from './Timeline.module.css';
import { EasingPicker } from '../EasingPicker/EasingPicker';
import { trackAtPath } from './lanes';
import { setKeyEasing, setKeyValue, type KeySelection } from './keys';
import type { KeyEditorCtx } from './Timeline';

/** The key a selection names, with its track, when that track holds keys. */
function sampledKeyAt(tracks: readonly Track[], sel: KeySelection | null) {
  const track = sel ? trackAtPath(tracks, sel.trackPath) : undefined;
  if (track?.kind !== 'sampled') return undefined;
  const key = (track as SampledTrack<unknown>).keys[sel!.keyIndex];
  return key ? { key, track: track as SampledTrack<unknown> } : undefined;
}

type Key = Keyframe<unknown>;

/**
 * The panel under the lanes: an easing picker for a selected segment, or else the consumer's editor for a selected
 * key. An edit lands on the tracks as they are when it is made, not as they were drawn, and only while the key it was
 * drawn for is still at its place; it is refused while `held`, or while a press on the lanes is, whose drag's release
 * would undo it.
 */
export function TimelineInspector({ tracks, selection, segmentSelection, renderKeyEditor, held, pressHeld, onChange }: {
  tracks: readonly Track[];
  selection: KeySelection | null;
  segmentSelection: KeySelection | null;
  renderKeyEditor?: (ctx: KeyEditorCtx) => ReactNode;
  held: KeyEditorCtx['held'];
  pressHeld: () => boolean;
  onChange: (next: Track[]) => void;
}): ReactElement | null {
  const now = useLatest({ tracks, held });
  // Each key an edit here wrote, by the key it replaced, so an edit made late still knows its key once rewritten.
  const origins = useRef(new WeakMap<Key, Key>());
  const rootOf = (key: Key): Key => origins.current.get(key) ?? key;
  // The tracks an edit here last sent, over the tracks given then: a second edit in the same event builds on it. Any
  // render after it has the consumer's answer, which may decline it.
  const sent = useRef<{ from: readonly Track[]; next: Track[] } | null>(null);
  useLayoutEffect(() => { sent.current = null; });
  /** Applies `write` to the key `sel` names, when that is still `drawn` and `write` changes it. */
  const edit = (sel: KeySelection, drawn: Key, write: (tracks: readonly Track[], key: Key) => Track[] | undefined): void => {
    if (now.current.held !== undefined || pressHeld()) return;
    const given = now.current.tracks;
    const base = sent.current?.from === given ? sent.current.next : given;
    const at = sampledKeyAt(base, sel);
    if (!at || rootOf(at.key) !== rootOf(drawn)) return;
    const next = write(base, at.key);
    if (!next) return;
    origins.current.set(sampledKeyAt(next, sel)!.key, rootOf(at.key));
    sent.current = { from: given, next };
    onChange(next);
  };
  const easeTo = (sel: KeySelection, drawn: Key, easing: Parameters<typeof setKeyEasing>[2], shown = (k: Key) => k.easing): void =>
    edit(sel, drawn, (base, key) => (deepEqual(easing, shown(key)) ? undefined : setKeyEasing(base, sel, easing)));

  if (segmentSelection) {
    const segment = sampledKeyAt(tracks, segmentSelection);
    if (!segment) return null;
    const shownOf = (k: Key) => (isBlitsEasing(k.easing) ? resolveKeyEasing(k.easing) : k.easing);
    return (
      <div className={s.inspector}>
        <EasingPicker value={shownOf(segment.key)} onChange={(next) => easeTo(segmentSelection, segment.key, next, shownOf)} />
      </div>
    );
  }
  const selected = sampledKeyAt(tracks, selection);
  if (!renderKeyEditor || !selection || !selected) return null;
  return (
    <div className={s.inspector}>
      {renderKeyEditor({
        key: selected.key,
        track: selected.track,
        selection,
        commit: (next) => edit(selection, selected.key, (base, key) =>
          (deepEqual(next.value, key.value) ? undefined : setKeyValue(base, selection, next.value))),
        setEasing: (easing) => easeTo(selection, selected.key, easing),
        held,
      })}
    </div>
  );
}
