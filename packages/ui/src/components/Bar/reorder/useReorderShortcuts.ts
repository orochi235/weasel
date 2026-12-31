import { useLayoutEffect, useRef, type RefObject } from 'react';
import { isEditableTarget, ownMatches } from '@weasel-js/gestures';
import { useLatest, useListenOn } from '@weasel-js/react';
import { BAR_ROOT } from './barOrder';
import { ownUnitAt, ownUnits } from './useBarReorder';

/** What a control's `aria-keyshortcuts` holds of a bar's: the control's own value, the value written over it, and the
 *  root of the bar that wrote it. Shared by every bar, since a control passes between an outer bar and the one nested
 *  in it as the nested one stops and starts reordering. */
const shortcuts = new WeakMap<HTMLElement, { own: string | null; written: string; by: HTMLElement }>();

const FOCUSABLE = 'button, input, select, textarea, a[href], [tabindex]';

/** The controls of `unit`, itself included where it is one, but not those of a bar nested in it. */
export function controlsOf(unit: Element): HTMLElement[] {
  const controls = ownMatches(unit, FOCUSABLE, `[${BAR_ROOT}]`);
  if (unit.matches(FOCUSABLE)) controls.unshift(unit as HTMLElement);
  return controls;
}

/** Adds `keys` to the shortcuts of every control in a unit of the bar at `root`, and hands back each control of `named`
 *  left out this time as it was. Returns the controls now carrying them. */
function nameShortcuts(root: HTMLElement, keys: string | null, named: ReadonlySet<HTMLElement>): Set<HTMLElement> {
  const now = new Set<HTMLElement>();
  for (const unit of keys === null ? [] : ownUnits(root)) {
    for (const control of controlsOf(unit)) {
      if (now.has(control) || isEditableTarget(control) || ownUnitAt(root, control) !== unit) continue;
      const current = control.getAttribute('aria-keyshortcuts');
      const previous = shortcuts.get(control);
      const own = previous && current === previous.written ? previous.own : current;
      const written = own ? `${own} ${keys}` : keys!;
      if (current !== written) control.setAttribute('aria-keyshortcuts', written);
      shortcuts.set(control, { own, written, by: root });
      now.add(control);
    }
  }
  for (const control of named) {
    const last = shortcuts.get(control);
    if (now.has(control) || last?.by !== root) continue;
    shortcuts.delete(control);
    if (control.getAttribute('aria-keyshortcuts') !== last.written) continue;
    if (last.own === null) control.removeAttribute('aria-keyshortcuts');
    else control.setAttribute('aria-keyshortcuts', last.own);
  }
  return now;
}

/**
 * Names `keys` among the `aria-keyshortcuts` of every control in the units of the bar at `root`: after each of the
 * bar's commits, and when a cell adds a control or rewrites its shortcuts without the bar rendering. Null `keys` names
 * none, and gives each control back the shortcuts it named itself.
 */
export function useReorderShortcuts(root: RefObject<HTMLElement | null>, keys: string | null): void {
  const named = useRef<ReadonlySet<HTMLElement>>(new Set());
  const update = useLatest((el: HTMLElement) => {
    named.current = nameShortcuts(el, keys, named.current);
  });
  useLayoutEffect(() => {
    if (root.current !== null) update.current(root.current);
  });
  useListenOn(root, keys === null ? null : (el) => {
    const observer = new MutationObserver(() => update.current(el));
    observer.observe(el, { subtree: true, childList: true, attributeFilter: ['aria-keyshortcuts'] });
    return () => observer.disconnect();
  });
}
