import { useLayoutEffect, useRef, useState, type ReactElement, type ReactNode, type RefObject } from 'react';
import {
  LIST_END, cutPlacesIn, cutRangeIn, groupsOf, withCut, withCutMoved, withoutCut, type CutGroup, type CutPlace, type RowSpan,
} from '@weasel-js/ui-logic';
import { activeNear, focusIsNowhere } from '../../focusNear';
import { REORDER_SKIP } from '../../useReorderDragList';
import type { CutKey } from '@weasel-js/ui-input';
import { CutBar } from './CutBar';
import { CutDragger, type CutPreview } from './cutDrag';
import { sameCuts, type CutDrag } from './cutDragSession';
import { useCutKeys } from './cutKeys';
import s from './CutBar.module.css';

/** The props that split an {@link ItemList} into groups with cuts. */
export interface ItemListCutProps {
  /**
   * Cuts splitting the rows into groups, each named by the id of the first row of the group below it, or
   * `LIST_END` for a cut below the last row. Rows inserted or removed elsewhere leave the
   * groups as they were, and moving a cut's row carries the cut with it. A cut naming no row draws nothing, and nor
   * does one at either end of the list unless `minGroup` is 0. Set without `onCutsChange`, the cuts are drawn but
   * fixed.
   */
  cuts?: readonly string[];
  /**
   * The cuts changed: one drag of a cut (one call at its release), a key on a focused cut (the arrows along the
   * list, Home and End, Delete), or Mod+Enter on a row, which cuts above it. An edit keeps every other cut in its
   * slot of the array.
   */
  onCutsChange?(cuts: string[]): void;
  /** Heads each group, the first included, with what it returns. */
  renderGroup?(group: CutGroup): ReactNode;
  /** Text drawn over the cut above `group`, which also names the cut to assistive tech. */
  cutLabel?(group: CutGroup): string | undefined;
  /** The cut above `group` waits on a change, such as a move the app has yet to confirm: it draws a spinner beside its
   *  label and reads as busy. */
  cutBusy?(group: CutGroup): boolean;
  /** The fewest rows a group may hold: a dragged cut stops short of it, and Mod+Enter refuses a cut under it. Default 1.
   *  0 lets the first and last groups be empty, so a cut may sit above the first row or below the last. */
  minGroup?: number;
  /** Which way the rows run. `x` lays them in a row, moves between them with Left and Right, and stands each cut
   *  upright. Default `y`. */
  axis?: 'x' | 'y';
}

interface ListCutsInput extends Omit<ItemListCutProps, 'axis'> {
  ids: readonly string[];
  axis: 'x' | 'y';
  rootRef: RefObject<HTMLElement | null>;
  /** Cuts move: the list is neither disabled nor read-only. */
  movable: boolean;
  /** The list is a grid, so a cut or a head is a `row` holding one `gridcell`; else it is a `listitem`. */
  grid: boolean;
  /** Cuts are in the tab order. */
  reachable: boolean;
  held: { 'aria-disabled'?: boolean | undefined; 'aria-describedby'?: string | undefined };
  rowEl(id: string): HTMLElement | undefined;
  focusRow(id: string): void;
}

/** What a list draws for its cuts: what goes ahead of row `i` (after the last row for `i` the row count), as keyed
 *  siblings of the rows, the drag's dispatcher, and Mod+Enter's handler. */
export interface ListCuts {
  before(i: number): ReactElement[];
  dragger: ReactNode;
  cutAbove: ((id: string) => void) | undefined;
}

/** What stands between rows, in the roles a list of its kind may own. */
function Standing({ grid, className, children }: { grid: boolean; className: string; children: ReactNode }): ReactElement {
  return (
    <div className={className} role={grid ? 'row' : 'listitem'} {...{ [REORDER_SKIP]: '' }}>
      {grid ? <div role="gridcell" className={s.holder}>{children}</div> : children}
    </div>
  );
}

/** Each drawn row's extent along the list's axis, in client pixels. */
function rowSpans(ids: readonly string[], axis: 'x' | 'y', rowEl: ListCutsInput['rowEl']): RowSpan[] {
  return ids.flatMap((id) => {
    const r = rowEl(id)?.getBoundingClientRect();
    if (!r) return [];
    return [axis === 'x' ? { start: r.left, end: r.right } : { start: r.top, end: r.bottom }];
  });
}

/** A list's cuts: the bars and group heads between its rows, their keys and their drag. */
export function useListCuts(o: ListCutsInput): ListCuts {
  const { ids, axis, onCutsChange, renderGroup, cutLabel } = o;
  const [preview, setPreview] = useState<CutPreview | null>(null);
  const cancelDrag = useRef<(() => void) | null>(null);
  const activeDrag = useRef<CutDrag | null>(null);
  const bars = useRef(new Map<number, HTMLDivElement>());
  const refocus = useRef<{ slot: number; before: readonly string[]; cuts: readonly string[] } | null>(null);
  const cuts = preview?.cuts ?? o.cuts ?? [];
  const rules = { minGroup: o.minGroup ?? 1 };
  const editable = onCutsChange !== undefined;
  const keys = useCutKeys(cuts);

  // The rows or cuts may change mid-drag, so the drag places itself again after each render. This runs here rather than
  // in the dragger because a child's layout effect runs before the rows after it have their refs back.
  useLayoutEffect(() => { activeDrag.current?.sync(); });

  // Moving a bar among its siblings moves its node, which drops focus. Only the render showing the key's edit puts it
  // back, and only while focus is still lost.
  useLayoutEffect(() => {
    const pending = refocus.current;
    if (pending === null) return;
    const el = bars.current.get(pending.slot);
    const given = o.cuts ?? [];
    if (sameCuts(given, pending.cuts)) {
      refocus.current = null;
      if (el && focusIsNowhere(el)) el.focus();
    } else if (!el || !sameCuts(given, pending.before) || activeNear(el) !== el) {
      refocus.current = null;
    }
  });

  if (!editable && !o.cuts?.length && !renderGroup) return { before: () => [], dragger: null, cutAbove: undefined };

  const places = cutPlacesIn(ids, cuts, rules);
  const groups = groupsOf(ids, cuts, rules);
  // Under `minGroup: 0` the first group may be empty, so two groups start at gap 0.
  const at = new Map<number, { place: CutPlace | null; group: CutGroup }[]>();
  groups.forEach((group, g) => {
    const gap = g === 0 ? 0 : places[g - 1]!.gap;
    at.set(gap, [...(at.get(gap) ?? []), { place: g === 0 ? null : places[g - 1]!, group }]);
  });

  const onKey = (place: CutPlace) => (key: CutKey) => {
    const given = o.cuts ?? [];
    // Mid-drag the bars show the drag's cuts; a key edits the owner's cut in the same slot, which ends the drag.
    const cut = given[place.slot];
    if (cut === undefined) return;
    cancelDrag.current?.();
    if (key.kind === 'remove') {
      onCutsChange?.([...withoutCut(given, cut)]);
      o.focusRow(cut === LIST_END ? ids.at(-1)! : cut);
      return;
    }
    const next = withCutMoved(ids, given, cut, key.gap, rules);
    if (next === given) return;
    refocus.current = { slot: place.slot, before: given, cuts: next };
    onCutsChange?.([...next]);
  };

  // A separator takes no `aria-readonly`, so a read-only list marks its editable cuts disabled.
  const barHeld = editable && !o.movable ? { ...o.held, 'aria-disabled': true } : o.held;
  const before = (i: number): ReactElement[] => (at.get(i) ?? []).flatMap(({ place, group }) => {
    const range = place && cutRangeIn(ids, cuts, place.cut, rules);
    return [
      place && range ? (
        <Standing key={`cut:${keys[place.slot]}`} grid={o.grid} className={s.holder}>
          <CutBar
            slot={place.slot}
            range={range}
            axis={axis}
            label={cutLabel?.(group)}
            busy={o.cutBusy?.(group)}
            editable={editable}
            reachable={editable && o.reachable}
            movable={editable && o.movable}
            dragging={preview?.slot === place.slot}
            held={barHeld}
            onKey={onKey(place)}
            barRef={(el) => {
              if (el) bars.current.set(place.slot, el);
              else bars.current.delete(place.slot);
            }}
          />
        </Standing>
      ) : null,
      renderGroup ? (
        <Standing key={`head:${place ? keys[place.slot] : 'first'}`} grid={o.grid} className={s.head}>{renderGroup(group)}</Standing>
      ) : null,
    ].filter((el): el is ReactElement => el !== null);
  });

  const dragger = editable ? (
    <CutDragger
      rootRef={o.rootRef}
      cancelRef={cancelDrag}
      activeRef={activeDrag}
      ids={ids}
      cuts={o.cuts ?? []}
      rules={rules}
      axis={axis}
      movable={o.movable}
      spans={() => rowSpans(ids, axis, o.rowEl)}
      onPreview={setPreview}
      onCutsChange={onCutsChange}
    />
  ) : null;

  const cutAbove = editable && o.movable
    ? (id: string) => {
        const given = o.cuts ?? [];
        const next = withCut(ids, given, id, rules);
        if (next !== given) onCutsChange([...next]);
      }
    : undefined;

  return { before, dragger, cutAbove };
}
