import { useLayoutEffect, useRef, useState, type RefObject } from 'react';
import type { Track } from '@weasel-js/animator';
import type { ControlDrag, ControlDragRun, ControlPress } from '@weasel-js/routing';
import { useControlDrags } from '@weasel-js/routing/react';
import type { Edit, EditCallbacks } from '@weasel-js/ui-input';
import { useControlEdits } from '../../useControlEdits';
import { insertKey, type KeySeed, type KeySelection } from './keys';
import { keyPart, type KeyPatch } from './keyPart';

/** What a lane answers of a drag it starts. */
export interface LaneDrag {
  /** Asked after each render: false once the lane no longer draws what is dragged, which cancels the drag. */
  live(): boolean;
  /** The edit changed something and has been committed. */
  landed(): void;
}

/** Begins the drag of the key mark `keyIndex` from a press on it, or null for none. */
export type KeyPress = (keyIndex: number, press: ControlPress) => ControlDragRun | null;

/** One lane's edits of its track's keys. The timeline has one edit at a time, over all its lanes. */
export interface LaneEdits {
  /** Whether a key is held anywhere on the timeline, from the press on. */
  readonly active: boolean;
  /** Has `begin` answer each press on the key marks in `track`, the lane's own element, until it is offered another.
   *  The drag is the timeline's, so a lane leaving does not end it with the tracks as they were before that render. */
  offer(track: Element, begin: KeyPress | null): void;
  /** Opens a drag's edit of `fields` of key `keyIndex`, or null where the timeline takes none. */
  begin(keyIndex: number, fields: readonly (keyof KeyPatch)[], drag: LaneDrag): Edit<KeyPatch> | null;
  /** A key step: an edit at once. */
  step(keyIndex: number, patch: KeyPatch, landed: () => void): void;
  insert(atMs: number): void;
}

/** What the timeline does as its edits are reported. */
export interface TrackEditHost extends EditCallbacks<Track[]> {
  refuses: boolean;
  seed?: KeySeed;
  /** Each list, as it goes out, with where it leaves the key an edit selects. */
  send(next: readonly Track[], sel?: KeySelection | null): void;
  /** An edit that selects a key is over, committed; or, for `endEdit`, any other is, or one was canceled. */
  selectKey(sel: KeySelection | null, after: readonly Track[]): void;
  endEdit(phase: 'committed' | 'canceled'): void;
}

/** Whether what calls it is mounted with `on` set, read live, for {@link LaneDrag.live}. */
export function useDrawn(on: boolean) {
  const drawn = useRef(false);
  useLayoutEffect(() => {
    drawn.current = on;
    return () => { drawn.current = false; };
  }, [on]);
  return drawn;
}

/** What the edit in flight is of, beside its part. Empty between edits: it holds the tracks as they were at the press. */
interface Opened extends Partial<LaneDrag> {
  mode?: 'dope' | 'graph';
  /** The key to select once it commits. Unset, the selection stays. */
  selects?: () => KeySelection | null;
}

/**
 * A timeline's edits, one at a time, over its whole track list: `lane` for the keys on one, and `apply` for a list
 * changed elsewhere, selecting `selection` with it when given. `root` holds every lane, and hears their key drags.
 */
export function useTrackEdits(root: RefObject<HTMLElement | null>, tracks: readonly Track[], host: TrackEditHost, mode?: Opened['mode']) {
  const opened = useRef<Opened>({});
  const { onInput, onChange, onCancel, send, selectKey, endEdit } = host;
  const { edits } = useControlEdits<readonly Track[]>(tracks, {
    onInput: onInput && ((list) => {
      const next = list as Track[];
      const of = opened.current;
      send(next, of.selects?.());
      try {
        onInput(next);
      } finally {
        // An owner that renders at once, on the last input of an edit already closed, has had it cleared below.
        opened.current = of;
      }
    }),
    onChange: (list) => {
      const next = list as Track[];
      const { selects, landed } = opened.current;
      opened.current = {};
      landed?.();
      send(next, selects?.());
      onChange?.(next);
      if (selects) selectKey(selects(), next);
      else endEdit('committed');
    },
    onCancel: () => {
      opened.current = {};
      endEdit('canceled');
      onCancel?.();
    },
  }, { refuses: host.refuses });
  // Ahead of the drags' own effect, which takes the rest of the drag with an edit that has ended.
  useLayoutEffect(() => {
    if (!edits.active) opened.current = {};
    else if (opened.current.mode !== mode || opened.current.live?.() === false) edits.end();
  });
  const [{ lanes, drags }] = useState(() => {
    const lanes = new WeakMap<Element, KeyPress | null>();
    const drags: ControlDrag[] = [{
      id: 'timeline.key.move', label: 'Move key', opens: 'travel',
      begin: (press) => {
        const mark = press.element.closest('[data-keyframe-index]');
        // A lane's own marks are its track's children; a graph's are its plot's, and a nested timeline's its own.
        const begin = mark?.parentElement && lanes.get(mark.parentElement);
        return begin ? begin(Number(mark.getAttribute('data-keyframe-index')), press) : null;
      },
    }];
    return { lanes, drags };
  });
  useControlDrags(root, drags);

  const partOf = (sel: KeySelection, fields: readonly (keyof KeyPatch)[]) => {
    const part = keyPart(tracks, sel, fields);
    // An easing is the segment's, whose selection it leaves alone.
    return { part, selects: fields.includes('t') ? part.placed : undefined };
  };
  const apply = (next: Track[], selection?: KeySelection | null): void => {
    if (edits.active) return;
    opened.current = { selects: selection === undefined ? undefined : () => selection };
    edits.step(next);
  };
  const lane = (trackPath: readonly number[]): LaneEdits => ({
    get active() { return edits.active; },
    offer: (track, begin) => { lanes.set(track, begin); },
    begin: (keyIndex, fields, own) => {
      if (edits.active) return null;
      const { part, selects } = partOf({ trackPath, keyIndex }, fields);
      opened.current = { ...own, selects, mode };
      return edits.begin(part);
    },
    step: (keyIndex, patch, landed) => {
      if (edits.active) return;
      const { part, selects } = partOf({ trackPath, keyIndex }, Object.keys(patch) as (keyof KeyPatch)[]);
      opened.current = { landed, selects };
      edits.step(patch, part);
    },
    insert: (atMs) => {
      if (edits.active || host.refuses) return;
      const r = insertKey(tracks, trackPath, atMs, host.seed);
      if (r.selection) apply(r.tracks, r.selection);
    },
  });
  return { editing: () => edits.active, lane, apply };
}
