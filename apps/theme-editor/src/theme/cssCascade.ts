import { cssUnescape } from '@weasel-js/registry';
import { cssTokens, splitTopLevel, stripComments } from '@weasel-js/svg';
import type { Block } from './cssBlocks';
import { flowOf, HORIZONTAL_LTR, physicalLonghand, type Flow } from './cssFlow';
import { compareMatch, matching, pseudosIn, type Match } from './cssMatch';

const IMPORTANT = /!\s*important\s*$/i;

/** One declaration as written: its property, its value without `!important`, and whether it had one. */
export interface Declaration {
  readonly prop: string;
  readonly value: string;
  readonly important: boolean;
  /** Source order across every block, the style attribute last. */
  readonly order: number;
}

/** `cssText`'s declarations, numbered in order from `firstOrder`. A custom property's name is unescaped, so `--gr\f6 ße` and
 *  `--größe` are one property, as the `var()`s that read it name it. */
export function declarationsOf(cssText: string, firstOrder: number): Declaration[] {
  return splitTopLevel(cssText, ';')
    .flatMap((part) => {
      const colon = part.indexOf(':');
      if (colon < 0) return [];
      const value = part.slice(colon + 1);
      const important = IMPORTANT.test(value);
      const written = part.slice(0, colon).trim();
      const prop = written.startsWith('--') ? cssUnescape(written) : written;
      return [{ prop, value: important ? value.replace(IMPORTANT, '') : value, important }];
    })
    .map((d, i) => ({ ...d, order: firstOrder + i }));
}

/** A declaration in force on one element, and how it got there. */
export interface Winner {
  readonly declaration: Declaration;
  /** Null for the style attribute, which outranks every selector, and for a presentation attribute. */
  readonly match: Match | null;
  /** An SVG presentation attribute, which ranks below every stylesheet declaration known to apply. */
  readonly presentation?: boolean;
  /** The layer's rank for normal declarations; the style attribute's is unused. */
  readonly layerRank: number;
  readonly tentative: boolean;
}

/**
 * Whether `a` beats `b` in the cascade: a declaration known to apply beats a tentative one; then anything beats an SVG
 * presentation attribute; then importance; then the style attribute; then the layer, unlayered winning for normal
 * declarations and the order reversed for important ones; then specificity and scope proximity; then source order.
 */
export function beats(a: Winner, b: Winner): boolean {
  if (a.tentative !== b.tentative) return !a.tentative;
  if (Boolean(a.presentation) !== Boolean(b.presentation)) return !a.presentation;
  if (a.declaration.important !== b.declaration.important) return a.declaration.important;
  if ((a.match === null) !== (b.match === null)) return a.match === null;
  if (a.match !== null && b.match !== null) {
    if (a.layerRank !== b.layerRank) return a.declaration.important ? a.layerRank < b.layerRank : a.layerRank > b.layerRank;
    const by = compareMatch(a.match, b.match);
    if (by !== 0) return by > 0;
  }
  return a.declaration.order > b.declaration.order;
}

/** Whether a value holds a substitution (`var()`, `env()`, `attr()`), which a browser accepts for any property when it
 *  parses the declaration and checks only once it substitutes. */
const substitutes = (value: string): boolean => {
  for (const t of cssTokens(value)) if (t.kind === 'function' && /^(?:var|env|attr)$/i.test(t.value)) return true;
  return false;
};

/** What `all` sets: every longhand but the custom properties, `direction` and `unicode-bidi`. */
const NOT_IN_ALL = new Set(['direction', 'unicode-bidi']);

/** Gives the longhands a declaration sets on an element laid out in a flow. */
export type Longhands = (prop: string, value: string, flow?: Flow) => readonly string[];

/**
 * The longhands a declaration sets, as the browser expands it, keyed as they compete on an element laid out in `flow`: a
 * scratch element's style is given the declaration and lists what it holds, a lone `all` standing for every longhand it
 * resets, and each flow-relative longhand is mapped to the physical one it sets there. Listing nothing, a custom property,
 * or a value holding a substitution (which this engine may not expand), sets the property itself; any other value is one
 * the browser refuses, and sets nothing.
 */
export function longhandExpander(doc: Document): Longhands {
  const scratch = doc.createElement('div').style;
  const cache = new Map<string, readonly string[]>();
  const physical = new Map<string, readonly string[]>();
  let every: readonly string[] | null = null;
  /** Every longhand `all` resets, as a computed style enumerates them. */
  const allLonghands = (): readonly string[] => {
    if (every) return every;
    const computed = doc.defaultView?.getComputedStyle?.(doc.documentElement);
    const names = computed ? Array.from({ length: computed.length }, (_, i) => computed.item(i)) : [];
    return (every = names.filter((p) => p !== '' && !p.startsWith('--') && !NOT_IN_ALL.has(p)));
  };
  const expand = (prop: string, value: string): readonly string[] => {
    if (prop.startsWith('--')) return [prop];
    const key = `${prop}:${value}`;
    const held = cache.get(key);
    if (held) return held;
    scratch.cssText = '';
    try {
      scratch.setProperty(prop, value.trim());
    } catch {
      // An engine that throws on a value it cannot parse lists nothing.
    }
    const listed = Array.from({ length: scratch.length }, (_, i) => scratch.item(i)).filter((p) => p !== '');
    const out = listed.length === 1 && listed[0] === 'all' ? allLonghands() : listed.length > 0 ? listed : substitutes(value) ? [prop.toLowerCase()] : [];
    cache.set(key, out);
    return out;
  };
  return (prop, value, flow = HORIZONTAL_LTR) => {
    const key = `${flow.writingMode} ${flow.direction}\n${prop}:${value}`;
    const held = physical.get(key);
    if (held) return held;
    const out = [...new Set(expand(prop, value).map((p) => physicalLonghand(p, flow)))];
    physical.set(key, out);
    return out;
  };
}

/** What wins each longhand on one element (or pseudo-element), keyed by longhand. */
export type Cascade = Map<string, Winner>;

function put(into: Cascade, declarations: readonly Declaration[], longhands: Longhands, flow: Flow, rank: Omit<Winner, 'declaration'>) {
  for (const declaration of declarations) {
    const next: Winner = { declaration, ...rank };
    for (const longhand of longhands(declaration.prop, declaration.value, flow)) {
      const was = into.get(longhand);
      if (!was || beats(next, was)) into.set(longhand, next);
    }
  }
}

/** Each block read into declarations once, in source order. */
export interface ReadBlock {
  readonly block: Block;
  readonly declarations: readonly Declaration[];
}

/** Each block's declarations, numbered across all of them in source order, and the number after the last. */
export function readBlocks(blocks: readonly Block[]): { readonly read: readonly ReadBlock[]; readonly nextOrder: number } {
  let order = 0;
  const read = blocks.map((block) => {
    const declarations = declarationsOf(block.cssText, order);
    order += declarations.length;
    return { block, declarations };
  });
  return { read, nextOrder: order };
}

const SVG_NS = 'http://www.w3.org/2000/svg';

/** The properties SVG 2 lets any element set by a presentation attribute of the same name. */
const PRESENTATION = new Set([
  'alignment-baseline', 'baseline-shift', 'clip-path', 'clip-rule', 'color', 'color-interpolation', 'color-interpolation-filters',
  'cursor', 'direction', 'display', 'dominant-baseline', 'fill', 'fill-opacity', 'fill-rule', 'filter', 'flood-color',
  'flood-opacity', 'font-family', 'font-size', 'font-size-adjust', 'font-stretch', 'font-style', 'font-variant', 'font-weight',
  'image-rendering', 'letter-spacing', 'lighting-color', 'marker-end', 'marker-mid', 'marker-start', 'mask', 'mask-type',
  'opacity', 'overflow', 'paint-order', 'pointer-events', 'shape-rendering', 'stop-color', 'stop-opacity', 'stroke',
  'stroke-dasharray', 'stroke-dashoffset', 'stroke-linecap', 'stroke-linejoin', 'stroke-miterlimit', 'stroke-opacity',
  'stroke-width', 'text-anchor', 'text-decoration', 'text-overflow', 'text-rendering', 'transform', 'transform-origin',
  'unicode-bidi', 'vector-effect', 'visibility', 'white-space', 'word-spacing', 'writing-mode',
]);

/** The geometry properties SVG 2 makes presentation attributes only on the elements that take them. */
const BOXED = ['rect', 'image', 'foreignObject', 'svg', 'use'];
const GEOMETRY: ReadonlyMap<string, ReadonlySet<string>> = new Map([
  ['cx', new Set(['circle', 'ellipse'])],
  ['cy', new Set(['circle', 'ellipse'])],
  ['r', new Set(['circle'])],
  ['rx', new Set(['rect', 'ellipse'])],
  ['ry', new Set(['rect', 'ellipse'])],
  ['x', new Set(BOXED)],
  ['y', new Set(BOXED)],
  ['width', new Set(BOXED)],
  ['height', new Set(BOXED)],
  ['d', new Set(['path'])],
]);

/** An SVG element's presentation attributes as declarations, numbered from `firstOrder`; none for any other element, nor
 *  one that writes `!important`, which an attribute cannot carry. */
function presentationOf(el: Element, firstOrder: number): Declaration[] {
  if (el.namespaceURI !== SVG_NS) return [];
  const out: Declaration[] = [];
  for (const { name, value, namespaceURI } of Array.from(el.attributes)) {
    if (namespaceURI !== null || IMPORTANT.test(value)) continue;
    if (!PRESENTATION.has(name) && !GEOMETRY.get(name)?.has(el.localName)) continue;
    out.push({ prop: name, value, important: false, order: firstOrder + out.length });
  }
  return out;
}

/** The cascade of `el`, or of its `pseudo` element, over `read` and, for the element itself, its style attribute and, on an
 *  SVG element, its presentation attributes. */
export function cascadeAt(
  el: Element,
  pseudo: string | null,
  read: readonly ReadBlock[],
  layerRanks: ReadonlyMap<string, number>,
  longhands: Longhands,
  inlineOrder: number,
): Cascade {
  const out: Cascade = new Map();
  // A pseudo-element lays out in the flow it inherits from its element.
  const flow = flowOf(el);
  for (const { block, declarations } of read) {
    if (pseudo !== null && !pseudosIn(block.target.selector).has(pseudo)) continue;
    const match = matching(el, block.target, pseudo);
    if (match === null) continue;
    put(out, declarations, longhands, flow, { match, layerRank: layerRanks.get(block.layer) ?? 0, tentative: block.tentative });
  }
  // The attribute as written, not `el.style`, which loses the text of a `var()` shorthand a later longhand partly overrides;
  // so its comments are dropped here, and a declaration the browser refuses sets nothing in `longhands`.
  if (pseudo === null) {
    const presentation = presentationOf(el, inlineOrder);
    put(out, presentation, longhands, flow, { match: null, layerRank: 0, tentative: false, presentation: true });
    const inline = declarationsOf(stripComments(el.getAttribute('style') ?? ''), inlineOrder + presentation.length);
    put(out, inline, longhands, flow, { match: null, layerRank: 0, tentative: false });
  }
  return out;
}

