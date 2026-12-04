import { isElement } from './domNode';

/** Elements that handle their own press and keys. */
export const CONTROL_SELECTOR = [
  'button', 'input', 'select', 'textarea', 'a[href]', 'summary', '[contenteditable=""]', '[contenteditable="true"]',
  '[contenteditable="plaintext-only"]',
  '[role="button"]', '[role="checkbox"]', '[role="switch"]', '[role="radio"]', '[role="link"]',
  '[role="menuitem"]', '[role="menuitemcheckbox"]', '[role="menuitemradio"]', '[role="tab"]', '[role="option"]',
  '[role="combobox"]', '[role="searchbox"]', '[role="slider"]', '[role="spinbutton"]', '[role="textbox"]',
  '[role="scrollbar"]',
].join(',');

/** The element above `el`, stepping out of a shadow root to its host. */
function composedParentOf(el: Element): Element | null {
  const parent = el.parentNode;
  if (parent?.nodeType === Node.DOCUMENT_FRAGMENT_NODE) return (parent as ShadowRoot).host ?? null;
  return isElement(parent) ? parent : null;
}

/**
 * Whether `target` sits in a control of its own somewhere inside `host` — a
 * toggle in a list row, a button over a canvas. The host's handlers leave such
 * an event to the control, so a host's press, click and keys never swallow its
 * controls'. The walk crosses open shadow roots, so pass a press's
 * `pressedElementOf` rather than its `target`, which names the shadow host.
 */
export function isInControlWithin(target: EventTarget | null, host: Element): boolean {
  if (!isElement(target)) return false;
  let el: Element | null = target;
  while (el && el !== host && !el.matches(CONTROL_SELECTOR)) el = composedParentOf(el);
  if (!el || el === host) return false;
  while (el && el !== host) el = composedParentOf(el);
  return el === host;
}
