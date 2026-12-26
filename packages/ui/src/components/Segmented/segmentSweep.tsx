/**
 * A segmented bar's sweep: a drag across its segments sets each one it
 * reaches to what the press set the pressed one to, through the bar's
 * selection model; pressed with Alt, it solos the segments it reaches
 * (ui-input's `soloSweepFrom`). It is a control drag on the bar's row
 * (`useControlDrags`), so it is settled by the gesture system like any other:
 * a segment running a drag of its own, or a nested surface, takes the press instead. A
 * segment's slot is never swept, nor is a bar nested in it.
 */
import { useControlDrags } from '@weasel-js/routing/react';
import { createSweepDrag, type ControlDrag, type ModifierState } from '@weasel-js/routing';
import { useLatest, useListenOn } from '@weasel-js/react';
import { useEffect, useLayoutEffect, useMemo, useRef, type RefObject } from 'react';
import { flushSync } from 'react-dom';
import { SLOT_ATTR } from './segmentCell';
import { createLiveSelectionModel, refill, soloSweepFrom, sweepFrom, type SelectionModel, type SelectState } from '@weasel-js/ui-input';

/** The attribute naming a segment's index, which is what a sweep reaches. */
export const SWEEP_INDEX_ATTR = 'data-sweep-index';

/** The press a segmented bar's sweep would start from. */
export interface SegmentSweepPress<V> {
  /** The segment pressed. */
  value: V;
  /** Its state as pressed. The sweep sets every segment it reaches to the opposite of `'on'`. */
  state: SelectState;
  modifiers: ModifierState;
}

/** What turns a segmented bar's sweep on: always, or per press. */
export type SegmentSweep<V> = boolean | ((press: SegmentSweepPress<V>) => boolean);

/** How a sweep ended: released (`'commit'`), canceled by Escape with its pointer still down (`'cancel'`), or its
 *  pointer lost (`'lost'`), which no click follows. */
export type SweepEnd = 'commit' | 'cancel' | 'lost';

/** A sweep run as one edit of the consumer's own: begun as the sweep starts, before its first step; committed as it
 *  is released; and canceled for Escape or a lost pointer, in place of the bar putting each segment back through its
 *  `onChange`, which can say only on or off. */
export interface SegmentSweepEdit {
  begin(): void;
  commit(): void;
  cancel(): void;
}

export interface SegmentSweeperProps<V> {
  rootRef: RefObject<HTMLElement | null>;
  values: readonly V[];
  /** Whether segment `index` can be swept: not disabled. */
  sweepable(index: number): boolean;
  model: SelectionModel;
  sweep: SegmentSweep<V>;
  /** A sweep that leaves nothing on turns everything on as it ends. */
  refill?: boolean;
  /** The consumer's edit each sweep runs as. */
  edit?: SegmentSweepEdit;
  /** Called as a sweep ends, with the pointer that pressed it, so the click its release makes is not taken for a press. */
  swept(how: SweepEnd, pointer?: number): void;
}

/** A click guard for a bar with a sweep: `swept` as a sweep ends, and `sweeping(click)` is true for a click a pointer
 *  made until the one its release makes has passed. A canceled sweep's pointer is still down, so its guard holds until
 *  that pointer releases, is canceled, or presses again; another pointer's press leaves it held. A click no pointer made
 *  (`detail` 0: a key, assistive tech, `.click()`) is never refused. It listens in the document `root` is in, and a
 *  guard whose bar has unmounted ignores `swept`. */
export function useSweepGuard(root: RefObject<Element | null>): { swept: (how?: SweepEnd, pointer?: number) => void; sweeping: (click: { detail: number }) => boolean } {
  const just = useRef(false);
  const listening = useRef<(() => void) | null>(null);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      listening.current?.();
    };
  }, []);
  return {
    swept: (how = 'commit', pointer) => {
      listening.current?.();
      if (!mounted.current) return;
      just.current = true;
      const clear = (): void => { just.current = false; };
      if (how !== 'cancel') {
        setTimeout(clear, 0);
        return;
      }
      // The set's own document, which may be a frame's: the release and the next press happen there.
      const doc = root.current?.ownerDocument;
      if (!doc) {
        clear();
        return;
      }
      const ours = (event: PointerEvent): boolean => pointer === undefined || event.pointerId === pointer;
      const released = (event: PointerEvent): void => {
        if (!ours(event)) return;
        stop();
        setTimeout(clear, 0);
      };
      const pressed = (event: PointerEvent): void => {
        if (!ours(event)) return;
        stop();
        clear();
      };
      const stop = (): void => {
        if (listening.current === stop) listening.current = null;
        doc.removeEventListener('pointerup', released, true);
        doc.removeEventListener('pointercancel', released, true);
        doc.removeEventListener('pointerdown', pressed, true);
      };
      doc.addEventListener('pointerup', released, true);
      doc.addEventListener('pointercancel', released, true);
      doc.addEventListener('pointerdown', pressed, true);
      listening.current = stop;
    },
    sweeping: (click) => just.current && click.detail !== 0,
  };
}

/** Whether `a` and `b` list the same values in the same order. */
function sameValues<V>(a: readonly V[], b: readonly V[]): boolean {
  return a.length === b.length && a.every((v, i) => Object.is(v, b[i]));
}

/** Sets each segment of the bar `now` draws whose value `was` holds back to on or off as `was` says. */
function revertByValue<V>(was: ReadonlyMap<V, boolean>, now: { values: readonly V[]; model: SelectionModel }): void {
  const changes = new Map<number, boolean>();
  now.values.forEach((v, i) => {
    const on = was.get(v);
    if (on !== undefined && (now.model.stateOf(i) === 'on') !== on) changes.set(i, on);
  });
  if (changes.size > 0) now.model.edit().apply(changes);
}

/** `model`, whose edits call `note` with each index they set and what they set it to. */
function noting(model: SelectionModel, note: (index: number, on: boolean) => void): SelectionModel {
  return {
    get mode() { return model.mode; },
    get followsFocus() { return model.followsFocus; },
    stateOf: (i) => model.stateOf(i),
    press: (i) => model.press(i),
    edit: (from) => {
      const edit = model.edit(from);
      return {
        set: (i, on) => {
          note(i, on);
          edit.set(i, on);
        },
        apply: (changes) => {
          changes.forEach((on, i) => note(i, on));
          edit.apply(changes);
        },
        revert: () => edit.revert(),
      };
    },
  };
}

/** The pointers now down, and the one that last pressed in `root`, which is the one a sweep starting there runs on.
 *  Releases are heard from mount on, ahead of the pointer session a press opens, so a cancel that session reports for a
 *  lifted pointer finds it already gone, and another finger's press or release never stands for the sweep's own. */
function usePressingPointers(root: RefObject<HTMLElement | null>, active: boolean): RefObject<{ last?: number; down: Set<number> }> {
  const pointers = useRef<{ last?: number; down: Set<number> }>({ down: new Set() });
  // A row turning curved or straight draws a new root, which the listeners follow.
  useListenOn(root, active ? (el) => {
    const doc = el.ownerDocument;
    const pressed = (event: PointerEvent): void => {
      pointers.current.last = event.pointerId;
      pointers.current.down.add(event.pointerId);
    };
    const lifted = (event: PointerEvent): void => { pointers.current.down.delete(event.pointerId); };
    el.addEventListener('pointerdown', pressed, true);
    doc.addEventListener('pointerup', lifted, true);
    doc.addEventListener('pointercancel', lifted, true);
    return () => {
      el.removeEventListener('pointerdown', pressed, true);
      doc.removeEventListener('pointerup', lifted, true);
      doc.removeEventListener('pointercancel', lifted, true);
    };
  } : null);
  return pointers;
}

const NO_DRAGS: readonly ControlDrag[] = [];

/** Runs the sweep on a row that takes its drags itself (`useControlDrags`). Renders nothing. */
export function SegmentSweeper<V>(props: SegmentSweeperProps<V>): null {
  useControlDrags(props.rootRef, useSegmentSweepDrags(props.rootRef, props));
  return null;
}

/**
 * The sweep's drag on the row `rootRef` holds, for a row that offers it a press in one list with drags of its own:
 * ahead of a curved row's scroll, so a press the sweep declines (its `sweep` function says no, its segment or the bar is
 * held) scrolls the row. None while `props` is null.
 */
export function useSegmentSweepDrags<V>(rootRef: RefObject<HTMLElement | null>, props: SegmentSweeperProps<V> | null): readonly ControlDrag[] {
  const latest = useLatest(props!);
  const pointer = usePressingPointers(rootRef, props !== null);
  // Counts each commit that drew the values in another order, so a sweep sees a reorder it had no step during.
  const order = useRef<{ values: readonly V[]; moves: number }>({ values: [], moves: 0 });
  useLayoutEffect(() => {
    const values = props?.values ?? [];
    if (!sameValues(order.current.values, values)) order.current = { values, moves: order.current.moves + 1 };
  });
  const drags = useMemo(() => [createSweepDrag<number>({
    surface: () => latest.current.rootRef.current,
    keyOf: (el) => {
      // A bar nested in a segment's slot numbers its own segments, and they are not this bar's.
      const slot = el.closest(`[${SLOT_ATTR}]`);
      if (slot && latest.current.rootRef.current?.contains(slot)) return undefined;
      const raw = el.getAttribute(SWEEP_INDEX_ATTR);
      const index = raw === null ? NaN : Number(raw);
      return Number.isInteger(index) && latest.current.sweepable(index) ? index : undefined;
    },
    begin: ({ key, ctx }) => {
      const p = latest.current;
      const state = p.model.stateOf(key);
      if (typeof p.sweep === 'function' && !p.sweep({ value: p.values[key]!, state, modifiers: ctx.modifiers })) return null;
      // The run counts segments by their place at the press. Once the bar's values move, it reaches no more, even
      // after they move back, and a cancel puts back by its value each segment the run changed, and no other.
      const pressed = p.values;
      const was = new Map(pressed.map((v, i) => [v, p.model.stateOf(i) === 'on']));
      const changed = new Set<V>();
      // Each step reports through the bar's latest model, and renders before the next, so its handler sees the
      // value it now holds even when one move reaches several segments.
      const model = noting(createLiveSelectionModel(() => latest.current.model, () => latest.current.values.length), (index, on) => {
        const value = pressed[index];
        if (value !== undefined && was.get(value) !== on) changed.add(value);
      });
      const sweepable = (index: number): boolean => latest.current.sweepable(index);
      const run = ctx.modifiers.alt
        ? soloSweepFrom(model, key, p.values.length, sweepable)
        : sweepFrom(model, key);
      const moves = order.current.moves;
      const moved = (): boolean => order.current.moves !== moves || !sameValues(latest.current.values, pressed);
      const undo = (): void => (moved() ? revertByValue(new Map([...was].filter(([v]) => changed.has(v))), latest.current) : run.revert());
      const by = pointer.current.last;
      // The consumer's edit, begun at the sweep's first step, since a press that never travels opens no sweep and
      // ends none, and ended by the same one however the bar re-renders meanwhile.
      const edit = p.edit;
      let begun = false;
      const finish = (end: 'commit' | 'cancel'): void => {
        // Escape and a blur cancel with the pointer still down, to click as it releases; a lost pointer makes no click.
        const how: SweepEnd = end === 'cancel' && (by === undefined || !pointer.current.down.has(by)) ? 'lost' : end;
        latest.current.swept(how, by);
        if (how !== 'commit') {
          if (!edit) undo();
          else if (begun) edit.cancel();
          return;
        }
        if (edit && begun) edit.commit();
        if (latest.current.refill) refill(latest.current.model, latest.current.values.length, latest.current.sweepable);
      };
      return {
        enter: ({ key: index }) => {
          // Every step passes here, the first one too, which the sweep enters from the press without asking `keyOf`:
          // a segment, or the whole bar, held since the press is not changed.
          if (moved() || !latest.current.sweepable(index)) return;
          if (edit && !begun) {
            begun = true;
            edit.begin();
          }
          flushSync(() => run.reach(index));
        },
        end: finish,
      };
    },
  })], [latest, pointer, order]);
  return props === null ? NO_DRAGS : drags;
}
