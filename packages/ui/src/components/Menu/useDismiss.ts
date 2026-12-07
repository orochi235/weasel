import { useEffect } from 'react';
import { useLatest } from '@weasel-js/react';
import { attachMenuDismiss } from '@weasel-js/menu';
import { pressedElementOf } from '@weasel-js/gestures';
import { MENU_FIELD } from './menuParts';
import { activeNear, viewOf } from './menuDom';

/** Close on a press or wheel outside every panel, on window blur and on resize. A blur while a color input
 *  inside the menu has focus is kept open. A field inside the menu that keeps focus through `close` is blurred, so
 *  it commits what was typed into it. Listens on the window `panel` is drawn in. */
export function useDismiss(
  isInside: (target: EventTarget | null) => boolean, close: () => void, panel: () => HTMLElement | undefined,
): void {
  const panelOf = useLatest(panel);
  useEffect(() => {
    const el = panelOf.current();
    return attachMenuDismiss<Event>(viewOf(el), {
      outside: (e) => !isInside(pressedElementOf(e)),
      close: () => {
        const at = activeNear(el);
        // After close, which may give focus back only while it is inside the menu; only a field, since a blurred row
        // would leave focus on the body.
        close();
        if (at && at === activeNear(el) && isInside(at) && at.matches(MENU_FIELD)) (at as HTMLElement).blur();
      },
      // A native color picker can take focus from the window while its input keeps it.
      keepOnBlur: () => {
        const at = activeNear(el);
        return at?.matches('input[type="color"]') === true && isInside(at);
      },
    });
  }, [isInside, close, panelOf]);
}
