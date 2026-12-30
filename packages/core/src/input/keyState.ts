/**
 * Which physical keys are down right now — the poll a game loop or character
 * controller reads each step. This is raw input state, not routing: it sees
 * every key whether or not a binding claims it, and a binding claiming a key
 * does not hide it from here.
 */

import { createEmitter } from '@weasel-js/registry';
import type { ModifierState } from '@weasel-js/routing';
import { createHeldKeys } from './heldKeys';
import { attachKeys, type KeyAttachment } from './keyAttachment';

/** Options for {@link KeyState.attach}. */
export interface KeyStateAttachOptions {
  /** Ignore presses whose target is an input, textarea or contenteditable
   *  element. Their releases are always taken, and hold no modifier the poll did
   *  not already have. An attachment outside a closed shadow root cannot see
   *  editable targets inside it and takes their presses. Default `true`. */
  skipInEditable?: boolean;
  /** `KeyboardEvent.code`s the poll owns, so Space and the arrows stop
   *  scrolling the page: a press of one that the poll takes has its keydown's
   *  default prevented. The keyup is also prevented if it reaches the attachment
   *  while the press is still tracked. A release of the poll, such as on blur
   *  or focus leaving an element target, drops that claim. A
   *  press skipped in an editable element, or made with Ctrl, Alt or Meta held
   *  (Ctrl+D still bookmarks), is left to the browser, release included. */
  preventDefault?: readonly string[];
}

/** A poll of which physical keys are down, fed by {@link KeyState.attach}. */
export interface KeyState {
  /** Whether any of these physical keys, by `KeyboardEvent.code`
   *  (`'KeyA'`, `'Space'`, `'ArrowLeft'`), is down. Codes name positions, so
   *  WASD stays in place on any layout. */
  isDown(code: string | readonly string[]): boolean;
  /** Whether a key down produced any of these `KeyboardEvent.key` values when
   *  it was pressed. Single characters compare case-insensitively. */
  isKeyDown(key: string | readonly string[]): boolean;
  /** Whether any of these codes was freshly pressed since it was last taken;
   *  clears them. Autorepeat is not a press. A press is taken once, so two
   *  readers of the same code see it once between them. */
  take(code: string | readonly string[]): boolean;
  /** Every code down. The set is live — copy it to keep it. */
  codes(): ReadonlySet<string>;
  /** The modifiers held. The same object until one changes, so it serves as
   *  a `useSyncExternalStore` snapshot. */
  modifiers(): ModifierState;
  /** Called on every change of what is down. Returns the unsubscribe. */
  subscribe(listener: () => void): () => void;
  /** Mark everything up and drop untaken presses. */
  release(): void;
  /**
   * Listen on `target` — a window (this one, a popout's, an iframe's), or an element whose subtree has focus.
   * Keys are tracked in the capture phase, so a handler that stops an event's propagation cannot hide a
   * release; `preventDefault` acts in the bubble phase, so handlers under the target still see an owned
   * keydown not yet prevented.
   * Everything is released when the keyups can no longer arrive: the target's window blurs, its document
   * hides, focus leaves an element target (counting slotted children as inside), or an element target moves
   * to another document. The DOM reports no such move, so every read checks for it: a subscriber that never
   * reads hears of it at the next read or key event. On an Apple
   * platform, which delivers no keyup for a key released while Cmd is held,
   * the last Meta key coming up also releases every key but the modifiers.
   * A key that reports no `code` (virtual and IME keyboards) is seen only by
   * `isKeyDown`. Its keyup releases the press that produced the same key; when
   * none did (Shift changed `!` to `1` in between), it releases the code-less
   * press with the same `keyCode`, or failing that every code-less press: a key
   * let go early is better than one held down with nothing held. Returns the
   * detach, which also releases.
   */
  attach(target: Window | HTMLElement, options?: KeyStateAttachOptions): () => void;
}

/** A new {@link KeyState} with nothing down. It hears nothing until attached;
 *  in React, `useKeyState` attaches one for a component's lifetime. */
export function createKeyState(): KeyState {
  const keys = createHeldKeys();
  const listeners = createEmitter();
  const notify = listeners.emit;
  const attached = new Set<KeyAttachment>();

  const release = (later = false) => {
    // A keyup after a release has no press of ours to finish.
    for (const attachment of attached) attachment.drop();
    if (!keys.clear()) return;
    if (later) queueMicrotask(notify);
    else notify();
  };
  const settled = () => {
    for (const attachment of attached) attachment.settle();
    return keys;
  };

  return {
    isDown: (code) => settled().isDown(code),
    isKeyDown: (key) => settled().isKeyDown(key),
    take: (code) => settled().take(code),
    codes: () => settled().codes(),
    modifiers: () => settled().modifiers(),
    subscribe: listeners.subscribe,
    release: () => release(),
    attach: (target, options = {}) => {
      const attachment = attachKeys(target, options, { keys, notify, release });
      attached.add(attachment);
      return () => {
        if (!attached.delete(attachment)) return;
        attachment.detach();
        release();
      };
    },
  };
}
