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
