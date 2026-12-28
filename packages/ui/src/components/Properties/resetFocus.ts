import { type RefObject, useLayoutEffect } from 'react';
import { activeNear, focusIsNowhere } from '../../focusNear';
import { isRendered } from '../../isRendered';

const TAB_STOPS = 'input, select, textarea, button, a[href], [tabindex]:not([tabindex="-1"])';

/** Spread on a part of a row that acts on its setting and is not the control that edits it: a reset, an auto toggle. */
export const NOT_THE_CONTROL = { 'data-not-the-control': '' } as const;

/** The first control in `root` Tab reaches, which is what a row's help describes too. */
function firstControl(root: Element): HTMLElement | undefined {
  return [...root.querySelectorAll<HTMLElement>(TAB_STOPS)].find((el) =>
    el.tabIndex >= 0 && !el.matches(':disabled') && el.closest('[data-not-the-control], [inert]') === null && isRendered(el));
}

/** The elements a reset's control may be in, nearest first: `field`, else out to the settings row it is in, or with
 *  none, to its parent's parent, which is as far as any other row draws one from its reset. */
function homesOf(el: Element, field?: RefObject<HTMLElement | null>): Element[] {
  if (field?.current) return [field.current];
  const row = el.closest('[data-property-row]');
  const out: Element[] = [];
  for (let at = el.parentElement; at && (row ? row.contains(at) : out.length < 2); at = at.parentElement) out.push(at);
  return out;
}

/**
 * Leaves focus on a setting's control when its reset button, `own`, is taken away holding it: by its own press, by an
 * undo, by the owner. The control is the first in `field` where given, else in the nearest element around the button
 * that holds one, within its row. Focus something else took meanwhile stays there.
 */
export function useResetFocus(own: RefObject<HTMLElement | null>, field?: RefObject<HTMLElement | null>): void {
  useLayoutEffect(() => {
    const el = own.current;
    return () => {
      // Run while the button is still in the page, so what held focus can be read.
      if (!el || activeNear(el) !== el) return;
      const homes = homesOf(el, field);
      // The rest of the commit may replace the control, and strict mode runs this with the button staying.
      queueMicrotask(() => {
        if (el.isConnected || !focusIsNowhere(el)) return;
        for (const home of homes) {
          const control = home.isConnected ? firstControl(home) : undefined;
          if (control) {
            control.focus();
            return;
          }
        }
      });
    };
  }, [own, field]);
}
