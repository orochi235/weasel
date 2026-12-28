/**
 * Writing a group's `fill` and `stroke` on its `<g>`, where SVG's cascade
 * carries each property down on its own: a child that inherits a paint has to
 * leave out every attribute of it, and one that does not has to state every
 * attribute a group above it set, or it picks the group's up.
 */
import { dashPattern } from '@weasel-js/core';
import { hasMarker } from '@weasel-js/paint';
import { hasOwnKey, lossesOf } from '@weasel-js/registry';
import { GROUP_STROKE_COVERAGE } from '../write/coverage';

import type { PaintServerRegistry } from './paintServers';
import { paintAttrs, strokeAttrsFor, type Warn } from '../write/strokeAttrs';
import { isStrokeGroupXml, strokeGroupXml } from '../stroke/strokeOutlineSvg';
import type { SvgGroupNode, SvgInherits } from '../types';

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

/** The attributes `names` lists that `written` does not state, each at SVG's initial value, so none is inherited. */
export function resetAttrs(names: Iterable<string>, written: readonly string[]): string[] {
  const has = new Set(attrNames(written));
  return [...names].filter((n): n is PaintAttr => !has.has(n) && hasOwnKey(INITIAL, n)).map((n) => `${n}="${INITIAL[n]}"`);
}

/** The paint attributes `node` writes on its `<g>`: those it holds and does
 *  not take from a group above, and, of a paint it holds, each attribute
 *  `painted` names that it does not state, at its initial value. */
export function groupPaintAttrs(
  node: SvgGroupNode, registry: PaintServerRegistry, warn: Warn, painted: ReadonlySet<string> = new Set(),
): string[] {
  const out: string[] = [];
  const own = (attrs: string[], family: readonly PaintAttr[]): void => {
    out.push(...attrs, ...resetAttrs(family.filter((n) => painted.has(n)), attrs));
  };
  if (node.fill && !node.inherits?.fill) own(paintAttrs(node.fill, 'fill', registry), FILL_ATTRS);
  if (node.stroke && !node.inherits?.stroke) {
    for (const { lost } of lossesOf(GROUP_STROKE_COVERAGE, node.stroke)) warn(lost);
    const drawsNone = node.stroke.paint.kind === 'none' && !hasMarker(node.stroke);
    const attrs = drawsNone ? ['stroke="none"'] : strokeAttrsFor(node.stroke, registry, warn);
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

/** Every element a leaf paints with; a `<rect>` is a mask's. */
const START_TAG = /<(path|text|rect)\b((?:[^>"]|"[^"]*")*?)(\/?)>/g;
const LEAF_TAG = /<(path|text|rect|tspan)\b((?:[^>"]|"[^"]*")*?)(\/?)>/g;
const ATTR = /\s([\w:-]+)="[^"]*"/g;

/**
 * A leaf's markup fitted to the attributes `painted` names, which groups
 * above it set: on its first element, those of a paint it `inherits` are
 * dropped, but for those `own` names; on every element, those of a paint it does not inherit, or one the
 * element itself states (an outlined stroke drawn as a fill states its own),
 * are stated at their initial value where it says nothing. A `<tspan>` stating neither takes its text's paint,
 * so only what it states itself is filled out.
 */
export function fitLeafXml(xml: string, inherits: SvgInherits | undefined, painted: ReadonlySet<string>, own: readonly string[] = []): string {
  if (painted.size === 0 && !inherits) return xml;
  const dropped = new Set<string>([...(inherits?.fill ? FILL_ATTRS : []), ...(inherits?.stroke ? STROKE_ATTRS.filter((n) => !own.includes(n)) : [])]);
  let first = true;
  return xml.replace(LEAF_TAG, (_tag, name: string, body: string, close: string) => {
    let attrs = body;
    if (first) attrs = attrs.replace(ATTR, (whole, n: string) => (dropped.has(n) ? '' : whole));
    first = false;
    const has = new Set([...attrs.matchAll(ATTR)].map((m) => m[1]));
    // An element stating a paint's color paints it itself, so takes none of the rest of that paint from above.
    const paintsItself = (n: PaintAttr): boolean => (FILL_ATTRS.includes(n) ? has.has('fill') : has.has('stroke'));
    const resets = [...painted].filter((n): n is PaintAttr => hasOwnKey(INITIAL, n) && !has.has(n) && (paintsItself(n as PaintAttr) || (name !== 'tspan' && !dropped.has(n))));
    return `<${name}${attrs}${resets.map((n) => ` ${n}="${INITIAL[n]}"`).join('')}${close}>`;
  });
}

const FILL_RESETS = { 'fill-opacity': '1', 'fill-rule': 'nonzero' } as const;

/**
 * A path and the elements that draw its stroke after it, as one group its id can name: `xml` in a stroke group, or
 * the one it is in already, with the path's fill moved onto the group, so a fill given to the id still paints the
 * path. What draws the stroke states a fill of its own whole, so none of that reaches it.
 */
export function namedStrokeGroupXml(xml: string): string {
  let fill = '';
  let first = true;
  const body = (isStrokeGroupXml(xml) ? xml : strokeGroupXml(null, xml)).replace(START_TAG, (tag, name: string, attrs: string, close: string) => {
    if (first) {
      first = false;
      const rest = attrs.replace(ATTR, (whole, n: string) => {
        if (n !== 'fill' && !hasOwnKey(FILL_RESETS, n)) return whole;
        fill += whole;
        return '';
      });
      return `<${name}${rest}${close}>`;
    }
    const written = [...attrs.matchAll(ATTR)];
    if (!written.some(([whole, n]) => n === 'fill' && whole !== ' fill="none"')) return tag;
    const has = new Set(written.map((m) => m[1]));
    return `<${name}${attrs}${Object.entries(FILL_RESETS).filter(([n]) => !has.has(n)).map(([n, v]) => ` ${n}="${v}"`).join('')}${close}>`;
  });
  return body.replace(/^<g/, (open) => open + fill);
}
