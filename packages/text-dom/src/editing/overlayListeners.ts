/**
 * The events an open edit listens for: its keys that end, step or restyle it, leaving it by blur, by a press outside
 * or by focus landing outside, typing, and the document's selection.
 */
import { historyKey, pressedElementOf } from '@weasel-js/gestures';
import { editEnd, imeKey } from '@weasel-js/ui-input';
import type { OverlayHistory } from '../textEntry/overlayHistory';
import type { typingHandlers } from '../textEntry/overlayTyping';
import { readSelectionOffsets } from '../domText/overlaySelection';
import { isElement, isNode, shadowOf, withHosts } from '../ownDocument';
import { toggleForKey } from './styleShortcuts';
import type { StyleToggle, UseTextEditOptions } from '../textEditTypes';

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
  // chrome, nothing blurs when the user clicks away, or tabs from the chrome
  // to anything else. A press is heard in the capture phase, ahead of
  // whatever the click was aimed at; focus by `focusin`, which neither the
  // window losing focus nor a focused control unmounting sends.
  const outside = (node: Node) => !scroll.contains(node) && !isChrome(optsRef.current, node);
  const stopPresses = listenOutside(overlay, 'pointerdown', outside, commit);
  const stopFocus = listenOutside(overlay, 'focusin', outside, commit);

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
  // `selectionchange` only exists on the document.
  doc.addEventListener('selectionchange', onSelectionChange);

  return () => {
    for (const [type, fn] of listeners) overlay.removeEventListener(type, fn);
    stopPresses();
    stopFocus();
    doc.removeEventListener('selectionchange', onSelectionChange);
  };
}

/**
 * Call `leave` for each `type` event of `overlay`'s document whose real target `outside` calls outside the edit, and
 * return what stops listening. A listener on the document hears an event from inside a closed shadow root as its host,
 * so an event retargeted to the host of a root around the overlay is left to that root's own listener, which sees where
 * it landed. One on the host's own box, which never enters the root, is judged as the host once it bubbles back out.
 */
function listenOutside(overlay: HTMLElement, type: string, outside: (node: Node) => boolean, leave: () => void): () => void {
  const doc = overlay.ownerDocument;
  const roots: ShadowRoot[] = [];
  for (let root = shadowOf(overlay); root; root = shadowOf(root.host)) roots.push(root);
  const hosts = new Set<EventTarget>(roots.map((root) => root.host));
  const judged = new WeakSet<Event>();
  const judge = (e: Event, asHost: boolean): void => {
    if (judged.has(e)) return;
    // Not `target`, which names the outermost host; the composed path reaches into every root this listener can see.
    const target = pressedElementOf(e);
    if (!asHost && target !== null && hosts.has(target)) return;
    judged.add(e);
    if (isNode(target) && outside(target)) leave();
  };
  const inward = (e: Event): void => judge(e, false);
  const back = (e: Event): void => judge(e, true);
  const at: EventTarget[] = [doc, ...roots];
  for (const t of at) t.addEventListener(type, inward, true);
  for (const t of [doc, ...hosts]) t.addEventListener(type, back);
  return () => {
    for (const t of at) t.removeEventListener(type, inward, true);
    for (const t of [doc, ...hosts]) t.removeEventListener(type, back);
  };
}

function isChrome(opts: Pick<UseTextEditOptions, 'isEditorChrome'>, el: EventTarget | null): boolean {
  if (!isElement(el)) return false;
  // A control inside a component's shadow root is chrome where the component is.
  for (const at of withHosts(el)) if (opts.isEditorChrome?.(at)) return true;
  return false;
}
