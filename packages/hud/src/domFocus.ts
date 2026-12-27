import { isPrimaryPress } from '@weasel-js/gestures';
import type { Hud } from './hud';
import { isFocusable, type HudKeyEvent, type Widget } from './widget';
import { hideVisually, mirrorFocusedTree } from './accessibleMirror';
import { holdsFocus, wireTextInput } from './textInputHost';

const MODIFIER_KEYS = new Set(['Shift', 'Control', 'Meta', 'Alt', 'AltGraph', 'CapsLock', 'Fn', 'OS']);

function keyEvent(e: KeyboardEvent, type: HudKeyEvent['type']): HudKeyEvent {
  return {
    type, key: e.key, code: e.code,
    altKey: e.altKey, ctrlKey: e.ctrlKey, metaKey: e.metaKey, shiftKey: e.shiftKey,
    repeat: e.repeat, native: e,
  };
}

/**
 * The DOM half of HUD focus, on the element that holds the canvas's DOM
 * focus. Keys are heard there, at the target, which is ahead of the gesture
 * dispatcher's `window` listener: a key the focused widget handles is
 * `preventDefault`ed, and the dispatcher skips any key that arrives that way.
 *
 * `painted` answers whether the canvas shows the HUD: one it does not takes no
 * key or Tab, and gives up the focus it holds.
 */
export function wireFocus(
  element: HTMLElement,
  hud: Hud,
  pressedAtClient: (clientX: number, clientY: number) => Widget | null,
  painted: () => boolean,
): () => void {
  // The widget that lost focus by being hidden, where the next Tab steps from. Anything else that happens to focus
  // clears it.
  let origin: Widget | null = null;

  const onPointerDown = (e: PointerEvent) => {
    // Focus follows the press a widget gets, and only a primary one reaches `hud.press`.
    if (!isPrimaryPress(e)) return;
    // The widget the press goes to: the topmost there that claims `pointer`. Where none does, the press goes to the
    // scene, and takes focus off the HUD.
    origin = null;
    const hit = pressedAtClient(e.clientX, e.clientY);
    hud.focus(hit !== null && isFocusable(hit) ? hit : null, { visible: false, pointer: true });
  };

  const canHold = (w: Widget): boolean => isFocusable(w) && painted();

  const liveFocused = (): Widget | null => {
    const f = hud.focused;
    if (!f || canHold(f)) return f;
    origin = painted() ? f : null;
    hud.focus(null);
    return null;
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.defaultPrevented) return;
    const f = liveFocused();
    // A key on a focused widget means the keyboard is in use: show the ring. As with
    // `:focus-visible`, a modifier alone or a Ctrl/Meta/Alt chord does not count.
    const chord = e.ctrlKey || e.metaKey || e.altKey || MODIFIER_KEYS.has(e.key);
    if (f && !hud.focusVisible && !chord) hud.focus(f, { visible: true });
    if (f?.onKey?.(keyEvent(e, 'keydown'))) { e.preventDefault(); return; }
    if (e.key !== 'Tab' || e.ctrlKey || e.metaKey || e.altKey || !painted()) return;
    const direction = e.shiftKey ? 'prev' : 'next';
    // Backward from the canvas itself, and forward off the last widget, are
    // the browser's: focus leaves the canvas. Backward off the first widget
    // lands on the canvas, which is a stop of its own.
    const from = hud.focused ?? (origin && hud.widgets().includes(origin) ? origin : null);
    origin = null;
    if (from === null && direction === 'prev') return;
    const next = hud.moveFocus(direction, from ? { from } : undefined);
    if (next !== null || direction === 'prev') e.preventDefault();
  };

  const onKeyUp = (e: KeyboardEvent) => {
    if (e.defaultPrevented) return;
    if (liveFocused()?.onKey?.(keyEvent(e, 'keyup'))) e.preventDefault();
  };

  const leave = () => { origin = null; hud.focus(null); };
  // Keys and DOM focus on the hidden input a widget's text edit types through count as the canvas's.
  const text = wireTextInput(element, hud, { canHold, keydown: onKeyDown, keyup: onKeyUp, blur: leave });
  // A window switch blurs the canvas but leaves it the document's active element, and the browser refocuses it on return.
  const onBlur = (e: FocusEvent) => {
    if (e.relatedTarget !== text.input && !holdsFocus(element)) leave();
  };

  const region = createLiveRegion(element.ownerDocument);
  const announce = () => {
    // A widget hidden or disposed since it took focus, or whose whole HUD is hidden, gives it up here, which clears
    // its mirror and text input.
    liveFocused();
    const name = hud.focused?.accessibleName ?? '';
    if (region.textContent !== name) region.textContent = name;
  };
  const unsubscribe = hud.subscribeFocus((w) => {
    if (w) origin = null;
    region.textContent = w?.accessibleName ?? '';
  });
  // A widget's change, a button's new label among them, is drawn on the next frame; its name is read there too.
  const unannounce = hud.subscribeFrame(announce);
  const unmirror = mirrorFocusedTree(element, hud);
  // For a widget focused before the HUD had a canvas: a canvas that is not painting gives no frame to say it on.
  announce();

  element.addEventListener('pointerdown', onPointerDown);
  element.addEventListener('keydown', onKeyDown);
  element.addEventListener('keyup', onKeyUp);
  element.addEventListener('blur', onBlur);
  return () => {
    element.removeEventListener('pointerdown', onPointerDown);
    element.removeEventListener('keydown', onKeyDown);
    element.removeEventListener('keyup', onKeyUp);
    element.removeEventListener('blur', onBlur);
    unsubscribe();
    unannounce();
    unmirror();
    text.detach();
    region.remove();
  };
}

/** A polite live region, visually hidden, that names the focused widget. A widget that has
 *  insides to show declares an `accessibleTree`, which `mirrorFocusedTree` puts in the DOM. */
function createLiveRegion(doc: Document): HTMLElement {
  const el = doc.createElement('div');
  el.setAttribute('aria-live', 'polite');
  el.setAttribute('aria-atomic', 'true');
  el.dataset.weaselHud = 'focus';
  hideVisually(el);
  doc.body.appendChild(el);
  return el;
}
