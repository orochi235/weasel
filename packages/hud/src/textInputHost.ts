import { contentBoxOf } from '@weasel-js/routing';
import { imeKey } from '@weasel-js/ui-input';
import type { Hud } from './hud';
import { treeRootOf } from './treeRoot';
import type { HudTextInput, Widget } from './widget';

/** What the hidden input hands back to the canvas's own focus wiring. */
export interface TextInputHandlers {
  /** Whether a widget can hold focus as things stand: it is focusable, on a HUD the canvas shows. */
  canHold(w: Widget): boolean;
  keydown(e: KeyboardEvent): void;
  keyup(e: KeyboardEvent): void;
  /** DOM focus left both the input and the canvas. */
  blur(): void;
}

/** Whether `el` holds DOM focus, in a shadow root as in the document. */
export function holdsFocus(el: Element): boolean {
  return treeRootOf(el).activeElement === el;
}

/** Whether `t` is the host of a shadow root `el` is inside: a focus event outside that tree names only the host. */
function hostAround(t: EventTarget | null, el: Element): boolean {
  const Shadow = el.ownerDocument.defaultView?.ShadowRoot;
  if (t === null || !Shadow) return false;
  for (let root = el.getRootNode(); root instanceof Shadow; root = root.host.getRootNode()) {
    if (root.host === t) return true;
  }
  return false;
}

function createHiddenInput(doc: Document): HTMLInputElement {
  const input = doc.createElement('input');
  input.type = 'text';
  input.tabIndex = -1;
  input.autocomplete = 'off';
  input.spellcheck = false;
  input.setAttribute('autocapitalize', 'off');
  input.dataset.weaselHud = 'text-input';
  Object.assign(input.style, {
    position: 'fixed', left: '0', top: '0', width: '1px', height: '1px', margin: '0', padding: '0', border: '0',
    outline: 'none', opacity: '0', background: 'transparent', color: 'transparent', caretColor: 'transparent',
    pointerEvents: 'none',
  });
  doc.body.appendChild(input);
  return input;
}

function placeCaret(element: HTMLElement, input: HTMLInputElement) {
  let rect: { x: number; y: number; width: number; height: number } | null = null;
  // The input is the page's, fixed in client px; the widget's rect is the canvas's CSS px.
  const place = () => {
    if (!rect) return;
    const { left, top, scale } = contentBoxOf(element);
    // Both edges, then the lesser: under a reflection the rect's own left edge is drawn on its right.
    const x0 = left + rect.x * scale.x, x1 = left + (rect.x + rect.width) * scale.x;
    const y0 = top + rect.y * scale.y, y1 = top + (rect.y + rect.height) * scale.y;
    Object.assign(input.style, {
      left: `${Math.min(x0, x1)}px`, top: `${Math.min(y0, y1)}px`,
      width: `${Math.abs(x1 - x0)}px`, height: `${Math.abs(y1 - y0)}px`,
    });
  };
  // The canvas moving on the page leaves the caret's canvas rect as it was, so its moves are heard apart.
  const layout = watchLayout(element, place);

  const release = () => {
    rect = null;
    layout.stop();
    input.value = '';
    if (input.ownerDocument.activeElement === input) element.focus({ preventScroll: true });
  };
  return {
    show(next: NonNullable<typeof rect>) {
      rect = next;
      layout.start();
      place();
    },
    release,
    stop: layout.stop,
  };
}

function wireClipboard(input: HTMLInputElement, target: () => HudTextInput | undefined): void {
  // The input holds no text of its own, so the clipboard reads and writes the edit's selection instead.
  const onCopy = (e: ClipboardEvent) => {
    const t = target();
    if (!t || !e.clipboardData) return;
    e.preventDefault();
    const text = e.type === 'cut' ? t.cut?.() : t.selection?.();
    if (text) e.clipboardData.setData('text/plain', text);
  };
  const onPaste = (e: ClipboardEvent) => {
    const t = target();
    if (!t || !e.clipboardData) return;
    e.preventDefault();
    // A one-line field drops line breaks from what is pasted, as a text input does.
    const text = e.clipboardData.getData('text/plain').replace(/[\r\n]/g, '');
    if (text) t.insert(text);
  };
  input.addEventListener('copy', onCopy);
  input.addEventListener('cut', onCopy);
  input.addEventListener('paste', onPaste);
}

/**
 * A hidden `<input>` that holds DOM focus in place of `element`, the canvas, while the focused widget's
 * {@link HudTextInput} has an edit running, so an input method composes into it. It sits over the edit's caret,
 * where the platform puts its candidate window. Keys on it go to `on`'s handlers, as the canvas's would; composition
 * goes to the widget. Returns the input and a detach.
 */
export function wireTextInput(element: HTMLElement, hud: Hud, on: TextInputHandlers): { input: HTMLInputElement; place(): void; detach(): void } {
  const input = createHiddenInput(element.ownerDocument);
  const caret = placeCaret(element, input);

  let source: { widget: Widget; text: HudTextInput; off(): void } | null = null;
  const target = () => (source && on.canHold(source.widget) ? source.text : undefined);

  const sync = () => {
    const w = hud.focused;
    const state = w && source?.widget === w && on.canHold(w) ? source.text.read() : null;
    if (!state) { caret.release(); return; }
    caret.show(state.rect);
    if (state.label) input.setAttribute('aria-label', state.label);
    else input.removeAttribute('aria-label');
    // Only focus the canvas held is handed on: a widget focused from code while the page's focus is elsewhere
    // must not pull it in.
    if (holdsFocus(element)) input.focus({ preventScroll: true });
  };

  // The edit a running composition began in: its updates and its end go there, not to an edit focused since.
  let composition: { text: HudTextInput | undefined } | null = null;
  const composer = () => (composition ? composition.text : target());

  const follow = (w: Widget | null) => {
    if (composition && w !== source?.widget) {
      composition.text?.compose('');
      composition.text = undefined;
    }
    source?.off();
    source = null;
    const text = w?.textInput;
    if (w && text) source = { widget: w, text, off: text.subscribe(sync) };
    sync();
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (imeKey(e)) return;
    on.keydown(e);
    // A printable key the widget declines is typing, not a shortcut: the edit takes it, and the
    // `preventDefault` keeps it from the dispatcher's bindings and from arriving again as input.
    const t = target();
    if (t && !e.defaultPrevented && !e.ctrlKey && !e.metaKey && [...e.key].length === 1) {
      e.preventDefault();
      t.insert(e.key);
    }
  };
  const onKeyUp = (e: KeyboardEvent) => { if (!imeKey(e)) on.keyup(e); };
  const onStart = () => { composition = { text: target() }; };
  const onUpdate = (e: CompositionEvent) => { composer()?.compose(e.data); };
  const onEnd = (e: CompositionEvent) => {
    const t = composer();
    composition = null;
    if (e.data) t?.insert(e.data);
    else t?.compose('');
    input.value = '';
  };
  // Text that arrives with no key and no composition: the platform's character picker, a drop, a paste the clipboard
  // event left to the browser, a mobile keyboard's replacement. The input is emptied after each, so it holds just that.
  const onInput = (e: Event) => {
    const ie = e as InputEvent;
    if (ie.isComposing) return;
    const text = ie.data ?? input.value;
    if (ie.inputType.startsWith('insert') && text) target()?.insert(text);
    input.value = '';
  };
  const onBlur = (e: FocusEvent) => {
    // A window switch: the input stays the active element and gets DOM focus back on return.
    if (input.ownerDocument.activeElement === input) return;
    target()?.compose('');
    if (e.relatedTarget === element) return;
    // Focus entering the canvas's shadow tree names only its host: where it landed is known once it has.
    if (hostAround(e.relatedTarget, element)) {
      queueMicrotask(() => { if (!holdsFocus(element) && input.ownerDocument.activeElement !== input) on.blur(); });
      return;
    }
    on.blur();
  };
  // A press on the canvas takes DOM focus back to it, mid-edit.
  const onElementFocus = () => { sync(); };

  input.addEventListener('keydown', onKeyDown);
  input.addEventListener('keyup', onKeyUp);
  input.addEventListener('compositionstart', onStart);
  input.addEventListener('compositionupdate', onUpdate);
  input.addEventListener('compositionend', onEnd);
  input.addEventListener('input', onInput);
  wireClipboard(input, target);
  input.addEventListener('blur', onBlur);
  element.addEventListener('focus', onElementFocus);
  const unfocus = hud.subscribeFocus(follow);
  const detach = () => {
    unfocus();
    try {
      source?.off();
    } finally {
      source = null;
      element.removeEventListener('focus', onElementFocus);
      caret.release();
      input.remove();
    }
  };
  try { follow(hud.focused); } catch (err) { detach(); throw err; }
  return {
    input, detach,
    place() {
      const next = element.ownerDocument;
      if (input.ownerDocument === next) return;
      caret.stop();
      next.body.appendChild(input);
      sync();
    },
  };
}

/**
 * Calls `place` while started whenever `element` may have moved in the viewport: a scroll, a resize, its own resize,
 * or, read once a frame since no event reports it, a move with neither, as when content above it grows.
 */
function watchLayout(element: HTMLElement, place: () => void): { start(): void; stop(): void } {
  let win: Window | null = null;
  let observer: ResizeObserver | null = null;
  let on = false;
  let frame = 0;
  let left = 0;
  let top = 0;
  const watchMoves = (): void => {
    const r = element.getBoundingClientRect();
    if (r.left !== left || r.top !== top) {
      left = r.left;
      top = r.top;
      place();
    }
    if (on && win) frame = win.requestAnimationFrame(watchMoves);
  };
  return {
    start() {
      if (on) return;
      win = element.ownerDocument.defaultView;
      if (!win) return;
      on = true;
      win.addEventListener('scroll', place, { capture: true, passive: true });
      win.addEventListener('resize', place);
      if (typeof ResizeObserver !== 'undefined') {
        observer = new ResizeObserver(place);
        observer.observe(element);
      }
      ({ left, top } = element.getBoundingClientRect());
      watchMoves();
    },
    stop() {
      if (!on || !win) return;
      on = false;
      win.cancelAnimationFrame(frame);
      win.removeEventListener('scroll', place, { capture: true });
      win.removeEventListener('resize', place);
      observer?.disconnect();
      observer = null;
    },
  };
}
