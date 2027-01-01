import { isPrimaryPress } from '@weasel-js/gestures';
import { cleanupScope } from './cleanup';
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

const applicationRoleUsers = new WeakMap<HTMLElement, { count: number }>();

function holdApplicationRole(element: HTMLElement): () => void {
  let users = applicationRoleUsers.get(element);
  if (!users) {
    if (element.hasAttribute('role')) return () => {};
    users = { count: 0 };
    applicationRoleUsers.set(element, users);
    element.setAttribute('role', 'application');
  }
  const held = users;
  held.count++;
  return () => {
    if (--held.count !== 0) return;
    applicationRoleUsers.delete(element);
    if (element.getAttribute('role') === 'application') element.removeAttribute('role');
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
  const scope = cleanupScope();
  try {
    scope.add(holdApplicationRole(element));
    const text = wireTextInput(element, hud, { canHold, keydown: onKeyDown, keyup: onKeyUp, blur: leave });
    scope.add(text.detach);
    // A window switch blurs the canvas but leaves it the document's active element.
    const onBlur = (e: FocusEvent) => {
      if (e.relatedTarget !== text.input && !holdsFocus(element)) leave();
    };

    const region = createLiveRegion(element.ownerDocument);
    scope.add(() => region.remove());
    const unmirror = mirrorFocusedTree(element, hud);
    scope.add(unmirror);
    const announce = () => {
      const doc = element.ownerDocument;
      if (region.ownerDocument !== doc) doc.body.appendChild(region);
      text.place();
      liveFocused();
      unmirror.place();
      const name = hud.focused?.accessibleName ?? '';
      if (region.textContent !== name) region.textContent = name;
    };
    scope.add(hud.subscribeFocus((w) => {
      if (w) origin = null;
      region.textContent = w?.accessibleName ?? '';
    }));
    scope.add(hud.subscribeFrame(announce));
    announce();

    element.addEventListener('pointerdown', onPointerDown);
    element.addEventListener('keydown', onKeyDown);
    element.addEventListener('keyup', onKeyUp);
    element.addEventListener('blur', onBlur);
    scope.add(() => {
      element.removeEventListener('pointerdown', onPointerDown);
      element.removeEventListener('keydown', onKeyDown);
      element.removeEventListener('keyup', onKeyUp);
      element.removeEventListener('blur', onBlur);
    });
    return scope.close;
  } catch (err) {
    scope.close();
    throw err;
  }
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
