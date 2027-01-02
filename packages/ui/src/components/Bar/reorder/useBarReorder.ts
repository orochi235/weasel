import { useState, type RefObject } from 'react';
import { swallowNextClick, type ControlDrag } from '@weasel-js/routing';
import { useControlDrags } from '@weasel-js/routing/react';
import { instanceRootOf, modHeld, ownClosest, ownMatches } from '@weasel-js/gestures';
import { gapByMidpoint, isNoopDrop } from '@weasel-js/ui-input';
import type { PrefOrder } from '@weasel-js/prefs';
import { useLatest } from '@weasel-js/react';
import { maxOf, minOf } from '@weasel-js/geom';
import type { BarSide } from '../menus/barSide';
import { inlineDirection } from '../../../useRovingTabIndex';
import { BAR_IN, BAR_ROOT, BAR_UNIT, barUnitKey, keyIn, movedOrder } from './barOrder';

/** Set on the elements of the unit a reorder is dragging. */
export const BAR_DRAGGING = 'data-bar-dragging';

/** Set on the sibling a dragged unit would land beside, to the {@link BarSide} of that sibling's own box it would land on. */
export const BAR_DROP = 'data-bar-drop';

const UNIT = `[${BAR_UNIT}]`;
const ROOT = `[${BAR_ROOT}]`;

/** The units marked under `root` that are its own, not those of a bar nested in one of them that reorders its own. */
export const ownUnits = (root: Element): HTMLElement[] => ownMatches(root, UNIT, ROOT);

/** The unit of the bar at `root` that `target` is in; null outside the bar, and for anything inside a bar nested in it
 *  that reorders its own, whether or not a unit of that bar's holds it. */
export function ownUnitAt(root: Element, target: Element): Element | null {
  const nearest = instanceRootOf(target, ROOT);
  if (nearest !== null && nearest !== root && root.contains(nearest)) return null;
  return ownClosest(root, target, UNIT, ROOT);
}

/** A point on screen, as a pointer event carries it. */
export interface BarPoint {
  clientX: number;
  clientY: number;
}

/** What {@link useBarReorder} reads. */
export interface BarReorderArgs {
  /** The bar's own element, under which its units are marked. */
  root: RefObject<HTMLElement | null>;
  order: PrefOrder | undefined;
  /** Unset, a press reorders nothing. */
  onReorder?: (order: PrefOrder) => void;
  /** How far along the bar's line `at` lies, `el` being the bar's root: x or y for a straight bar, the distance
   *  along the run for a curved one. A pointer is read with `about`, where the drag's last reading put it, so a closed
   *  run unwraps about it; a unit's middle is read without. Null where the
   *  point maps nowhere on the line, as while a transform flattens the bar: the drag keeps its last reading. */
  measure: (el: HTMLElement, at: BarPoint, about?: number) => number | null;
  /** How far along the line the middle of a unit's element lies, in `measure`'s px, where the bar placed it and so
   *  knows better than its box. Default, and where it answers undefined: `measure` of the box's middle. */
  unitAt?: (unit: HTMLElement) => number | undefined;
  /** Whether what comes after a unit's element on the line lies to its right in its own box, where the bar placed it and
   *  so knows better than its container's `direction`. Default, and where it answers undefined: by that direction, or
   *  below it in a vertical container. */
  rightward?: (unit: HTMLElement) => boolean | undefined;
  /** Every child key of the container at a path, in its drawn order, hidden and overflowed children included; undefined
   *  for a container it cannot list, whose drawn units are then the whole list. */
  keysOf?: (container: string) => readonly string[] | undefined;
}

/** One thing a reorder can move inside a container: its key there, its outermost marked elements, and its middle. */
export interface Unit {
  key: string;
  els: HTMLElement[];
  at: number;
}

const NO_DRAGS: readonly ControlDrag[] = [];

/**
 * The Cmd-drag of a bar's unit, one at a time. It hears the press ahead of what is in the bar, so a unit moves from a
 * press on a control that has a drag of its own; a press in a bar nested in this one, or without Cmd, it leaves.
 */
function unitDrag(root: RefObject<HTMLElement | null>, now: () => BarReorderArgs): ControlDrag {
  let dragging = false;
  return {
    id: 'bar.unit.move',
    label: 'Move in bar',
    opens: 'travel',
    phase: 'capture',
    begin({ element, at, event }) {
      const el = root.current;
      const grabbed = el !== null && !dragging && modHeld(event) && now().onReorder !== undefined ? ownUnitAt(el, element) : null;
      if (el === null || grabbed === null) return null;
      dragging = true;
      const { container, key } = grabbedUnit(grabbed, event.shiftKey);
      const along = (p: BarPoint): number | null => now().measure(el, p);
      const placed = (unit: HTMLElement) => now().unitAt?.(unit);
      // Each reading of a closed run unwraps about the one before, the press about the unit it grabbed.
      let pointer = now().measure(el, { clientX: at.x, clientY: at.y }, placed(grabbed as HTMLElement));
      let lastPoint: { x: number; y: number } | undefined;
      let marked: HTMLElement[] = [];
      const clearDragging = () => {
        for (const mark of marked) mark.removeAttribute(BAR_DRAGGING);
        marked = [];
      };
      // Read again on every move, so a run that scrolls or refolds mid-drag drops where it is drawn now. A bar that maps
      // no point just now, as while a transform flattens it, keeps the last reading.
      let last: { units: Unit[]; from: number; to: number } | null = null;
      const read = () => {
        const reading = pointer;
        if (reading === null) return last;
        const units = containerUnits(el, container, along, placed);
        if (units.some((unit) => Number.isNaN(unit.at))) return last;
        const from = units.findIndex((unit) => unit.key === key);
        const to = gapByMidpoint(units.map((unit) => unit.at), reading);
        last = { units, from, to };
        return last;
      };
      const reread = (p: { x: number; y: number }): void => {
        pointer = now().measure(el, { clientX: p.x, clientY: p.y }, pointer ?? undefined) ?? pointer;
      };
      let dropMark: HTMLElement | undefined;
      const follow = (p: { x: number; y: number }): void => {
        lastPoint = p;
        reread(p);
        const got = read();
        if (got === null) return;
        const { units, from, to } = got;
        clearDragging();
        marked = units[from]?.els ?? [];
        for (const mark of marked) mark.setAttribute(BAR_DRAGGING, '');
        dropMark?.removeAttribute(BAR_DROP);
        dropMark = markDrop(units, from, to, now().rightward);
      };
      return {
        live: () => now().onReorder !== undefined,
        move: follow,
        end(_, release, why) {
          dragging = false;
          const p = why === 'release' && release?.moved ? release.at : lastPoint;
          if (p !== undefined) reread(p);
          clearDragging();
          dropMark?.removeAttribute(BAR_DROP);
          if (!release || p === undefined) return;
          swallowNextClick(el, { pointerId: event.pointerId });
          const got = read();
          if (got === null) return;
          const { units, from, to } = got;
          const { order: was = {}, onReorder: done, keysOf: listOf } = now();
          const target = dropTarget(units, from, to);
          if (target === undefined || !done) return;
          const keys = listOf?.(container) ?? units.map((unit) => unit.key);
          const next = movedInto(was, container, keys, key, { key: target.unit.key, after: target.after });
          if (next !== was) done(next);
        },
      };
    },
  };
}

/**
 * A Cmd-drag (Ctrl-drag off Apple platforms) on a marked unit of a bar moves it among the units of its container,
 * and with Shift held moves the group it sits in among that group's siblings. Past the drag threshold the dragged
 * unit is marked {@link BAR_DRAGGING} and the sibling it would land beside {@link BAR_DROP}; the release calls
 * `onReorder` once with the container's whole list in its new order, and the click it raises is swallowed. Escape
 * cancels. A plain press, and a Cmd-press released short of the threshold, is left to the item as a click.
 */
export function useBarReorder(args: BarReorderArgs): void {
  const { root, onReorder } = args;
  const latest = useLatest(args);
  const [drags] = useState((): readonly ControlDrag[] => [unitDrag(root, () => latest.current)]);
  useControlDrags(root, onReorder ? drags : NO_DRAGS);
}

/** The container a press on `grabbed` reorders and the key it moves there: its own, or with `group` its group's. */
export function grabbedUnit(grabbed: Element, group: boolean): { container: string; key: string } {
  const at = grabbed.getAttribute(BAR_IN) ?? '';
  if (group && at !== '') return { container: at.includes('.') ? at.slice(0, at.lastIndexOf('.')) : '', key: barUnitKey(at) };
  return { container: at, key: grabbed.getAttribute(BAR_UNIT)! };
}

/** `container`'s units as drawn under `root`, in document order: each key's outermost elements and its middle, where
 *  `placed` says it is or else `along` reads its box's. A box `along` maps nowhere (null) is skipped, and a unit with
 *  no element read has a NaN middle. */
export function containerUnits(root: HTMLElement, container: string, along: (p: BarPoint) => number | null, placed?: (unit: HTMLElement) => number | undefined): Unit[] {
  const found = new Map<string, HTMLElement[]>();
  for (const el of ownUnits(root)) {
    const key = keyIn(container, el.getAttribute(BAR_IN) ?? '', el.getAttribute(BAR_UNIT)!);
    if (key === null) continue;
    const els = found.get(key) ?? [];
    // Document order puts an ancestor first, so an element inside one already kept is a part of it.
    if (!els.some((kept) => kept.contains(el))) els.push(el);
    found.set(key, els);
  }
  return Array.from(found, ([key, els]) => {
    const ats = els.flatMap((el) => {
      const at = placed?.(el);
      if (at !== undefined) return [at];
      const box = el.getBoundingClientRect();
      const read = along({ clientX: box.left + box.width / 2, clientY: box.top + box.height / 2 });
      return read === null ? [] : [read];
    });
    return { key, els, at: ats.length === 0 ? Number.NaN : (minOf(ats) + maxOf(ats)) / 2 };
  });
}

/** The sibling the unit at `from` lands beside in gap `to`, and on which side; undefined where it lands where it is. */
function dropTarget(units: readonly Unit[], from: number, to: number): { unit: Unit; after: boolean } | undefined {
  if (from < 0 || isNoopDrop([from], to, units.length)) return undefined;
  const after = to > from;
  const unit = after ? units[to - 1] : units[to];
  return unit && { unit, after };
}

/** Marks the sibling the unit at `from` lands beside in gap `to`, or none where it lands where it is. */
function markDrop(units: readonly Unit[], from: number, to: number, rightward: BarReorderArgs['rightward']): HTMLElement | undefined {
  const target = dropTarget(units, from, to);
  if (target === undefined) return;
  const el = target.after ? target.unit.els.at(-1) : target.unit.els[0];
  el?.setAttribute(BAR_DROP, dropSide(el, target.after, rightward));
  return el;
}

/** The side of `el`'s own box that what lands before or `after` it on the line lands on. */
function dropSide(el: HTMLElement, after: boolean, rightward: BarReorderArgs['rightward']): BarSide {
  const container = el.parentElement!;
  if (container.getAttribute('data-orientation') === 'vertical') return after ? 'bottom' : 'top';
  const right = rightward?.(el) ?? inlineDirection(container) === 'ltr';
  return after === right ? 'right' : 'left';
}

/** `order` with `container`'s list set to `keys`, all of its children, `moved` taken beside `target` in it; `order` itself
 *  where `keys` lacks either. */
export function movedInto(order: PrefOrder, container: string, keys: readonly string[], moved: string, target: { key: string; after: boolean }): PrefOrder {
  const at = keys.indexOf(target.key);
  if (at < 0 || target.key === moved) return order;
  return movedOrder(order, container, keys, keys.indexOf(moved), at + (target.after ? 1 : 0));
}
