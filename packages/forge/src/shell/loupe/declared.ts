/** What a block declares a property as, where the CSSOM has its text and where it has lost it. */
import { getOwn } from '@weasel-js/registry';
import { splitTopLevel, stripComments } from '@weasel-js/svg';

/** Longhands a chain is asked about, and the shorthand that can declare each: one holding a `var()` leaves its longhands empty in the CSSOM. */
const SHORTHANDS: Readonly<Record<string, string>> = { 'background-color': 'background' };

interface Declaration {
  readonly value: string;
  readonly important: boolean;
}

/** `property` as the CSSOM gives it, by its own name or its shorthand's. */
function shownIn(style: CSSStyleDeclaration, property: string): Declaration | null {
  const shorthand = getOwn(SHORTHANDS, property);
  for (const name of shorthand ? [property, shorthand] : [property]) {
    const value = style.getPropertyValue(name).trim();
    if (value) return { value, important: style.getPropertyPriority(name) === 'important' };
  }
  return null;
}

/** Whether `style` sets `property` by a shorthand whose text is gone: a later longhand in the block overrides part of it. */
function lost(style: CSSStyleDeclaration, property: string): boolean {
  if (getOwn(SHORTHANDS, property) === undefined) return false;
  for (let i = 0; i < style.length; i += 1) if (style[i] === property) return true;
  return false;
}

/** Whether a block sets `property`, its text shown or lost. */
export const declares = (style: CSSStyleDeclaration, property: string): boolean => shownIn(style, property) !== null || lost(style, property);

/** The `var()` declaration of `shorthand` that stands in `block`, a rule's text as written: the last, an important one first. */
function shorthandIn(block: string, shorthand: string): Declaration | null {
  let best: Declaration | null = null;
  for (const declaration of splitTopLevel(stripComments(block), ';')) {
    const colon = declaration.indexOf(':');
    if (declaration.slice(0, colon).trim().toLowerCase() !== shorthand) continue;
    const text = declaration.slice(colon + 1);
    const value = text.replace(/!\s*important\s*$/i, '');
    const important = value !== text;
    // One without a `var()` leaves its longhands their text, so it is not the one that was lost.
    if (/var\(/i.test(value) && (important || !best?.important)) best = { value: value.trim(), important };
  }
  return best;
}

/** What a block declares `property` as, or null. `written` gives the block as its author wrote it, read only where the CSSOM has lost the text. */
export function declaredIn(style: CSSStyleDeclaration, property: string, written: () => string | null): Declaration | null {
  const shown = shownIn(style, property);
  if (shown || !lost(style, property)) return shown;
  const block = written();
  const shorthand = getOwn(SHORTHANDS, property);
  return block === null || shorthand === undefined ? null : shorthandIn(block, shorthand);
}
