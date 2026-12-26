import { composedParentOf, isElement, isHtmlElementNamed } from './domNode';

/** Elements that handle their own press and keys. */
export const CONTROL_SELECTOR = [
  'button', 'input', 'select', 'textarea', 'a[href]', 'summary', '[contenteditable=""]', '[contenteditable="true" i]',
  '[contenteditable="plaintext-only" i]', 'audio[controls]', 'video[controls]',
  '[role="button"]', '[role="checkbox"]', '[role="switch"]', '[role="radio"]', '[role="link"]',
  '[role="menuitem"]', '[role="menuitemcheckbox"]', '[role="menuitemradio"]', '[role="tab"]', '[role="option"]',
  '[role="combobox"]', '[role="searchbox"]', '[role="slider"]', '[role="spinbutton"]', '[role="textbox"]',
  '[role="scrollbar"]',
].join(',');

/** Whether `el` takes a press for itself: a control, or a label whose press activates the control it names. */
function takesPress(el: Element): boolean {
  return el.matches(CONTROL_SELECTOR) || (isHtmlElementNamed(el, 'label') && (el as HTMLLabelElement).control !== null);
}

/**
 * Whether `target` sits in a control of its own somewhere inside `host` — a
 * toggle in a list row, a button over a canvas, or the label of one. The host's handlers leave such
 * an event to the control, so a host's press, click and keys never swallow its
 * controls'. The walk crosses open shadow roots and follows a slotted element
 * into its slot, so pass a press's `pressedElementOf` rather than its
 * `target`, which names the shadow host.
 */
export function isInControlWithin(target: EventTarget | null, host: Element): boolean {
  if (!isElement(target)) return false;
  let el: Element | null = target;
  while (el && el !== host && !takesPress(el)) el = composedParentOf(el);
  if (!el || el === host) return false;
  while (el && el !== host) el = composedParentOf(el);
  return el === host;
}
