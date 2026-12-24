import { useEffect } from 'react';
import { useLatest } from '@weasel-js/react';
import { MENU_FIELD } from './menuParts';
import { activeNear } from '../../focusNear';
import { viewOf } from './menuDom';
import { observeMenuInput } from './observeMenuInput';

/** Close on outside presses and wheels in either surface, or on the panel window's blur and resize. */
export function useDismiss(
  isInside: (target: EventTarget | null) => boolean,
  close: () => void,
  panel: () => HTMLElement | undefined,
  owner?: () => Element | null | undefined,
): void {
  const latest = useLatest({ isInside, close, panel, owner });
  useEffect(() => {
    const el = latest.current.panel();
    if (!el) return;
    const view = viewOf(el);
    const closeMenu = () => {
      const at = activeNear(el);
      latest.current.close();
      if (at && at === activeNear(el) && latest.current.isInside(at) && at.matches(MENU_FIELD)) {
        (at as HTMLElement).blur();
      }
    };
    const away = (_event: Event, target: EventTarget | null) => {
      if (!latest.current.isInside(target)) closeMenu();
    };
    const elements = [el, latest.current.owner?.()];
    const press = observeMenuInput(elements, 'pointerdown', away);
    const wheel = observeMenuInput(elements, 'wheel', away);
    const blur = () => {
      const at = activeNear(el);
      if (!(at?.matches('input[type="color"]') && latest.current.isInside(at))) closeMenu();
    };
    view.addEventListener('blur', blur);
    view.addEventListener('resize', closeMenu);
    return () => {
      press();
      wheel();
      view.removeEventListener('blur', blur);
      view.removeEventListener('resize', closeMenu);
    };
  }, [latest]);
}
