import type { Keyframe, Track } from '@weasel-js/animator';
import { deepEqual } from '@weasel-js/registry';
import type { EditPart } from '@weasel-js/ui-input';
import { trackAtPath } from './lanes';
import { entriesOf, putEntry, type KeySelection } from './keys';
import { entryIn, isCopy, mayBe, trackPathIn, type HeldKey } from './heldKey';

/** What an edit changes of one key or event crossing. */
export type KeyPatch = Partial<Pick<Keyframe<unknown>, 't' | 'value' | 'easing'>>;

/** One key's part of a track list, and where it was last written. */
export interface KeyPart extends EditPart<readonly Track[], KeyPatch> {
  placed(): KeySelection;
}

/** How many tracks are in the list that the one at `path` is in. */
function siblings(tracks: readonly Track[], path: readonly number[]): number {
  if (path.length === 1) return tracks.length;
  const parent = trackAtPath(tracks, path.slice(0, -1));
  return parent?.kind === 'timeline' ? parent.timeline.tracks.length : 0;
}

/**
 * The `fields` of the key or event at `sel` in `tracks`. A write changes only those, on the list as it is then, so
 * any other edit made meanwhile, to its own track's other keys too, survives it. The part finds the track where it now
 * sits: itself, as last written, or the track now holding the key, by the key's own object or the one last written. For
 * an owner that copies what it is sent, it is the one at the same place while that is a copy of its track, as
 * {@link isCopy} tells, the lists around it keep their lengths, and the key there {@link mayBe} it. Otherwise it is gone.
 */
export function keyPart(tracks: readonly Track[], sel: KeySelection, fields: readonly (keyof KeyPatch)[]): KeyPart {
  const pressed: HeldKey = { tracks, sel };
  const entryAt = (list: readonly Track[], where: KeySelection): Keyframe<unknown> | undefined =>
    entriesOf(trackAtPath(list, where.trackPath))?.[where.keyIndex] as Keyframe<unknown> | undefined;
  const key = entryAt(tracks, sel);
  // As last written: a consumer echoing its input holds these in place of the pressed ones.
  let wrote: HeldKey | undefined;
  const placed = (): KeySelection => (wrote ?? pressed).sel;

  const copyIn = (list: readonly Track[]): KeySelection | undefined => {
    const { trackPath } = placed();
    if (siblings(list, trackPath) !== siblings(tracks, sel.trackPath)) return undefined;
    const copies = (wrote ? [wrote, pressed] : [pressed]).flatMap((held) => {
      const where = { trackPath, keyIndex: held.sel.keyIndex };
      const entry = entryAt(list, where);
      return entry && isCopy(held, list, where, fields.includes('t')) ? [{ held, where, entry }] : [];
    });
    // Its place at the press and where it was written may both be there: a key as it was at either is the surer.
    return (copies.find(({ held, entry }) => deepEqual(entry, entryAt(held.tracks, held.sel)))
      ?? copies.find(({ held, entry }) => mayBe(held, entry, fields)))?.where;
  };

  const find = (list: readonly Track[]): KeySelection | undefined => {
    if (!key) return undefined;
    const near = placed();
    for (const held of wrote ? [pressed, wrote] : [pressed]) {
      const trackPath = trackPathIn(held, list, near.trackPath);
      if (trackPath) return { trackPath, keyIndex: held.sel.keyIndex };
    }
    return (wrote && entryIn(wrote, list)) ?? entryIn(pressed, list, { trackPath: near.trackPath, keyIndex: sel.keyIndex }) ?? copyIn(list);
  };

  return {
    placed,
    read: (list) => {
      const where = find(list);
      if (!where) return undefined;
      const entry = entryAt(list, where)!;
      return Object.fromEntries(fields.map((f) => [f, entry[f]]));
    },
    write: (list, patch) => {
      const where = find(list);
      if (!where) return list;
      const was = entryAt(list, where)!;
      const entry = { ...was, ...patch };
      // On the graph a key keeps its side of a neighbor whose time it lands on; on a lane it goes past it, but for its
      // own time, where it goes back to its place among the keys sharing it. One whose time stays keeps the place it has.
      const home = entry.t !== was.t && (fields.includes('value') || entry.t === key?.t) ? sel.keyIndex : undefined;
      const next = putEntry(list, where, entry, home);
      wrote = { tracks: next.tracks, sel: next.selection! };
      return next.tracks;
    },
  };
}
