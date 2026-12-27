import type { StyleSample } from './captureBaseline';

/** Marks an element a story capture restated by hand, which takes no rule of the document's. */
export const FLAT = 'data-fg-flat';

const CONTENT = ({ content }: CSSStyleDeclaration) => !['', 'none', 'normal'].includes(content ?? '');
/** A block container, the one box that has a first line and a first letter to style. */
const LINES = /^(?:block|inline-block|flow-root|table-cell|table-caption)$|\bflow-root\b|\blist-item\b/;

/** A pseudo-element that can paint in a picture, where nothing is hovered, focused, or selected. */
export interface FlatPseudo {
  name: `::${string}`;
  /**
   * What one no rule styles computes as: a bare inline box in the element, or this same part of a bare element of its
   * kind, which the user agent styles itself.
   */
  bare: 'box' | 'part';
  /** What a bare element needs besides to have this part. */
  needs?: readonly (readonly [string, string])[];
  /** Whether `el`, computing `live`, can have one. */
  on: (el: Element, live: StyleSample) => boolean;
  /** Whether one computing `shown` paints anything. Default always. */
  paints?: (shown: CSSStyleDeclaration) => boolean;
}

const onLines = (_: Element, live: StyleSample) => LINES.test(live.get('display') ?? '');

/** Each pseudo-element a restated element's copy has restated too. `getComputedStyle` answers for every one here. */
export const FLAT_PSEUDOS: readonly FlatPseudo[] = [
  { name: '::before', bare: 'box', on: () => true, paints: CONTENT },
  { name: '::after', bare: 'box', on: () => true, paints: CONTENT },
  { name: '::marker', bare: 'box', on: (_, live) => (live.get('display') ?? '').split(' ').includes('list-item') },
  { name: '::first-line', bare: 'box', on: onLines },
  { name: '::first-letter', bare: 'box', on: onLines },
  {
    name: '::placeholder',
    bare: 'part',
    needs: [['placeholder', '-']],
    on: (el) => /^(?:input|textarea)$/.test(el.localName) && el.matches(':placeholder-shown'),
  },
  { name: '::file-selector-button', bare: 'part', on: (el) => el.localName === 'input' && (el as HTMLInputElement).type === 'file' },
  { name: '::details-content', bare: 'part', on: (el) => el.localName === 'details' },
];

/**
 * Cuts a restated element, and its pseudo-elements, off from every author rule, so what it computes is its inline
 * style over the user agent's defaults and what it inherits. The inline declarations are `!important`, which beats this.
 * `all` leaves out `direction` and `unicode-bidi`. A rule for each, since one name a browser does not know drops its rule.
 */
export const FLAT_LAYER = 'fg-capture-restate';
export const FLAT_CSS = ['', ...FLAT_PSEUDOS.map(({ name }) => name)]
  .map((pseudo) => `[${FLAT}]${pseudo}{all:revert !important;direction:revert !important;unicode-bidi:revert !important}`)
  .join('');
