import { chordKey, isApplePlatform, type ChordSource, type EventModifiers } from '@weasel-js/gestures';
import { imeKey } from '@weasel-js/ui-input';
import { typedWithAltGraph } from '../interactions/keyHelpers';
import { capturePointer, type CaptureThresholds, type PointerCapture } from './capturePointer';
import { guardKeyPress } from './guardKeyPress';
import { specOf, take, type CaptureKind, type CapturedSpec } from './captureSpec';

export type { CaptureKind, CapturedSpec } from './captureSpec';

/** Options for {@link captureGesture}. */
export interface CaptureGestureOptions extends CaptureThresholds {
  /** The kinds to take; input of any other kind is waited past. A keystroke
   *  is taken as `key` when both `key` and `keyHeld` are listed. Defaults to
   *  `key`, `click`, `doubleClick`, `drag` and `contextMenu`. */
  kinds?: readonly CaptureKind[];
  /** Stop listening and resolve `null`. */
  signal?: AbortSignal;
  /** Whether Cmd is Mod. Defaults to the detected platform. */
  apple?: boolean;
  /** Travel that makes a press a drag, in CSS px: pass the `gestures.dragPx`
   *  kit setting. Defaults to `DRAG_THRESHOLD_PX`. */
  dragPx?: number;
  /** The `gestures.doubleClickMs` kit setting. Defaults to `DOUBLE_CLICK_MAX_MS`. */
  doubleClickMs?: number;
  /** The `gestures.doubleClickPx` kit setting. Defaults to `DOUBLE_CLICK_MAX_PX`. */
  doubleClickPx?: number;
  /** How long a touch or pen is held to make a long press, read as a context menu: the `gestures.longPressMs` kit
   *  setting. Defaults to `LONG_PRESS_MS`. */
  longPressMs?: number;
  /** How far a tap may travel, and how near a press a native menu opens to count as that press's, in CSS px: the
   *  `gestures.tapPx` kit setting. Defaults to `TAP_THRESHOLD_PX`. */
  tapPx?: number;
}

const DEFAULT_KINDS: readonly CaptureKind[] = ['key', 'click', 'doubleClick', 'drag', 'contextMenu'];
const POINTER_KINDS: readonly CaptureKind[] = ['click', 'doubleClick', 'drag', 'contextMenu'];
const MODIFIER_KEYS: ReadonlySet<string> = new Set(['Shift', 'Control', 'Alt', 'Meta', 'AltGraph', 'CapsLock']);
// What a keystroke reports when it typed no key of its own yet: a dead key's accent, or an IME's composition.
const NO_KEY: ReadonlySet<string> = new Set(['Dead', 'Process', 'Unidentified']);

/** A keystroke as the dispatcher matches it: AltGr's Ctrl and Alt are part of the character it typed. */
function chordOf(k: KeyboardEvent): ChordSource & EventModifiers {
  const { key, code, metaKey, shiftKey } = k;
  return typedWithAltGraph(k)
    ? { key, code, metaKey, shiftKey, altKey: false, ctrlKey: false }
    : { key, code, metaKey, shiftKey, altKey: k.altKey, ctrlKey: k.ctrlKey };
}

/**
 * The next input on `target` of one of `opts.kinds`, as a gesture spec, for a
 * binding editor: its modifiers with the platform's primary one as `mod`. A
 * press is told a click or a drag by the dispatcher's own recognizer, at its
 * drag threshold, and a middle or secondary drag keeps its `button`. The
 * native menu of a press still held waits on the press: a touch or pen hold's
 * is its long press, and a mouse's (Ctrl on a Mac) is a context menu if the
 * press is released in place, a drag if it travels. A click
 * is held back for a double click only when both are asked for, and a key
 * pressed meanwhile, Escape included, settles on it. A bare modifier key, a
 * dead key, a key an IME is composing, and the autorepeat of a key held from
 * before are waited past. A key is captured as the dispatcher matches a chord
 * (`chordKey`), less the Ctrl and Alt of a character AltGr typed. Escape, or
 * an abort, resolves `null`. What it takes is `preventDefault`ed and stopped,
 * the click a browser follows a press with included, and the rest of a press,
 * or of the key's press (its autorepeat, its keyup, and the menu a menu key
 * raises), still to come when it settles, so nothing else acts on it. While
 * `drag` is among the kinds, a touch that starts on `target` pans nothing (its
 * `touchstart` and `touchmove` are `preventDefault`ed) until the capture
 * settles and no press it took is held, as a canvas's `touch-action: none`
 * does. A press of the mouse's back or forward button, and a click made by a
 * key or a script, are left to the page. The pointer is left alone when no
 * pointer kind is asked for, and keys other than Escape when no key kind is.
 */
export function captureGesture(target: EventTarget, opts: CaptureGestureOptions = {}): Promise<CapturedSpec | null> {
  const apple = opts.apple ?? isApplePlatform();
  const kinds = new Set(opts.kinds ?? DEFAULT_KINDS);
  const keyKind = kinds.has('key') ? 'key' : kinds.has('keyHeld') ? 'keyHeld' : null;
  const pointer = POINTER_KINDS.some((k) => kinds.has(k));

  return new Promise((resolve) => {
    if (opts.signal?.aborted) { resolve(null); return; }
    let settled = false;
    let capture: PointerCapture | null = null;
    const listeners: [string, (e: Event) => void][] = [];
    const listen = (type: string, fn: (e: Event) => void): void => {
      listeners.push([type, fn]);
      target.addEventListener(type, fn, true);
    };

    const done = (spec: CapturedSpec | null): void => {
      if (settled) return;
      settled = true;
      capture?.stop();
      keyPress.settle();
      opts.signal?.removeEventListener('abort', onAbort);
      for (const [type, fn] of listeners) target.removeEventListener(type, fn, true);
      resolve(spec);
    };
    const onAbort = (): void => { done(null); };

    const keyPress = guardKeyPress(target);
    opts.signal?.addEventListener('abort', onAbort);
    listen('keydown', (e) => {
      const k = e as KeyboardEvent;
      // An IME's key, Safari's composition-ending Enter (`keyCode` 229) included. A dead key is left to `NO_KEY`
      // below, since a chord such as Alt+E on a Mac reports `Dead` and is captured by its letter.
      if (k.isComposing || (k.key !== 'Dead' && imeKey(k))) return;
      // An autorepeat continues a press made before the capture began; taken, so it repeats nothing on the page.
      if (k.repeat) { if (keyKind) take(k); return; }
      const chord = chordOf(k);
      const typed = chordKey(chord, apple);
      if (MODIFIER_KEYS.has(k.key) || NO_KEY.has(typed)) return;
      // A click waiting out the double-click window came first; the key is not the capture's.
      if (capture?.flush()) return;
      const escape = k.key === 'Escape' && !k.metaKey && !k.ctrlKey && !k.altKey && !k.shiftKey;
      if (!escape && !keyKind) return;
      take(k);
      keyPress.hold(k);
      done(escape || !keyKind ? null : { ...specOf(keyKind, chord, apple), key: typed });
    });
    if (pointer) capture = capturePointer(target, kinds, apple, opts, listen, done);
  });
}
