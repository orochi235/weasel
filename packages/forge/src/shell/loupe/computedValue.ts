/** What a declared value comes to on an element, by what the browser computed there. */
import { tryParseColor } from '@weasel-js/paint';
import { composedParentOf } from '@weasel-js/gestures';
import { closeOf, stripComments, tokenAt } from '@weasel-js/svg';
import { outerVars } from '../../frame/cssVarSyntax';

export const TEXT_FILL = '-webkit-text-fill-color';
export const isCustom = (property: string) => property.startsWith('--');
export const inherits = (property: string) => isCustom(property) || property === 'color' || property === TEXT_FILL;

/** Whether `declared` parses as `computed`, to within a byte per channel, the rounding a computed color takes. */
export function sameColor(declared: string, computed: string): boolean {
  const a = tryParseColor(declared);
  const b = tryParseColor(computed);
  return a !== null && b !== null && a.every((v, i) => Math.abs(v - (b[i] as number)) <= 1 / 255 + 1e-9);
}

/** The keywords that take the parent's value, for a property that inherits; `inherit` does for any. */
const DEFERRING = new Set(['inherit', 'unset', 'revert']);
export const keywordOf = (value: string): string => stripComments(value).trim().toLowerCase();

export function computedOf(el: Element, property: string): string {
  return el.ownerDocument.defaultView?.getComputedStyle(el).getPropertyValue(property).trim() ?? '';
}

/** Whether `el` has a value for custom property `name`, the empty one included, which reads as an unset one does. */
function isSet(el: Element, name: string): boolean {
  return computedOf(el, name) !== '' || (el.computedStyleMap?.().has(name) ?? false);
}

/** Whether `value` names `currentColor` outside every `var()`. */
function namesCurrentColor(value: string): boolean {
  for (let t = tokenAt(value, 0); t; ) {
    if (t.kind === 'ident' && t.value.toLowerCase() === 'currentcolor') return true;
    const skipped = t.kind === 'function' && t.value.toLowerCase() === 'var' ? closeOf(value, t.start) : null;
    t = tokenAt(value, skipped ?? t.end);
  }
  return false;
}

/** A value with each `var()` put in by the branch that supplies it. */
export interface Substituted {
  readonly text: string;
  /** The custom properties that supplied some of it, in order. */
  readonly names: readonly string[];
  /** Whether it names `currentColor` itself, rather than through a custom property. */
  readonly currentColor: boolean;
}

/** `value` as `el` substitutes it, or null where a `var()` has neither a value nor a fallback that does. */
export function substituted(el: Element, value: string): Substituted | null {
  const names: string[] = [];
  let currentColor = namesCurrentColor(value);
  let text = '';
  let from = 0;
  for (const use of outerVars(value)) {
    text += value.slice(from, use.start);
    from = use.end;
    if (isSet(el, use.name)) {
      names.push(use.name);
      text += computedOf(el, use.name);
      continue;
    }
    const inner = use.fallback === null ? null : substituted(el, use.fallback);
    if (!inner) return null;
    names.push(...inner.names);
    currentColor ||= inner.currentColor;
    text += inner.text;
  }
  return { text: text + value.slice(from), names, currentColor };
}

/** Whether `el`'s value of `property` can be the one its parent, as drawn, passes down. A text fill of `currentColor`
 *  computes to each element's own color, so its values say nothing. */
export function passedDown(el: Element, property: string): boolean {
  const parent = composedParentOf(el);
  return parent !== null && (property === TEXT_FILL || computedOf(el, property) === computedOf(parent, property));
}

/** Whether `value`, declared for `property` on `el`, leaves it to the parent's value: by keyword, or by being invalid
 *  once substituted, which leaves a custom property unset instead. */
export function defers(el: Element, property: string, value: string): boolean {
  const keyword = keywordOf(value);
  if (keyword === 'inherit') return true;
  return inherits(property) && (DEFERRING.has(keyword) || (!isCustom(property) && substituted(el, value) === null));
}

const spaced = (text: string) => stripComments(text).trim().replace(/\s+/g, ' ');

/**
 * Whether `value`, declared for `property` on `el`, comes to what the browser computed there; null where that cannot be
 * told, as for a `color-mix()` or a shorthand of several parts.
 */
export function agrees(el: Element, property: string, value: string): boolean | null {
  const computed = computedOf(el, property);
  if (defers(el, property, value)) return passedDown(el, property);
  if (keywordOf(value) === 'initial') return isCustom(property) && computed === '' ? true : null;
  const got = substituted(el, value);
  if (!got) return isCustom(property) && computed === '' ? true : null;
  if (isCustom(property)) return spaced(got.text) === spaced(computed) || sameColor(got.text, computed);
  if (keywordOf(got.text) === 'currentcolor') {
    const ink = property === 'color' ? composedParentOf(el) : el;
    return ink ? computedOf(ink, 'color') === computed : null;
  }
  return tryParseColor(got.text.trim()) ? sameColor(got.text.trim(), computed) : null;
}
