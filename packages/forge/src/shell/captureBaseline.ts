import { FLAT, FLAT_CSS, FLAT_LAYER } from './captureFlat';

/** Inlined, these would start over in the picture rather than hold the live frame the computed values are of. */
export const MOTION = /^(animation|transition)(?:-|$)/;

/** Draws nothing: Chrome's window-drag region. */
const UNDRAWN = new Set(['app-region', '-webkit-app-region']);

/** A flow-relative name for a property the computed style also lists by its side, which it would override if written too. */
const FLOW_RELATIVE = /(?:^|-)(?:inline|block)(?:-|$)|-(?:start|end)-(?:start|end)-/;

/**
 * Layout's used values, which a rendered box reports and the unrendered baseline doesn't; each changes the picture only
 * under the property named, so it is written only when that one is.
 */
const ORIGIN_OF = new Map([
  ['transform-origin', ['transform', 'translate', 'rotate', 'scale']],
  ['perspective-origin', ['perspective']],
]);

/** Colors a shape can take from `color`, which one drawn by a `<use>` takes from there rather than from where it is defined. */
export const SHAPE_COLORS = new Set(['fill', 'stroke', 'stop-color', 'flood-color', 'lighting-color']);

/**
 * A computed size as one to write that lays out the same. Layout holds a size in 64ths of a pixel, rounding down, and a
 * style prints six digits, so `30.5781px`, read from 30.578125, would lay out a 64th short: the next printable size up
 * does not.
 */
export function laidOutPx(value: string): string {
  const whole = /^(\d+)\.\d+px$/.exec(value)?.[1];
  if (whole === undefined) return value;
  const px = parseFloat(value);
  const held = Math.round(px * 64) / 64;
  const digits = 6 - (whole === '0' ? 0 : whole.length);
  const unit = 10 ** -digits;
  return held > px && held - px <= 0.51 * unit ? `${(px + unit).toFixed(digits)}px` : value;
}

/** A computed style copied out of the live document: each property it lists, by name. */
export type StyleSample = ReadonlyMap<string, string>;

/** An element as the user agent's own stylesheet sees it: its name, and the attributes that sheet selects on. */
export interface BareElement {
  localName: string;
  namespaceURI: string | null;
  attributes: readonly (readonly [string, string])[];
}

/** The attributes browsers' own stylesheets select on, and the one that sets `direction`. */
const UA_ATTRIBUTES = ['contenteditable', 'controls', 'dir', 'draggable', 'hidden', 'inert', 'lang', 'multiple', 'open', 'popover', 'size', 'type'];

/** The bare element `el` stands over, without what an author's rules, its own inline style, or its content give it. */
export function bareOf(el: Element): BareElement {
  const attributes = UA_ATTRIBUTES.flatMap((name): [string, string][] => {
    const value = el.getAttribute(name);
    return value === null ? [] : [[name, value]];
  });
  if (el.hasAttribute('href')) attributes.push(['href', '']);
  // A fieldset disables the controls in it, which the user agent draws as it does their own `disabled`.
  if (el.matches(':disabled')) attributes.push(['disabled', '']);
  // A custom element's own tag would run its constructor; any undefined name computes as it does.
  const localName = el.localName.includes('-') ? 'x-fg-bare' : el.localName;
  return { localName, namespaceURI: el.namespaceURI, attributes };
}

/** Properties a browser's stylesheet sets by where an element of the tag sits, so no element made on its own can answer for them. */
const LIST = new Set(['list-style-type', 'margin-top', 'margin-bottom']);
const CELL = new Set(['padding-top', 'padding-right', 'padding-bottom', 'padding-left']);
const BY_PLACE = new Map([
  ['ul', LIST],
  ['ol', LIST],
  ['menu', LIST],
  ['dir', LIST],
  ['td', CELL],
  ['th', CELL],
  ['summary', new Set(['display'])],
]);

/**
 * Compares live elements with what a restated one computes with nothing written on it, which takes unrendered elements
 * in the live document to ask. Their being there can change which rules match (`:nth-child`, `~`, `:has()`), so every
 * live style is read first: `sample` and `compare` throw once `settle` has put the elements in.
 */
export interface Baselines {
  /** `el`'s live computed style, or its pseudo-element's. */
  sample(el: Element, pseudo?: string): StyleSample;
  /** Has `settle` call `answer` with what `element` computes under `parent` with nothing written on it. */
  compare(parent: Element, element: BareElement, answer: (bare: StyleSample) => void): void;
  /** Has `settle` call `answer` with what `pseudo` computes on `element`, a bare one computing what `el` does itself. */
  comparePart(el: Element, element: BareElement, pseudo: string, answer: (bare: StyleSample) => void): void;
  /** Puts the bare elements in, answers every comparison in order, and takes them out again. */
  settle(): void;
}

/**
 * `computed`, copied out. A color that is `color`'s own value is written as following it, as a `::first-letter` needs,
 * which takes `color` but not `-webkit-text-fill-color`; a child whose own `color` differs is seen to differ.
 */
function sampleOf(computed: CSSStyleDeclaration): StyleSample {
  const color = computed.getPropertyValue('color');
  return new Map(
    Array.from(computed, (name) => {
      const value = computed.getPropertyValue(name);
      return [name, value === color && name.endsWith('-color') && !SHAPE_COLORS.has(name) ? 'currentcolor' : value];
    }),
  );
}

/** Somewhere unrendered in `doc` to compute styles in, which no rule of the document's reaches. */
function hiddenRoot(doc: Document): { root: ShadowRoot; remove: () => void } {
  const host = doc.createElement('div');
  host.style.setProperty('display', 'none', 'important');
  const root = host.attachShadow({ mode: 'open' });
  const sheet = doc.createElement('style');
  sheet.textContent = `@layer ${FLAT_LAYER}{${FLAT_CSS}}`;
  root.append(sheet);
  doc.documentElement.append(host);
  return { root, remove: () => host.remove() };
}

export function createBaselines(doc: Document): Baselines {
  const samples = new Map<Element, Map<string, StyleSample>>();
  const asked: { read: (bare: BareReader) => StyleSample; answer: (bare: StyleSample) => void }[] = [];
  let settled = false;
  const sample = (el: Element, pseudo = '') => {
    if (settled) throw new Error('[forge] a live style was read after the capture settled');
    const held = samples.get(el) ?? new Map<string, StyleSample>();
    samples.set(el, held);
    const read = held.get(pseudo) ?? sampleOf(getComputedStyle(el, pseudo || null));
    held.set(pseudo, read);
    return read;
  };
  return {
    sample,
    compare(parent, element, answer) {
      const live = sample(parent);
      asked.push({ read: (bare) => bare.under(live, element), answer });
    },
    comparePart(el, element, pseudo, answer) {
      const live = sample(el);
      asked.push({ read: (bare) => bare.partOf(live, element, pseudo), answer });
    },
    settle() {
      settled = true;
      if (asked.length === 0) return;
      const { root, remove } = hiddenRoot(doc);
      const bare = bareElements(doc, root);
      try {
        for (const { read, answer } of asked) answer(read(bare));
      } finally {
        remove();
      }
    },
  };
}

interface BareReader {
  /** What `element` computes under one computing `parent`, made once for each parent, name, and attributes. */
  under(parent: StyleSample, element: BareElement): StyleSample;
  /** What `pseudo` computes on `element` computing `live`. */
  partOf(live: StyleSample, element: BareElement, pseudo: string): StyleSample;
}

function bareElements(doc: Document, root: ShadowRoot): BareReader {
  const make = ({ localName, namespaceURI, attributes }: BareElement) => {
    const made = doc.createElementNS(namespaceURI, localName);
    for (const [name, value] of attributes) made.setAttribute(name, value);
    return made;
  };
  const wear = (el: HTMLElement, live: StyleSample, priority = '') => {
    for (const [name, value] of live) el.style.setProperty(name, value, priority);
  };
  // A live parent's stand-in, which carries its computed style so a child inherits what it would, and its bare children.
  const parents = new Map<StyleSample, { stand: HTMLElement; bare: Map<string, StyleSample> }>();
  const standFor = (parent: StyleSample) => {
    let held = parents.get(parent);
    if (!held) {
      const stand = doc.createElement('div');
      wear(stand, parent);
      root.append(stand);
      held = { stand, bare: new Map() };
      parents.set(parent, held);
    }
    return held;
  };
  return {
    under(parent, element) {
      const { stand, bare } = standFor(parent);
      const key = JSON.stringify([element.namespaceURI, element.localName, element.attributes]);
      let read = bare.get(key);
      if (!read) {
        const made = make(element);
        made.setAttribute(FLAT, '');
        stand.append(made);
        read = sampleOf(getComputedStyle(made));
        bare.set(key, read);
      }
      return read;
    },
    partOf(live, element, pseudo) {
      const made = make(element) as HTMLElement;
      // Cut off from the author's rules as the copy is, which reverts some parts past what the user agent gives them.
      made.setAttribute(FLAT, '');
      wear(made, live, 'important');
      root.append(made);
      return sampleOf(getComputedStyle(made, pseudo));
    },
  };
}

/** The declarations of `live`, an element's of tag `localName`, that a bare one would not compute, as `[name, value]` pairs. */
export function differing(live: StyleSample, bare: StyleSample, localName: string): [string, string][] {
  const out: [string, string][] = [];
  const byPlace = BY_PLACE.get(localName);
  for (const [name, value] of live) {
    // A custom property changes nothing drawn: every value written here is already resolved.
    if (name.startsWith('--') || MOTION.test(name) || UNDRAWN.has(name) || FLOW_RELATIVE.test(name)) continue;
    const under = ORIGIN_OF.get(name);
    if (under?.every((property) => (live.get(property) || 'none') === 'none')) continue;
    if (value !== bare.get(name) || byPlace?.has(name)) out.push([name, name === 'width' || name === 'height' ? laidOutPx(value) : value]);
  }
  return out;
}
