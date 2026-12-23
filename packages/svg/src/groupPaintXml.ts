/**
 * Writing a group's `fill` and `stroke` on its `<g>`, where SVG's cascade
 * carries each property down on its own: a child that inherits a paint has to
 * leave out every attribute of it, and one that does not has to state every
 * attribute a group above it set, or it picks the group's up.
 */
import { dashPattern } from '@weasel-js/core';
import { hasOwnKey, lossesOf } from '@weasel-js/registry';
import { GROUP_STROKE_COVERAGE } from './coverage';

import type { PaintServerRegistry } from './paintServers';
import { paintAttrs, strokeAttrsFor, type Warn } from './strokeAttrs';
import type { SvgGroupNode, SvgInherits } from './types';

/** SVG's initial value of each attribute a group can set. */
const INITIAL = {
  'fill': '#000000', 'fill-opacity': '1', 'stroke': 'none', 'stroke-width': '1', 'stroke-opacity': '1',
  'stroke-linecap': 'butt', 'stroke-linejoin': 'miter', 'stroke-dasharray': 'none', 'stroke-dashoffset': '0',
  'stroke-miterlimit': '4', 'marker-start': 'none', 'marker-mid': 'none', 'marker-end': 'none',
} as const;

type PaintAttr = keyof typeof INITIAL;

const FILL_ATTRS: readonly PaintAttr[] = ['fill', 'fill-opacity'];
const STROKE_ATTRS: readonly PaintAttr[] = [
  'stroke', 'stroke-width', 'stroke-opacity', 'stroke-linecap', 'stroke-linejoin', 'stroke-dasharray',
  'stroke-dashoffset', 'stroke-miterlimit', 'marker-start', 'marker-mid', 'marker-end',
];

/** The paint attributes `node` writes on its `<g>`: those it holds and does
 *  not take from a group above, and, of a paint it holds, each attribute
 *  `painted` names that it does not state, at its initial value. */
export function groupPaintAttrs(
  node: SvgGroupNode, registry: PaintServerRegistry, warn: Warn, painted: ReadonlySet<string> = new Set(),
): string[] {
  const out: string[] = [];
  const own = (attrs: string[], family: readonly PaintAttr[]): void => {
    const has = new Set(attrNames(attrs));
    out.push(...attrs, ...family.filter((n) => painted.has(n) && !has.has(n)).map((n) => `${n}="${INITIAL[n]}"`));
  };
  if (node.fill && !node.inherits?.fill) own(paintAttrs(node.fill, 'fill', registry), FILL_ATTRS);
  if (node.stroke && !node.inherits?.stroke) {
    for (const { lost } of lossesOf(GROUP_STROKE_COVERAGE, node.stroke)) warn(lost);
    const attrs = strokeAttrsFor(node.stroke, registry, warn);
    // A non-finite dash inherits as the native attribute does, so one is stated for what is below to reset.
    if (node.stroke.dash && dashPattern(node.stroke.dash) === 'non-finite') attrs.push(`stroke-dasharray="${INITIAL['stroke-dasharray']}"`);
    own(attrs, STROKE_ATTRS);
  }
  return out;
}

/** The attribute names in `attrs`, each written `name="value"`. */
export function attrNames(attrs: readonly string[]): string[] {
  return attrs.map((a) => a.slice(0, a.indexOf('=')));
}

const START_TAG = /<(path|text)\b((?:[^>"]|"[^"]*")*?)(\/?)>/g;
const ATTR = /\s([\w:-]+)="[^"]*"/g;

/**
 * A leaf's markup fitted to the attributes `painted` names, which groups
 * above it set: on its first element, those of a paint it `inherits` are
 * dropped; on every `<path>` and `<text>`, those of a paint it does not are
 * stated at their initial value where it says nothing.
 */
export function fitLeafXml(xml: string, inherits: SvgInherits | undefined, painted: ReadonlySet<string>): string {
  if (painted.size === 0 && !inherits) return xml;
  const dropped = new Set<string>([...(inherits?.fill ? FILL_ATTRS : []), ...(inherits?.stroke ? STROKE_ATTRS : [])]);
  let first = true;
  return xml.replace(START_TAG, (_tag, name: string, body: string, close: string) => {
    let attrs = body;
    if (first) attrs = attrs.replace(ATTR, (whole, n: string) => (dropped.has(n) ? '' : whole));
    first = false;
    const has = new Set([...attrs.matchAll(ATTR)].map((m) => m[1]));
    const resets = [...painted].filter((n): n is PaintAttr => !has.has(n) && !dropped.has(n) && hasOwnKey(INITIAL, n));
    return `<${name}${attrs}${resets.map((n) => ` ${n}="${INITIAL[n]}"`).join('')}${close}>`;
  });
}
