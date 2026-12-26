import { MENU_AFTER_RELEASE_MS, menuPointerOf } from '../interactions/dispatcher/channels/nativeMenus';
import { physicalKey } from '../interactions/dispatcher/channels/keysDown';
import { viewOf } from '../interactions/pointerSession/swallowClick';
import { take } from './captureSpec';

/** What keeps the rest of a captured key's press from the page. */
export interface KeyPressGuard {
  /** `down` is the key the capture settled on. */
  hold(down: KeyboardEvent): void;
  /** The capture is over: stop listening, once what is left of the key held, if any, is over. */
  settle(): void;
}

/** Whether `down` is a key that opens the page's context menu. */
const opensMenu = (down: KeyboardEvent): boolean => down.key === 'ContextMenu' || (down.key === 'F10' && down.shiftKey);

/**
 * Take the rest of the press of the key a capture on `target` settles on: its
 * autorepeat and its keyup, and, for a key that opens a menu (ContextMenu,
 * Shift+F10), the `contextmenu` naming no pointer that the browser raises for
 * it at the keydown or just after the keyup. Heard at the window, since
 * settling may move focus, and from the capture's start, so listeners added
 * there earlier, such as a dispatcher's, still hear the keyup and release
 * their keys. A fresh press of the key or a window blur ends the key's part,
 * each meaning the keyup was missed, and so does Cmd's keyup when Cmd was
 * down during the hold: macOS sends none for a key let go under Cmd. That
 * keyup is the key's the capture did not take, and goes through. The menu is
 * waited for until `MENU_AFTER_RELEASE_MS` after the keyup, or the next key or
 * press.
 */
export function guardKeyPress(target: EventTarget): KeyPressGuard {
  const view = viewOf(target);
  let physical: string | null = null;
  let withCmd = false;
  let keyDown = false;
  let menuOwed = false;
  let menuTimer: ReturnType<typeof setTimeout> | undefined;

  const stop = (): void => {
    if (keyDown || menuOwed) return;
    clearTimeout(menuTimer);
    for (const [type, fn] of listeners) view.removeEventListener(type, fn, true);
  };
  const keyUp = (): void => {
    keyDown = false;
    if (menuOwed) menuTimer = setTimeout(() => { menuOwed = false; stop(); }, MENU_AFTER_RELEASE_MS);
    stop();
  };
  const onDown = (event: Event): void => {
    // Nothing is held until the capture settles on a key; its own keydown passes here first.
    if (physical === null) return;
    const e = event as KeyboardEvent;
    if (keyDown && (e.metaKey || e.key === 'Meta')) withCmd = true;
    const same = physicalKey(e) === physical;
    if (keyDown && same && e.repeat) { take(e); return; }
    if (e.repeat) return;
    // The next key: a fresh press of this one means its keyup was missed, and the menu is that key's no longer.
    menuOwed = false;
    if (keyDown && same) keyDown = false;
    stop();
  };
  const onUp = (event: Event): void => {
    if (!keyDown) return;
    const e = event as KeyboardEvent;
    if (physicalKey(e) === physical) {
      take(e);
      keyUp();
    } else if (withCmd && e.key === 'Meta' && !e.metaKey) keyUp();
  };
  const onMenu = (event: Event): void => {
    if (!menuOwed || typeof menuPointerOf(event as MouseEvent) === 'number') return;
    take(event);
    menuOwed = false;
    stop();
  };
  const onPress = (): void => {
    if (physical === null || !menuOwed) return;
    menuOwed = false;
    stop();
  };
  // An element's own blur passes here too, on its way down.
  const onBlur = (e: Event): void => {
    if (e.target !== view || physical === null) return;
    keyDown = menuOwed = false;
    stop();
  };
  const listeners: [string, (e: Event) => void][] = [
    ['keydown', onDown], ['keyup', onUp], ['blur', onBlur], ['contextmenu', onMenu], ['pointerdown', onPress],
  ];
  for (const [type, fn] of listeners) view.addEventListener(type, fn, true);
  return {
    hold: (down) => {
      physical = physicalKey(down);
      withCmd = down.metaKey;
      keyDown = true;
      menuOwed = opensMenu(down);
    },
    settle: () => { if (physical === null) stop(); },
  };
}
