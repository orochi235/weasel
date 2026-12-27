/**
 * `@supports` evaluation. A declaration test asks whether this parser would
 * honor the declaration ({@link isDeclarationHonored}), not whether a browser
 * could parse it — the answer decides whether the guarded rules apply here.
 */

import { hasOwnKey } from '@weasel-js/registry';
import { isAnimationLonghandRead } from '../cssAnimation/cssTiming';
import { ConditionSyntaxError, evaluateCondition } from './condition';
import { isContainerLonghandRead } from './container';
import { parseDeclaration, selectorText, splitTopLevel, stripComments } from './cssScan';
import { CSS_WIDE_KEYWORDS, isDeclarationHonored, READ_PROPERTIES } from '../properties/properties';
import { DECORATION_RESETS } from '../properties/textDecoration';
import { longhandsOf } from '../cascade/shorthands';

/** Options for evaluating a `@supports` condition. */
export interface SupportsOptions {
  /** Answers `selector(…)`, handed one complex selector, never a list; without it every selector test is false. */
  readonly selector?: (selector: string) => boolean;
}

/**
 * Whether a `@supports` condition holds. `selector()` defers to
 * `opts.selector`; any other function and any unrecognized parenthesized
 * content is false, as is a `selector()` of a list, so `not` of one is true. A malformed condition is false.
 */
export function evaluateSupports(condition: string, opts: SupportsOptions = {}): boolean {
  try {
    return evaluateCondition(condition, {
      paren: isHonoredDeclaration,
      fn: (name, args) => name === 'selector' && splitTopLevel(args, ',').length === 1 && (opts.selector?.(selectorText(args)) ?? false),
    }) === true;
  } catch (e) {
    if (e instanceof ConditionSyntaxError) return false;
    throw e;
  }
}

/** A shorthand's longhand this parser does not read, at the value the shorthand resets it to when left out. */
const UNREAD_RESETS: ReadonlyMap<string, string> = new Map([
  ['font-stretch', 'normal'], ['line-height', 'normal'], ...Object.entries(DECORATION_RESETS),
]);

/** Whether a longhand `prop` this parser does not read is only reset, to its initial value or by a CSS-wide keyword. */
function onlyResets(prop: string, value: string): boolean {
  const reset = UNREAD_RESETS.get(prop);
  const word = value.trim().toLowerCase();
  return reset !== undefined && !hasOwnKey(READ_PROPERTIES, prop) && (word === reset || CSS_WIDE_KEYWORDS.has(word));
}

/**
 * Whether `text` is exactly one declaration the cascade would apply: every longhand it sets honored, apart from one
 * this parser does not read that a shorthand {@link onlyResets}.
 */
function isHonoredDeclaration(text: string): boolean {
  if (splitTopLevel(text, ';').length !== 1) return false;
  const d = parseDeclaration(stripComments(text));
  if (!d) return false;
  const longhands = longhandsOf(d.prop, d.value);
  // A CSS-wide keyword is honored on every property, read or not.
  if (d.prop === 'all') return longhands !== null;
  return longhands !== null && longhands.every(([prop, value]) => isDeclarationHonored(prop, value) || isAnimationLonghandRead(prop, value)
    || isContainerLonghandRead(prop, value) || (prop !== d.prop && onlyResets(prop, value)));
}
