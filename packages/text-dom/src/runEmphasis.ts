/**
 * An element's emphasis: its weight, slant, decoration lines, and script. Each property has one value, the element's
 * own declaration or else its tag's default, and that value is resolved against the element it is in.
 */

import { getOwn } from '@weasel-js/registry';
import { isSvgElement, ownCss } from './ownCss';
import type { StyleState } from './runStyle';

/** A run's `bold` beside its own `fontWeight`, which wins the CSS `font-weight` but must not lose the flag. */
export const BOLD_ATTR = 'data-bold';

/** A run's `script`, whose CSS is its preset's size and rise rather than a `vertical-align` keyword. */
export const SCRIPT_ATTR = 'data-script';

/** The script a run without its own takes from its node, for a paste of the run's markup elsewhere. */
export const INHERITED_SCRIPT_ATTR = 'data-inherited-script';

const WEIGHT_ATTR = 'data-font-weight';

type EmphasisProperty = 'font-weight' | 'font-style' | 'text-decoration-line' | 'vertical-align';

const forTags = (names: string, value: string): Record<string, string> =>
  Object.fromEntries(names.split(' ').map((name) => [name, value]));

/** What browsers declare for these properties by tag. */
const TAG_DEFAULTS: Readonly<Record<EmphasisProperty, Readonly<Record<string, string>>>> = {
  'font-weight': { ...forTags('B STRONG', 'bolder'), ...forTags('TH H1 H2 H3 H4 H5 H6', 'bold') },
  'font-style': forTags('ADDRESS CITE DFN EM I VAR', 'italic'),
  'text-decoration-line': { ...forTags('U INS', 'underline'), ...forTags('DEL S STRIKE', 'line-through') },
  'vertical-align': { SUP: 'super', SUB: 'sub' },
};

/** The value `el` gives `property`: its own, or its tag's default where it has none or reverts to it, or `unset`. */
function cascaded(el: Element, property: EmphasisProperty): string {
  // SVG's presentation attribute for the lines is the shorthand.
  const own = ownCss(el, property)
    || (property === 'text-decoration-line' && isSvgElement(el) ? ownCss(el, 'text-decoration') : '');
  if (own !== '' && own !== 'revert' && own !== 'revert-layer') return own;
  return getOwn(TAG_DEFAULTS[property], el.tagName) ?? 'unset';
}

/** The weight `bolder` or `lighter` gives under `base`, as CSS Fonts sets it. */
function relativeWeight(keyword: 'bolder' | 'lighter', base: number): number {
  if (keyword === 'bolder') return base < 350 ? 400 : base < 550 ? 700 : Math.max(base, 900);
  return base < 100 ? base : base < 550 ? 100 : base < 750 ? 400 : 700;
}

function readWeight(el: Element, parent: StyleState): Pick<StyleState, 'bold' | 'fontWeight'> {
  const held = Number(el.getAttribute(WEIGHT_ATTR) ?? NaN);
  if (Number.isFinite(held) && held > 0) return { bold: el.hasAttribute(BOLD_ATTR), fontWeight: held };
  const value = cascaded(el, 'font-weight');
  const weight = value === 'initial' || value === 'normal' ? 400
    : value === 'bold' ? 700
    : value === 'bolder' || value === 'lighter' ? relativeWeight(value, parent.fontWeight ?? (parent.bold ? 700 : 400))
    : Number(value);
  if (!(weight > 0)) return { bold: parent.bold, fontWeight: parent.fontWeight };
  // 700 and 400 are the bold flag on and off, which is what pasted markup means by them. A run's own weight is written
  // with an attribute beside the CSS, so a stored 400 or 700 comes back as the weight it was.
  return { bold: weight === 700, fontWeight: weight === 700 || weight === 400 ? undefined : weight };
}

function readItalic(el: Element, parent: StyleState): boolean | undefined {
  const value = cascaded(el, 'font-style');
  // Oblique is a slant too, and italic is the run model's one spelling of it.
  if (value === 'italic' || value.startsWith('oblique')) return true;
  return value === 'normal' || value === 'initial' ? false : parent.italic;
}

/** The lines `el` itself draws, whatever an ancestor does. */
function ownLines(el: Element): string {
  const value = cascaded(el, 'text-decoration-line');
  if (value !== 'inherit') return value;
  return el.parentElement ? ownLines(el.parentElement) : 'none';
}

function readScript(el: Element, parent: StyleState): StyleState['script'] {
  const held = el.getAttribute(SCRIPT_ATTR);
  if (held === 'super' || held === 'sub') return held;
  const value = cascaded(el, 'vertical-align');
  // Any other alignment is from the raised or lowered baseline of the element it is in.
  return value === 'super' || value === 'sub' ? value : parent.script;
}

/** The script copied overlay markup says its run took from its node. `emphasisOf` leaves it out, since reading an open
 *  edit back must not turn it into the run's own. */
export function inheritedScriptOf(el: Element): StyleState['script'] {
  const script = el.getAttribute(INHERITED_SCRIPT_ATTR);
  return script === 'super' || script === 'sub' ? script : undefined;
}

/** The emphasis `el` has inside an element with the style `parent`. */
export function emphasisOf(
  el: Element, parent: StyleState,
): Pick<StyleState, 'bold' | 'fontWeight' | 'italic' | 'underline' | 'strikethrough' | 'overline' | 'script'> {
  // Decoration does not inherit, it propagates: a descendant cannot cancel what an ancestor drew.
  const lines = ownLines(el);
  return {
    ...readWeight(el, parent),
    italic: readItalic(el, parent),
    underline: parent.underline || lines.includes('underline'),
    strikethrough: parent.strikethrough || lines.includes('line-through'),
    overline: parent.overline || lines.includes('overline'),
    script: readScript(el, parent),
  };
}
