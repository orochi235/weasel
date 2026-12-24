import { physicalKey } from '../interactions/dispatcher/channels/keysDown';
import { viewOf } from '../interactions/pointerSession/swallowClick';
import { take } from './captureSpec';

/** What keeps the autorepeat of a captured key from the page. */
export interface RepeatGuard {
  /** `down` is the key the capture settled on. */
  hold(down: KeyboardEvent): void;
  /** The capture is over: stop listening, once the key held, if any, is up. */
  settle(): void;
}

/**
 * Take the autorepeat of the key a capture on `target` settles on, until the
 * key comes up. Heard at the window, since settling may move focus, and from
 * the capture's start, ahead of listeners added there while it waits. A fresh
 * press of the key or a window blur ends it too, each meaning the keyup was
 * missed, and so does Cmd's keyup when Cmd was down during the hold: macOS
 * sends none for a key let go under Cmd.
 */
export function guardRepeats(target: EventTarget): RepeatGuard {
  const view = viewOf(target);
  let physical: string | null = null;
  let withCmd = false;
  const onDown = (event: Event): void => {
    if (physical === null) return;
    const e = event as KeyboardEvent;
    if (e.metaKey || e.key === 'Meta') withCmd = true;
    if (physicalKey(e) !== physical) return;
    if (e.repeat) take(e);
    else end();
  };
  const onUp = (event: Event): void => {
    if (physical === null) return;
    const e = event as KeyboardEvent;
    if (physicalKey(e) === physical || (withCmd && e.key === 'Meta' && !e.metaKey)) end();
  };
  // An element's own blur passes here too, on its way down.
  const onBlur = (e: Event): void => { if (physical !== null && e.target === view) end(); };
  const end = (): void => {
    view.removeEventListener('keydown', onDown, true);
    view.removeEventListener('keyup', onUp, true);
    view.removeEventListener('blur', onBlur, true);
  };
  view.addEventListener('keydown', onDown, true);
  view.addEventListener('keyup', onUp, true);
  view.addEventListener('blur', onBlur, true);
  return {
    hold: (down) => {
      physical = physicalKey(down);
      withCmd = down.metaKey;
    },
    settle: () => { if (physical === null) end(); },
  };
}
