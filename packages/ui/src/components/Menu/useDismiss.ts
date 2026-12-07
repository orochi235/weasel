import { useEffect } from 'react';
import { attachMenuDismiss } from '@weasel-js/menu';
import { pressedElementOf } from '@weasel-js/gestures';
import { MENU_FIELD } from './menuParts';

/** Close on a press or wheel outside every panel, on window blur and on resize. A blur while a color input
 *  inside the menu has focus is kept open. A field inside the menu that keeps focus through `close` is blurred, so
 *  it commits what was typed into it. */
export function useDismiss(isInside: (target: EventTarget | null) => boolean, close: () => void): void {
  useEffect(() => attachMenuDismiss<Event>(window, {
    outside: (e) => !isInside(pressedElementOf(e)),
    close: () => {
      const at = document.activeElement;
      // After close, which may give focus back only while it is inside the menu; only a field, since a blurred row
      // would leave focus on the body.
      close();
      if (at === document.activeElement && at instanceof HTMLElement && isInside(at) && at.matches(MENU_FIELD)) at.blur();
    },
    // A native color picker can take focus from the window while its input keeps it.
    keepOnBlur: () => {
      const at = document.activeElement;
      return at instanceof HTMLInputElement && at.type === 'color' && isInside(at);
    },
  }), [isInside, close]);
}
