import { isOneChar } from '@weasel-js/registry';
import { composedParentOf, isHtmlElementNamed, isInputElement } from './domNode';
import { focusedElementOf } from './eventElement';
import { isApplePlatform } from './platform';

/** The `<input>` types a person types text into. An unknown or missing `type` is `text`. */
const TEXT_INPUT_TYPES = new Set([
  'text', 'search', 'email', 'url', 'tel', 'password', 'number',
  'date', 'datetime-local', 'month', 'week', 'time',
]);

/**
 * True on an Apple platform for a Ctrl chord without Cmd. In text being edited that is Cocoa's Emacs-style editing
 * (Ctrl+A to the line's start, Ctrl+B back a character, Ctrl+K to cut to the line's end), so it belongs to the text:
 * no kit shortcut claims it and nothing prevents its default. Off Apple, Ctrl is `mod` and this is always false.
 */
export function textOwnsChord(e: { ctrlKey: boolean; metaKey: boolean }, apple = isApplePlatform()): boolean {
  return apple && e.ctrlKey && !e.metaKey;
}

/** Returns true when the target, or the field focused in its shadow root, takes typed text: a text-entry input, a textarea, or a contenteditable element. */
export function isEditableTarget(target: EventTarget | null): boolean {
  const el = focusedElementOf(target);
  if (!el) return false;
  if (isHtmlElementNamed(el, 'textarea')) return true;
  if (isInputElement(el)) return TEXT_INPUT_TYPES.has(el.type);
  return insideEditableRegion(el);
}

/** Whether `el` is editable content: the nearest `contenteditable` around it says so. An SVG or MathML element has no
 *  `isContentEditable` and inherits from its ancestors, as does every element where the DOM leaves that unimplemented. */
function insideEditableRegion(el: Element): boolean {
  for (let at: Element | null = el; at; at = at.parentElement) {
    const known = (at as Partial<HTMLElement>).isContentEditable;
    if (typeof known === 'boolean') return known;
    const ce = at.getAttribute('contenteditable')?.toLowerCase();
    if (ce === 'true' || ce === '' || ce === 'plaintext-only') return true;
    if (ce === 'false') return false;
  }
  return false;
}

const hasCommandMod = (e: KeyboardEvent): boolean => e.metaKey || e.ctrlKey || e.altKey;

const ACTIVATED_BY_EITHER = [
  'button', 'summary',
  'input[type="button"]', 'input[type="submit"]', 'input[type="reset"]', 'input[type="image"]',
  'input[type="file"]', 'input[type="color"]',
  '[role="button"]', '[role="menuitem"]', '[role="menuitemcheckbox"]', '[role="menuitemradio"]',
  '[role="tab"]', '[role="option"]',
].join(', ');
const ACTIVATED_BY_SPACE = [
  'input[type="checkbox"]', 'input[type="radio"]', '[role="checkbox"]', '[role="switch"]', '[role="radio"]',
  'audio[controls]', 'video[controls]',
].join(', ');
const ACTIVATED_BY_ENTER = ['a[href]', '[role="link"]'].join(', ');

/**
 * True when `e` is Space or Enter on a focused control that key activates — a
 * button, a link on Enter, a checkbox on Space. The key is that control's, so
 * a page-level listener that claims it cancels the control's own activation.
 * Enter on a checkbox or radio in a form submits the form, so it is theirs too.
 */
export function activatesFocusedControl(e: KeyboardEvent): boolean {
  const t = focusedElementOf(e.target);
  if (!t || (e.key !== ' ' && e.key !== 'Enter')) return false;
  // A select claims no modifier chord.
  if (isHtmlElementNamed(t, 'select')) return !hasCommandMod(e);
  if (t.matches(ACTIVATED_BY_EITHER)) return true;
  if (e.key === ' ') return t.matches(ACTIVATED_BY_SPACE);
  return t.matches(ACTIVATED_BY_ENTER) || (isInputElement(t) && t.form !== null && t.matches(ACTIVATED_BY_SPACE));
}

const SELECT_NAVIGATION = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End', 'PageUp', 'PageDown']);
const ARROWS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

const SPIN_NAVIGATION = new Set(['ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown']);

/** A range input's or ARIA slider's unmodified navigation keys, an ARIA spin button's, and a radio's arrows, which
 *  move to the next in its group. An ARIA widget owns the keys its native counterpart does, and a media element's own
 *  controls seek and set the volume with a slider's keys. */
function stepperOwnsKey(e: KeyboardEvent): boolean {
  const t = focusedElementOf(e.target);
  if (!t || e.metaKey || e.ctrlKey || e.altKey) return false;
  const native = isInputElement(t) ? t.type : null;
  if (native === 'range' || t.matches('[role="slider"], audio[controls], video[controls]')) return SELECT_NAVIGATION.has(e.key);
  if (t.matches('[role="spinbutton"]')) return SPIN_NAVIGATION.has(e.key);
  return (native === 'radio' || t.matches('[role="radio"]')) && ARROWS.has(e.key);
}

function selectOwnsKey(e: KeyboardEvent): boolean {
  if (!isHtmlElementNamed(focusedElementOf(e.target), 'select')) return false;
  if (hasCommandMod(e)) return false;
  // A one-character `key` is a printable character, which a select reads as type-ahead.
  return SELECT_NAVIGATION.has(e.key) || isOneChar(e.key);
}


/**
 * True when the key `e` reports belongs to the control it was typed on: Space
 * or Enter on anything those activate (Space plays or pauses a media element showing its controls), a `<select>`'s type-ahead
 * characters and navigation keys, a range input's or slider's navigation
 * keys, a spin button's, and a radio's arrows. A select claims nothing else,
 * so Delete, Escape, and every modifier chord typed on one are still a
 * page-level listener's to take. A text field is {@link isEditableTarget}'s question,
 * since it owns every key.
 */
export function focusedControlOwnsKey(e: KeyboardEvent): boolean {
  return activatesFocusedControl(e) || selectOwnsKey(e) || stepperOwnsKey(e);
}

/** Whether the key target is inside an ARIA menu, including across slots and shadow roots. */
export function menuOwnsKeys(target: EventTarget | null): boolean {
  for (let el = focusedElementOf(target); el; el = composedParentOf(el)) {
    if (el.matches('[role="menu"]')) return true;
  }
  return false;
}
