import { physicalKey } from '../interactions/dispatcher/channels/keysDown';
import { viewOf } from '../interactions/pointerSession/swallowClick';
import { take } from './captureSpec';

/**
 * Keep taking the autorepeat of the key `down` pressed, which a capture on
 * `target` settled on, until the key comes up. Heard at the window, since
 * settling may move focus. A fresh press of the key or a window blur ends it
 * too, each meaning the keyup was missed, and so does Cmd's keyup when Cmd was
 * down during the hold: macOS sends none for a key let go under Cmd.
 */
export function guardRepeats(target: EventTarget, down: KeyboardEvent): void {
  const view = viewOf(target);
  const physical = physicalKey(down);
  let withCmd = down.metaKey;
  const onDown = (event: Event): void => {
    const e = event as KeyboardEvent;
    if (e.metaKey || e.key === 'Meta') withCmd = true;
    if (physicalKey(e) !== physical) return;
    if (e.repeat) take(e);
    else end();
  };
  const onUp = (event: Event): void => {
    const e = event as KeyboardEvent;
    if (physicalKey(e) === physical || (withCmd && e.key === 'Meta' && !e.metaKey)) end();
  };
  // An element's own blur passes here too, on its way down.
  const onBlur = (e: Event): void => { if (e.target === view) end(); };
  const end = (): void => {
    view.removeEventListener('keydown', onDown, true);
    view.removeEventListener('keyup', onUp, true);
    view.removeEventListener('blur', onBlur, true);
  };
  view.addEventListener('keydown', onDown, true);
  view.addEventListener('keyup', onUp, true);
  view.addEventListener('blur', onBlur, true);
}
