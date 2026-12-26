import { useLayoutEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type RefObject } from 'react';
import type { PrefOrder } from '@weasel-js/prefs';
import { isEditableTarget, ownMatches } from '@weasel-js/gestures';
import { useLatest } from '@weasel-js/react';
import { BAR_IN, BAR_ROOT, BAR_UNIT } from './barOrder';
import { BAR_ITEM, BAR_LEAD, BAR_MORE } from './barMarks';
import type { BarFold } from './useBarFold';
import { containerUnits, grabbedUnit, movedInto, ownUnitAt, ownUnits } from './useBarReorder';
import { activeNear, focusIsNowhere, rootOf } from '../../focusNear';
import { inlineDirection, type RovingDirection } from '../../useRovingTabIndex';
import { nudgeOf } from '@weasel-js/ui-input';

/** What {@link useBarReorderKeys} reads. */
export interface BarReorderKeysArgs {
  /** The bar's own element, under which its units are marked. */
  root: RefObject<HTMLElement | null>;
  order: PrefOrder | undefined;
  /** Unset, the keys do nothing and no shortcuts are named. */
  onReorder?: (order: PrefOrder) => void;
  /** A vertical bar answers to Alt+Up and Down; any other, to Alt+Left and Right, mirrored under right-to-left. */
  vertical: boolean;
  /** The way the bar's items run across the screen, which Left and Right follow. Default: the root's computed
   *  `direction`. A bar laid along a curve passes its run's. */
  dir?: RovingDirection | (() => RovingDirection);
  /** What the bar folds into its More menu, and whether that is settled for the items it now holds. */
  fold: Pick<BarFold, 'rest' | 'settled'>;
  /** As on `useBarReorder`: every child key of a container, so children nothing draws keep their places. */
  keysOf?: (container: string) => readonly string[] | undefined;
  /** The units of a container among the bar's own children, folded ones included, which a move is announced among;
   *  undefined for one whose units are not the bar's children, as an `actions` leaf's buttons, announced as drawn. */
  unitsOf?: (container: string) => readonly string[] | undefined;
  /** Brings a control that moved along the bar focused back into view, which no focus event does when it kept focus.
   *  Default: scrolls it into view the nearest way. A curved bar passes its run's. */
  reveal?: (control: HTMLElement) => void;
}

const scrollNearest = (control: HTMLElement): void => control.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });

/** What a bar's root takes so Alt+arrows reorder it, and the words to announce each move in. */
export interface BarReorderKeys {
  onKeyDownCapture: (e: ReactKeyboardEvent) => void;
  /** Where the last move landed, as "`name`, `n` of `m`"; empty until one has. */
  announcement: string;
}

/** What a control's `aria-keyshortcuts` holds of a bar's: the control's own value, the value written over it, and the
 *  root of the bar that wrote it. Shared by every bar, since a control passes between an outer bar and the one nested
 *  in it as the nested one stops and starts reordering. */
const shortcuts = new WeakMap<HTMLElement, { own: string | null; written: string; by: HTMLElement }>();

const FOCUSABLE = 'button, input, select, textarea, a[href], [tabindex]';

function controlsOf(unit: Element): HTMLElement[] {
  const controls = ownMatches(unit, FOCUSABLE, `[${BAR_ROOT}]`);
  if (unit.matches(FOCUSABLE)) controls.unshift(unit as HTMLElement);
  return controls;
}

/** The controls of `unit` focus can land on: a refocus counts its place among these on both sides of a move. */
function focusableControlsOf(unit: Element): HTMLElement[] {
  return controlsOf(unit).filter((control) => !control.matches(':disabled'));
}

/** The keys of `container`'s units: the bar's own children's, by `unitsOf`, else those drawn under `root`. */
function unitsAmong(root: HTMLElement, container: string, unitsOf: BarReorderKeysArgs['unitsOf']): readonly string[] {
  return unitsOf?.(container) ?? containerUnits(root, container, () => 0).map((unit) => unit.key);
}

function controlName(control: HTMLElement): string | undefined {
  const root = rootOf(control);
  const refs = control.getAttribute('aria-labelledby')?.trim().split(/\s+/) ?? [];
  const referenced = refs.map((id) => root.getElementById(id)?.textContent?.trim()).filter(Boolean).join(' ');
  const labels = (control as HTMLInputElement).labels;
  const associated = labels && Array.from(labels, (label) => label.textContent?.trim()).filter(Boolean).join(' ');
  return referenced || control.getAttribute('aria-label')?.trim() || associated || control.textContent?.trim()
    || (control.matches('img') ? control : control.querySelector('img'))?.getAttribute('alt')?.trim()
    || control.title.trim() || undefined;
}

function nameOf(unit: HTMLElement): string {
  const group = unit.matches('[role="group"]') ? unit : unit.querySelector<HTMLElement>('[role="group"]');
  return group?.getAttribute('aria-label')?.trim() || controlName(controlsOf(unit)[0] ?? unit) || 'Item';
}

/**
 * Alt+Left/Right (Alt+Up/Down on a vertical bar) moves the marked unit holding focus one place along its
 * container's list, and with Shift moves the group it sits in. An end of the line does nothing, and so does a
 * text-entry field, which keeps Alt+arrow for word motion. Each move calls `onReorder` once and sets `announcement`.
 * Focus stays on the control that had it, brought into view, or goes to the More button, whose menu stays shut, where
 * the move folded it.
 */
export function useBarReorderKeys({ root, order, onReorder, vertical, dir, fold, keysOf, unitsOf, reveal = scrollNearest }: BarReorderKeysArgs): BarReorderKeys {
  const latest = useLatest({ order, onReorder, keysOf, unitsOf, reveal });
  const [announcement, setAnnouncement] = useState('');
  // Each move renders, so a refocus a host's refusal leaves unanswered is dropped then, not on some later render.
  const [moves, setMoves] = useState(0);
  const pending = useRef<{ container: string; key: string; from: number; name: string } | null>(null);
  const refocus = useRef<{ container: string; key: string; item: string | null; index: number } | null>(null);
  // Units stop being marked when `onReorder` goes, so the controls named last time are cleared by reference, each back
  // to the shortcuts it named itself.
  const named = useRef(new Set<HTMLElement>());
  const enabled = onReorder !== undefined;

  useLayoutEffect(() => {
    const el = root.current;
    if (el === null) return;
    const move = pending.current;
    pending.current = null;
    if (move !== null) {
      // Among every unit, so a move into More is announced, and counted with those already there.
      const list = unitsAmong(el, move.container, latest.current.unitsOf);
      const at = list.indexOf(move.key);
      if (at >= 0 && at !== move.from) setAnnouncement(`${move.name}, ${at + 1} of ${list.length}`);
    }
  }, [root, moves, latest]);

  useLayoutEffect(() => {
    const el = root.current;
    if (el === null) return;
    const want = fold.settled ? refocus.current : null;
    if (want !== null) {
      refocus.current = null;
      const found = ownUnits(el).find((unit) => unit.getAttribute(BAR_UNIT) === want.key && (unit.getAttribute(BAR_IN) ?? '') === want.container);
      if (found && focusIsNowhere(found)) {
        const controls = focusableControlsOf(found);
        controls[Math.min(want.index, controls.length - 1)]?.focus();
      } else if (found) {
        // It kept focus, as the node React left in place while its neighbor moved round it: no focus event brings it
        // into view, so this does.
        const kept = activeNear(found);
        if (kept instanceof HTMLElement && found.contains(kept)) latest.current.reveal(kept);
      } else if (!found && fold.rest.some((item) => item.key === want.item) && focusIsNowhere(el)) {
        el.querySelector<HTMLElement>(`:scope > [${BAR_MORE}] button`)?.focus();
      }
    }
    const keys = enabled ? (vertical ? 'Alt+ArrowUp Alt+ArrowDown' : 'Alt+ArrowLeft Alt+ArrowRight') : null;
    const now = new Set<HTMLElement>();
    if (keys !== null) {
      for (const unit of ownUnits(el)) {
        for (const control of controlsOf(unit)) {
          if (now.has(control) || isEditableTarget(control) || ownUnitAt(el, control) !== unit) continue;
          const current = control.getAttribute('aria-keyshortcuts');
          const previous = shortcuts.get(control);
          const own = previous && current === previous.written ? previous.own : current;
          const written = own ? `${own} ${keys}` : keys;
          if (current !== written) control.setAttribute('aria-keyshortcuts', written);
          shortcuts.set(control, { own, written, by: el });
          now.add(control);
        }
      }
    }
    for (const control of named.current) {
      const last = shortcuts.get(control);
      if (now.has(control) || last?.by !== el) continue;
      shortcuts.delete(control);
      if (control.getAttribute('aria-keyshortcuts') !== last.written) continue;
      if (last.own === null) control.removeAttribute('aria-keyshortcuts');
      else control.setAttribute('aria-keyshortcuts', last.own);
    }
    named.current = now;
  });

  const onKeyDownCapture = (e: ReactKeyboardEvent): void => {
    const el = root.current;
    const { order: was = {}, onReorder: done, keysOf: listOf } = latest.current;
    if (done === undefined || el === null) return;
    const direction = typeof dir === 'function' ? dir() : dir;
    const [backKey, onKey] = vertical ? ['ArrowUp', 'ArrowDown'] : (direction ?? inlineDirection(el)) === 'rtl' ? ['ArrowRight', 'ArrowLeft'] : ['ArrowLeft', 'ArrowRight'];
    const delta = nudgeOf(e, backKey, onKey);
    if (delta === null) return;
    const back = delta < 0;
    const target = e.target as Element;
    // A dock's handle answers to Alt+arrows itself, moving the whole bar.
    if (isEditableTarget(target) || target.closest?.(`[${BAR_LEAD}]`)) return;
    const grabbed = ownUnitAt(el, target);
    if (grabbed === null) return;
    const { container, key } = grabbedUnit(grabbed, e.shiftKey);
    const units = containerUnits(el, container, () => 0);
    const from = units.findIndex((unit) => unit.key === key);
    const to = from + (back ? -1 : 1);
    const neighbor = units[to];
    if (from < 0) return;
    // Claimed even at an end, so a roving bar does not take the chord as a plain arrow.
    e.preventDefault();
    e.stopPropagation();
    if (neighbor === undefined) return;
    const next = movedInto(was, container, listOf?.(container), units, from, { unit: neighbor, after: !back });
    if (next === was) return;
    const index = focusableControlsOf(grabbed).indexOf(activeNear(grabbed) as HTMLElement);
    if (index >= 0) refocus.current = { container: grabbed.getAttribute(BAR_IN) ?? '', key: grabbed.getAttribute(BAR_UNIT)!, item: grabbed.closest(`[${BAR_ITEM}]`)?.getAttribute(BAR_ITEM) ?? null, index };
    pending.current = { container, key, from: unitsAmong(el, container, latest.current.unitsOf).indexOf(key), name: nameOf(units[from]!.els[0]!) };
    setMoves((n) => n + 1);
    done(next);
  };

  return { onKeyDownCapture, announcement };
}
