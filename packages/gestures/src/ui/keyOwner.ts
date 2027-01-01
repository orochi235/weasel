import { isOneChar } from '@weasel-js/registry';
import { composedParentOf, isHtmlElementNamed, isInputElement } from './domNode';
import { focusedElementOf } from './eventElement';
import { typedWithAltGraph } from './altGraph';
import { fieldChord } from './fieldChord';
import { inModalOver } from './modal';
import { isApplePlatform } from './platform';

/** What the key-ownership checks read of a key press: a `KeyboardEvent`, or a record of one. */
export type KeyOwnershipPress = Pick<KeyboardEvent, 'key' | 'altKey' | 'ctrlKey' | 'metaKey' | 'shiftKey' | 'target'>
  & Partial<Pick<KeyboardEvent, 'code' | 'composedPath' | 'getModifierState'>>;

const originOf = (e: KeyOwnershipPress): EventTarget | null => e.composedPath?.()[0] ?? e.target;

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

const hasCommandMod = (e: KeyOwnershipPress): boolean => e.metaKey || e.ctrlKey || e.altKey;

const ACTIVATED_BY_EITHER = [
  'button', 'summary',
  '[role="button"]', '[role="menuitem"]', '[role="menuitemcheckbox"]', '[role="menuitemradio"]',
  '[role="tab"]', '[role="option"]',
].join(', ');
const ACTIVATED_BY_SPACE = [
  '[role="checkbox"]', '[role="switch"]', '[role="radio"]', 'audio[controls]', 'video[controls]',
].join(', ');
const ACTIVATED_BY_ENTER = ['a[href]', '[role="link"]'].join(', ');
// By the `type` property, which is lowercase however the markup spells it; an XHTML document's selectors match as written.
const INPUTS_ACTIVATED_BY_EITHER = new Set(['button', 'submit', 'reset', 'image', 'file', 'color']);
const INPUTS_ACTIVATED_BY_SPACE = new Set(['checkbox', 'radio']);

/** Whether Space or Enter, whichever `e` is, activates `el`; null for an element neither key activates. */
function activates(e: KeyOwnershipPress, el: Element): boolean | null {
  // A select claims no modifier chord.
  if (isHtmlElementNamed(el, 'select')) return !hasCommandMod(e);
  const type = isInputElement(el) ? el.type : '';
  if (INPUTS_ACTIVATED_BY_EITHER.has(type) || el.matches(ACTIVATED_BY_EITHER)) return true;
  // Enter on a checkbox or radio in a form submits the form.
  if (INPUTS_ACTIVATED_BY_SPACE.has(type)) return e.key === ' ' || (el as HTMLInputElement).form !== null;
  if (el.matches(ACTIVATED_BY_SPACE)) return e.key === ' ';
  return el.matches(ACTIVATED_BY_ENTER) ? e.key === 'Enter' : null;
}

/** The focused element and those around it as drawn, innermost first, up to but not including `within`. A text field
 *  stands alone, since it answers for its own keys. */
function* fromFocus(target: EventTarget | null, within: Element | null): Generator<Element> {
  const focused = focusedElementOf(target);
  if (!focused) return;
  yield focused;
  if (focused === within || isEditableTarget(focused)) return;
  for (let el = composedParentOf(focused); el && el !== within; el = composedParentOf(el)) yield el;
}

/**
 * True when `e` is Space or Enter on a focused control that key activates — a
 * button, a link on Enter, a checkbox on Space — or on something inside one,
 * where the nearest such control answers. The key is that control's, so
 * a page-level listener that claims it cancels the control's own activation.
 * Enter on a checkbox or radio in a form submits the form, so it is theirs too.
 * `within` is as {@link focusedControlOwnsKey} takes it.
 */
export function activatesFocusedControl(e: KeyOwnershipPress, within: Element | null = null): boolean {
  return controlActivates(e, within, originOf(e));
}

function controlActivates(e: KeyOwnershipPress, within: Element | null, origin: EventTarget | null): boolean {
  if (e.key !== ' ' && e.key !== 'Enter') return false;
  for (const el of fromFocus(origin, within)) {
    const own = activates(e, el);
    if (own !== null) return own;
  }
  return false;
}

/** The composites the arrows, Home, and End move the focus along. */
const COMPOSITE = [
  'tablist', 'tab', 'menubar', 'listbox', 'radiogroup', 'tree', 'treegrid', 'grid', 'toolbar',
].map((role) => `[role="${role}"]`).join(', ');
const COMPOSITE_NAVIGATION = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End']);

/** Whether a composite around the focus moves by `e`, or, for a menu bar's Escape, lets go of it. */
function compositeOwnsKey(e: KeyOwnershipPress, within: Element | null, origin: EventTarget | null): boolean {
  if (hasCommandMod(e) || e.shiftKey) return false;
  const owner = COMPOSITE_NAVIGATION.has(e.key) ? COMPOSITE : e.key === 'Escape' ? '[role="menubar"]' : null;
  if (owner === null) return false;
  for (const el of fromFocus(origin, within)) if (el !== within && el.matches(owner)) return true;
  return false;
}

const SELECT_NAVIGATION = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End', 'PageUp', 'PageDown']);
const ARROWS = new Set(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

const SPIN_NAVIGATION = new Set(['ArrowUp', 'ArrowDown', 'Home', 'End', 'PageUp', 'PageDown']);

/** A range input's or ARIA slider's unmodified navigation keys, an ARIA spin button's, and a radio's arrows, which
 *  move to the next in its group. An ARIA widget owns the keys its native counterpart does, and a media element's own
 *  controls seek and set the volume with a slider's keys. */
function stepperOwnsKey(e: KeyOwnershipPress, origin: EventTarget | null): boolean {
  const t = focusedElementOf(origin);
  if (!t || e.metaKey || e.ctrlKey || e.altKey) return false;
  const native = isInputElement(t) ? t.type : null;
  if (native === 'range' || t.matches('[role="slider"], audio[controls], video[controls]')) return SELECT_NAVIGATION.has(e.key);
  if (t.matches('[role="spinbutton"]')) return SPIN_NAVIGATION.has(e.key);
  return (native === 'radio' || t.matches('[role="radio"]')) && ARROWS.has(e.key);
}

function selectOwnsKey(e: KeyOwnershipPress, origin: EventTarget | null): boolean {
  if (!isHtmlElementNamed(focusedElementOf(origin), 'select')) return false;
  // AltGr's Ctrl and Alt are part of the character it typed, not a chord.
  if (e.metaKey || (hasCommandMod(e) && !typedWithAltGraph(e))) return false;
  // A one-character `key` is a printable character, which a select reads as type-ahead.
  return SELECT_NAVIGATION.has(e.key) || isOneChar(e.key);
}

/**
 * True when the key `e` reports belongs to the control it was typed on: Space
 * or Enter on anything those activate (Space plays or pauses a media element showing its controls), a `<select>`'s type-ahead
 * characters and navigation keys, a range input's or slider's navigation
 * keys, a spin button's, and a radio's arrows. A composite around the focus (a tab list, menu bar, list box,
 * radio group, tree, grid, or toolbar) owns the unmodified arrows, Home, and End, and a menu bar Escape too. A select claims nothing else,
 * so Delete, Escape, and every modifier chord typed on one are still a
 * page-level listener's to take. A text field is {@link isEditableTarget}'s question,
 * since it owns every key.
 *
 * Pass the element whose handler asks as `within`: only what sits inside it is asked, or the focused element itself,
 * so a composite's own handler, or a canvas inside one, is not refused its keys on account of the composite.
 */
export function focusedControlOwnsKey(e: KeyOwnershipPress, within: Element | null = null): boolean {
  return controlOwnsKey(e, within, originOf(e));
}

function controlOwnsKey(e: KeyOwnershipPress, within: Element | null, origin: EventTarget | null): boolean {
  return controlActivates(e, within, origin) || selectOwnsKey(e, origin) || stepperOwnsKey(e, origin)
    || compositeOwnsKey(e, within, origin);
}

/** Whether the key target is inside an ARIA menu, including across slots and shadow roots. */
export function menuOwnsKeys(target: EventTarget | null): boolean {
  for (let el = focusedElementOf(target); el; el = composedParentOf(el)) {
    if (el.matches('[role="menu"]')) return true;
  }
  return false;
}

/** Whether a key belongs to focused UI, the page, or a binding eligible to take a field chord. */
export function keyOwner(e: KeyOwnershipPress, canvas: Element | null): 'focus' | 'page' | 'binding' {
  const origin = originOf(e);
  if (menuOwnsKeys(origin) || controlOwnsKey(e, canvas, origin)) return 'focus';
  const field = isEditableTarget(origin);
  if (field && !fieldChord(e)) return 'focus';
  if (inModalOver(focusedElementOf(origin), canvas)) return 'focus';
  return field ? 'binding' : 'page';
}
