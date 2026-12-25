/**
 * The events an open edit listens for: its keys that end, step or restyle it, leaving it by blur or by a press
 * outside, typing, and the document's selection.
 */
import { historyKey, pressedElementOf } from '@weasel-js/gestures';
import { editEnd, imeKey } from '@weasel-js/ui-input';
import type { OverlayHistory } from './overlayHistory';
import type { typingHandlers } from './overlayTyping';
import { readSelectionOffsets } from './overlaySelection';
import { isElement, isNode, withHosts } from './ownDocument';
import { toggleForKey } from './styleShortcuts';
import type { StyleToggle, UseTextEditOptions } from './textEditTypes';

/** What the listeners act on. */
export interface OverlayListenerHost {
  readonly optsRef: { readonly current: Pick<UseTextEditOptions, 'escape' | 'isEditorChrome'> };
  commit(): void;
  cancel(): void;
  readonly history: Pick<OverlayHistory, 'undo' | 'redo' | 'moved' | 'seal'>;
  toggleStyle(toggle: StyleToggle): void;
  readonly typing: ReturnType<typeof typingHandlers>;
  syncSelection(): void;
}

/** Listen on `overlay`, mounted in `scroll`, and on the document; returns what stops listening. */
export function listenToOverlay(
  overlay: HTMLElement,
  scroll: HTMLElement,
  host: OverlayListenerHost,
): () => void {
  const { optsRef, commit, history, typing, syncSelection } = host;
  const onKeyDown = (e: KeyboardEvent) => {
    if (imeKey(e)) return;
    const ends = editEnd({ key: e.key, shift: e.shiftKey }, { escape: optsRef.current.escape, multiline: true });
    if (ends) {
      e.preventDefault();
      if (ends === 'commit') commit();
      else host.cancel();
      return;
    }
    const step = historyKey(e);
    if (step) {
      e.preventDefault();
      history[step]();
      return;
    }
    const toggle = toggleForKey(e);
    if (toggle) {
      e.preventDefault();
      host.toggleStyle(toggle);
    }
  };
  const onBlur = (e: FocusEvent) => {
    const next = e.relatedTarget;
    // The window losing focus blurs the overlay too, and hands focus back to it on return.
    if (next === null && !overlay.ownerDocument.hasFocus()) return;
    if (isChrome(optsRef.current, next)) return;
    commit();
  };

  // Blur can't be the only way out: once focus has moved into editing
  // chrome, nothing blurs when the user clicks away. Capture phase so this
  // runs ahead of whatever the click was aimed at.
  const onPointerDownOutside = (e: Event) => {
    // Not `target`, which the document hears as the host of a shadow root the overlay is in.
    const target = pressedElementOf(e);
    if (!isNode(target) || scroll.contains(target)) return;
    if (isChrome(optsRef.current, target)) return;
    commit();
  };

  // A drop reaches the overlay ahead of the inputs it makes: the deletion of a move within the overlay and the
  // insertion after it join one step, and a drag out of it that came before starts no step this drop's text joins.
  const onDrop = (e: DragEvent) => {
    history.seal();
    typing.onDrop(e);
  };

  const onSelectionChange = () => {
    history.moved(readSelectionOffsets(overlay));
    syncSelection();
  };

  const listeners = Object.entries({
    keydown: onKeyDown, blur: onBlur, input: typing.onInput, beforeinput: typing.onBeforeInput,
    compositionstart: typing.onCompositionStart, compositionend: typing.onCompositionEnd, drop: onDrop,
    paste: typing.onPaste,
  }) as Array<[string, EventListener]>;
  for (const [type, fn] of listeners) overlay.addEventListener(type, fn);
  const doc = overlay.ownerDocument;
  doc.addEventListener('pointerdown', onPointerDownOutside, true);
  // `selectionchange` only exists on the document.
  doc.addEventListener('selectionchange', onSelectionChange);

  return () => {
    for (const [type, fn] of listeners) overlay.removeEventListener(type, fn);
    doc.removeEventListener('pointerdown', onPointerDownOutside, true);
    doc.removeEventListener('selectionchange', onSelectionChange);
  };
}

function isChrome(opts: Pick<UseTextEditOptions, 'isEditorChrome'>, el: EventTarget | null): boolean {
  if (!isElement(el)) return false;
  // A control inside a component's shadow root is chrome where the component is.
  for (const at of withHosts(el)) if (opts.isEditorChrome?.(at)) return true;
  return false;
}
