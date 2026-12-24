/** Marks an element a story capture restated by hand, which takes no rule of the document's. */
export const FLAT = 'data-fg-flat';

/**
 * Cuts a restated element, and its pseudo-elements, off from every author rule, so what it computes is its inline
 * style over the user agent's defaults and what it inherits. The inline declarations are `!important`, which beats this.
 */
export const FLAT_LAYER = 'fg-capture-restate';
export const FLAT_CSS = `[${FLAT}],[${FLAT}]::before,[${FLAT}]::after,[${FLAT}]::marker{all:revert !important}`;

/** Inlined, these would start over in the picture rather than hold the live frame the computed values are of. */
export const MOTION = /^(animation|transition)(?:-|$)/;

/** Draws nothing: Chrome's window-drag region. */
const UNDRAWN = new Set(['app-region', '-webkit-app-region']);

/**
 * Layout's used values, which a rendered box reports and the unrendered baseline doesn't; each changes the picture only
 * under the property named, so it is written only when that one is.
 */
const ORIGIN_OF = new Map([
  ['transform-origin', ['transform', 'translate', 'rotate', 'scale']],
  ['perspective-origin', ['perspective']],
]);

/** An element's name, as a baseline is made by it. */
type Tag = Pick<Element, 'localName' | 'namespaceURI'>;

/** What a restated element computes with nothing written on it: unrendered elements in a hidden corner of `doc`. */
export interface Baselines {
  /** An element of `el`'s tag that computes, with nothing written on it, what `el`'s copy would under `parent`. */
  of(parent: Element, el: Tag): Element;
  dispose(): void;
}

export function createBaselines(doc: Document): Baselines {
  const root = doc.createElement('div');
  root.style.setProperty('display', 'none', 'important');
  const sheet = doc.createElement('style');
  sheet.textContent = `@layer ${FLAT_LAYER}{${FLAT_CSS}}`;
  root.append(sheet);
  doc.documentElement.prepend(root);
  // A live parent's stand-in, which carries its computed style so a child inherits what it would, and its children by tag.
  const parents = new Map<Element, { stand: HTMLElement; bare: Map<string, Element> }>();
  const standFor = (parent: Element) => {
    let held = parents.get(parent);
    if (!held) {
      const stand = doc.createElement('div');
      const computed = getComputedStyle(parent);
      for (const name of Array.from(computed)) stand.style.setProperty(name, computed.getPropertyValue(name), 'important');
      root.append(stand);
      held = { stand, bare: new Map() };
      parents.set(parent, held);
    }
    return held;
  };
  return {
    of(parent, el) {
      const { stand, bare } = standFor(parent);
      // A custom element's own tag would run its constructor; any undefined name computes as it does.
      const tag = el.localName.includes('-') ? 'x-fg-bare' : el.localName;
      const key = `${el.namespaceURI ?? ''} ${tag}`;
      let made = bare.get(key);
      if (!made) {
        made = doc.createElementNS(el.namespaceURI, tag);
        made.setAttribute(FLAT, '');
        stand.append(made);
        bare.set(key, made);
      }
      return made;
    },
    dispose: () => root.remove(),
  };
}

/** The declarations of `computed` that differ from `base`, each `!important`, as `[name, value]` pairs. */
export function differing(computed: CSSStyleDeclaration, base: CSSStyleDeclaration): [string, string][] {
  const out: [string, string][] = [];
  for (const name of Array.from(computed)) {
    // A custom property changes nothing drawn: every value written here is already resolved.
    if (name.startsWith('--') || MOTION.test(name) || UNDRAWN.has(name)) continue;
    const under = ORIGIN_OF.get(name);
    if (under?.every((property) => !computed.getPropertyValue(property) || computed.getPropertyValue(property) === 'none')) continue;
    const value = computed.getPropertyValue(name);
    if (value !== base.getPropertyValue(name)) out.push([name, value]);
  }
  return out;
}
