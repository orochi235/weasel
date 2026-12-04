import { isElement } from './domNode';

/** Elements that handle their own press and keys. */
export const CONTROL_SELECTOR = [
  'button', 'input', 'select', 'textarea', 'a[href]', 'summary', '[contenteditable=""]', '[contenteditable="true"]',
  '[contenteditable="plaintext-only"]',
  '[role="button"]', '[role="checkbox"]', '[role="switch"]', '[role="radio"]', '[role="link"]',
  '[role="menuitem"]', '[role="menuitemcheckbox"]', '[role="menuitemradio"]', '[role="tab"]', '[role="option"]',
  '[role="combobox"]', '[role="searchbox"]', '[role="slider"]', '[role="spinbutton"]', '[role="textbox"]',
].join(',');

/**
 * Whether `target` sits in a control of its own somewhere inside `host` — a
 * toggle in a list row, a button over a canvas. The host's handlers leave such
 * an event to the control, so a host's press, click and keys never swallow its
 * controls'.
 */
export function isInControlWithin(target: EventTarget | null, host: Element): boolean {
  if (!isElement(target)) return false;
  const control = target.closest(CONTROL_SELECTOR);
  return control !== null && control !== host && host.contains(control);
}
