import { isElement } from './domNode';

/**
 * The element a key event really lands on. Outside an open shadow root an event names the host, so this follows each
 * root's `activeElement` down to the innermost focused element. A closed root can't be seen into and stays its host.
 */
export function focusedElementOf(target: EventTarget | null): Element | null {
  if (!isElement(target)) return null;
  let el = target;
  for (let inner = el.shadowRoot?.activeElement; inner; inner = el.shadowRoot?.activeElement) el = inner;
  return el;
}

/**
 * The element a press really lands on: the first entry of the event's composed path, which reaches inside open shadow
 * roots, where `target` names the host. Pass a React event's `nativeEvent`; read it during dispatch, since the path
 * is empty afterward.
 */
export function pressedElementOf(e: Event): EventTarget | null {
  return e.composedPath()[0] ?? e.target;
}
