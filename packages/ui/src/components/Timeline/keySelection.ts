import { useEffect, useState } from 'react';
import { useLatest } from '@weasel-js/react';
import type { Track } from '@weasel-js/animator';
import { samePath, type KeySelection } from './keys';
import { trackAtPath } from './lanes';
import { isStillAt } from './heldKey';
import { useHeld } from './timelineState';

/** What is selected in `tracks`: a key, or the segment into one, or neither. */
interface Shown {
  tracks: readonly Track[];
  key: KeySelection | null;
  segment: KeySelection | null;
}

/** An edit the timeline sent out, from its first send until its result, or something else, is shown. */
interface PendingEdit {
  /** As things were before the first send, and as they are in what was last sent. */
  base: Shown;
  sent: Shown;
  phase: 'open' | 'committed' | 'canceled';
}

/** What the hook holds beside the selected key itself, which may be the consumer's. */
interface Held {
  /** The tracks the selection was last checked against, and the key that was then. */
  tracks: readonly Track[];
  keyId: string;
  segment: KeySelection | null;
  /** The given selection last seen, and the key selection the timeline has given up, which a consumer may still give:
   *  one it has not been `told` is dropped is reported once rendered. */
  givenId: string;
  gaveUp: { id: string; told: boolean } | null;
  pending: PendingEdit | null;
  /** The edit last checked against `tracks`, and which side of it they show. */
  checked: PendingEdit | null;
  side: 'base' | 'sent' | null;
  /** The key as a preview shown left it. */
  previewed: KeySelection | null;
}

const idOf = (sel: KeySelection | null | undefined): string => (sel ? `${sel.trackPath.join('.')}:${sel.keyIndex}` : String(sel));

/** Which side of `edit` `tracks` show, or `null` for neither. */
function sideOf({ base, sent }: PendingEdit, tracks: readonly Track[]): 'base' | 'sent' | null {
  const [was, now] = [base.key ?? base.segment, sent.key ?? sent.segment];
  const either = now ?? was;
  if (!either) return 'sent';
  // With nothing selected on one side, only the track tells.
  const shows = (side: Shown, sel: KeySelection | null): boolean =>
    isStillAt({ tracks: side.tracks, sel: sel ?? { trackPath: either.trackPath, keyIndex: -1 } }, tracks);
  const [there, before, after] = [tracks, base.tracks, sent.tracks].map((list) => trackAtPath(list, either.trackPath));
  // An edit of a value alone reads as a copy of the track before it.
  const unapplied = there === before && there !== after;
  if (!unapplied && shows(sent, now)) return 'sent';
  return shows(base, was) ? 'base' : null;
}

/** `h` brought up to a consumer's `given` selection, the selected key `key`, and `tracks`; `h` itself when it is. */
function broughtUp(h: Held, given: KeySelection | null | undefined, key: KeySelection | null, tracks: readonly Track[]): Held {
  let next = h;
  const givenId = idOf(given);
  if (givenId !== h.givenId) {
    const { pending } = h;
    const own = pending !== null && (givenId === idOf(pending.sent.key) || givenId === idOf(pending.base.key));
    next = { ...h, givenId, gaveUp: null, segment: given ? null : h.segment, pending: own ? pending : null };
  }
  const keyId = idOf(key);
  const { pending } = next;
  const drop = (): Held['gaveUp'] => (!key || next.gaveUp?.id === keyId ? next.gaveUp : { id: keyId, told: false });
  if (pending) {
    if (next.tracks === tracks && next.checked === pending) return next;
    const side = sideOf(pending, tracks);
    if (side) {
      const over = pending.phase === 'canceled' || (pending.phase === 'committed' && side === 'sent');
      const previewed = pending.phase === 'open' && side === 'sent' ? pending.sent.key : null;
      return { ...next, tracks, keyId, pending: over ? null : pending, checked: pending, side, previewed };
    }
    if (next.tracks === tracks) return { ...next, checked: pending };
    return { ...next, tracks, keyId, segment: null, gaveUp: drop(), pending: null, previewed: null };
  }
  if ((next.tracks === tracks && next.keyId === keyId) || (!key && !next.segment && next.keyId === keyId)) return next;
  const stands = (sel: KeySelection): boolean => isStillAt({ tracks: next.tracks, sel }, tracks);
  return {
    ...next, tracks, keyId, previewed: null,
    gaveUp: key && next.keyId === keyId && !stands(key) ? drop() : next.gaveUp,
    segment: next.segment && stands(next.segment) ? next.segment : null,
  };
}

/**
 * A timeline's selected key, held unless `given`, and its selected segment, always held here. A key and a segment are
 * one selection: taking either gives up the other, and a key selection arriving through `given` drops the segment.
 *
 * Either is dropped once its track changes by an edit the timeline did not send, which may have moved its index onto
 * another key. A given key selection the timeline gives up, for that, for a segment, or for `selectKey(null)`, is
 * reported as `null` and stays dropped, though still given, until another is given or `selectKey` takes it again.
 *
 * `send` tells of an edit going out, with where it leaves the selected key when it moves it. Until its end is shown,
 * tracks as they were before its first send show the selection from then, and tracks as sent show the one it left; once
 * they show that end, or neither, nothing it sent lets a change through. `selectKey` with the tracks `after` it ends an
 * edit that selects a key, and `endEdit` any other. `inspected` is the selection as it reads in a preview shown, which
 * can re-sort the dragged key to another index.
 */
export function useKeyAndSegment(
  given: KeySelection | null | undefined, tracks: readonly Track[], onSelectionChange?: (sel: KeySelection | null) => void,
) {
  const [key, setKey] = useHeld<KeySelection | null>(given, null, onSelectionChange);
  const [state, setHeld] = useState<Held>(() => ({
    tracks, keyId: idOf(key), segment: null, givenId: idOf(given), gaveUp: null, pending: null, checked: null, side: null, previewed: null,
  }));
  const held = broughtUp(state, given, key, tracks);
  if (held !== state) setHeld(held);

  const back = held.side === 'base' ? held.pending?.base : undefined;
  const selection = back ? back.key : idOf(key) === held.gaveUp?.id ? null : key;
  const segmentSelection = back ? back.segment : held.segment;
  const { previewed } = held;
  const inspected = selection && previewed && samePath(previewed.trackPath, selection.trackPath) ? previewed : selection;
  const shown = useLatest<Shown>({ tracks, key: selection, segment: segmentSelection });

  const stale = key !== null && held.gaveUp?.told === false ? held.gaveUp.id : null;
  const drop = useLatest(() => setKey(null));
  useEffect(() => { if (stale !== null) drop.current(); }, [stale, drop]);

  const send = (next: readonly Track[], sel?: KeySelection | null): void => {
    const now = shown.current;
    setHeld((h) => {
      const base = h.pending?.phase === 'open' ? h.pending.base : now;
      return { ...h, pending: { base, sent: { ...base, tracks: next, ...(sel === undefined ? {} : { key: sel }) }, phase: 'open' } };
    });
  };
  const endEdit = (phase: 'committed' | 'canceled'): void =>
    setHeld((h) => (h.pending?.phase === 'open' ? { ...h, pending: { ...h.pending, phase } } : h));
  /** Selects `sel`, as it reads in `after` when an edit just committed changes the tracks. */
  const selectKey = (sel: KeySelection | null, after?: readonly Track[]): void => {
    setKey(sel);
    const id = idOf(sel);
    const now = shown.current;
    setHeld((h) => {
      const gaveUp = sel ? (h.gaveUp?.id === id ? null : h.gaveUp) : { id: idOf(key), told: true };
      if (!after) return { ...h, tracks, keyId: id, segment: null, gaveUp, pending: null, previewed: null };
      const base = h.pending?.phase === 'open' ? h.pending.base : now;
      return { ...h, segment: null, gaveUp, pending: { base, sent: { tracks: after, key: sel, segment: null }, phase: 'committed' } };
    });
  };
  const selectSegment = (sel: KeySelection): void => {
    setHeld((h) => ({ ...h, tracks, keyId: idOf(key), segment: sel, gaveUp: key ? { id: idOf(key), told: true } : h.gaveUp, pending: null, previewed: null }));
    if (selection) setKey(null);
  };
  const dropSegment = (): void => setHeld((h) => {
    const { pending, segment } = h;
    if (!segment && !pending?.base.segment && !pending?.sent.segment) return h;
    return {
      ...h,
      segment: null,
      pending: pending && (pending.base.segment || pending.sent.segment)
        ? { ...pending, base: { ...pending.base, segment: null }, sent: { ...pending.sent, segment: null } }
        : pending,
    };
  });
  return { selection, inspected, segmentSelection, selectKey, selectSegment, dropSegment, send, endEdit };
}
