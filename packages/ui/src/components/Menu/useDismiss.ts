import { useEffect } from 'react';
import { useLatest } from '@weasel-js/react';
import { attachMenuDismiss } from '@weasel-js/menu';
import { pressedElementOf } from '@weasel-js/gestures';
import { MENU_FIELD } from './menuParts';
import { activeNear, rootOf } from '../../focusNear';
import { viewOf } from './menuDom';

/** Close on a press or wheel outside every panel, on window blur and on resize. A blur while a color input
 *  inside the menu has focus is kept open. A field inside the menu that keeps focus through `close` is blurred, so
 *  it commits what was typed into it. Listens on the window `panel` is drawn in. */
export function useDismiss(
  isInside: (target: EventTarget | null) => boolean, close: () => void, panel: () => HTMLElement | undefined,
): void {
  const panelOf = useLatest(panel);
  useEffect(() => {
    const el = panelOf.current();
    const closeMenu = () => {
      const at = activeNear(el);
      // After close, which may give focus back only while it is inside the menu; only a field, since a blurred row
      // would leave focus on the body.
      close();
      if (at && at === activeNear(el) && isInside(at) && at.matches(MENU_FIELD)) (at as HTMLElement).blur();
    };
    const view = viewOf(el);
    const roots = closedRootsOf(el);
    const seen = new WeakSet<Event>();
    const outside = (e: Event) => {
      const target = pressedElementOf(e);
      if (seen.has(e)) return false;
      if (e.composed && roots.some((root) => root.host === target && root !== e.currentTarget)) {
        // Native events can run microtasks between the window and shadow-root listeners.
        view.setTimeout(() => {
          if (listening && !seen.has(e) && !isInside(target)) {
            seen.add(e);
            closeMenu();
          }
        }, 0);
        return false;
      }
      seen.add(e);
      return !isInside(target);
    };
    let listening = true;
    const away = (e: Event) => { if (outside(e)) closeMenu(); };
    for (const root of roots) {
      root.addEventListener('pointerdown', away, true);
      root.addEventListener('wheel', away, { capture: true, passive: true });
    }
    const stop = attachMenuDismiss<Event>(view, {
      outside,
      close: closeMenu,
      // A native color picker can take focus from the window while its input keeps it.
      keepOnBlur: () => {
        const at = activeNear(el);
        return at?.matches('input[type="color"]') === true && isInside(at);
      },
    });
    return () => {
      listening = false;
      stop();
      for (const root of roots) {
        root.removeEventListener('pointerdown', away, true);
        root.removeEventListener('wheel', away, true);
      }
    };
  }, [isInside, close, panelOf]);
}

function closedRootsOf(el: Element | undefined): ShadowRoot[] {
  const roots: ShadowRoot[] = [];
  for (let root = el && rootOf(el); root && 'host' in root; root = rootOf(root.host)) {
    if (root.mode === 'closed') roots.push(root);
  }
  return roots;
}
