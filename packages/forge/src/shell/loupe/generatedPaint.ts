const PART_ATTR = 'data-fg-color-part';
const PSEUDOS = ['::before', '::after'] as const;
type Pseudo = (typeof PSEUDOS)[number];
type Part = 'box' | Pseudo;

export function pseudoProbeRules(selector: string): string {
  return PSEUDOS.map((pseudo) => `
    ${selector}${pseudo} { pointer-events: auto !important; }
    ${selector}:not([${PART_ATTR}="${pseudo}"])[${PART_ATTR}]${pseudo} { pointer-events: none !important; }
  `).join('');
}

export interface PaintHit {
  element: Element;
  pseudo?: Pseudo;
  uncertain?: true;
}

const generates = (style: CSSStyleDeclaration) =>
  style.content !== '' && style.content !== 'none' && style.content !== 'normal' && style.display !== 'none';

type HitTest = () => readonly Element[];

function isolate(element: Element, part: Part, generated: readonly Pseudo[], hit: HitTest): readonly Element[] | undefined {
  const before = element.getAttribute(PART_ATTR);
  const inline = (element as HTMLElement).style;
  if (!inline) return undefined;
  const style = element.getAttribute('style');
  try {
    element.setAttribute(PART_ATTR, part);
    inline.setProperty('pointer-events', part === 'box' ? 'auto' : 'none', 'important');
    if (generated.some((pseudo) => getComputedStyle(element, pseudo).pointerEvents !== (part === pseudo ? 'auto' : 'none'))) return undefined;
    return hit();
  } finally {
    if (before === null) element.removeAttribute(PART_ATTR);
    else element.setAttribute(PART_ATTR, before);
    element.setAttribute('style', style ?? '');
    if (style === null) element.removeAttribute('style');
  }
}

interface OrderedHit extends PaintHit {
  order: number;
}

function split(element: Element, at: number, generated: readonly Pseudo[], hit: HitTest, positions: ReadonlyMap<Element, number>): OrderedHit[] {
  const result: OrderedHit[] = [];
  for (const part of ['::after', '::before', 'box'] as const) {
    if (part !== 'box' && !generated.includes(part)) continue;
    const stack = isolate(element, part, generated, hit);
    if (!stack) return [{ element, order: at * 2, uncertain: true }];
    const position = stack.indexOf(element);
    if (position < 0) continue;
    let anchor = positions.size;
    for (const under of stack.slice(position + 1)) {
      const found = positions.get(under);
      if (found !== undefined) {
        anchor = found;
        break;
      }
    }
    const pseudo = part === 'box' ? undefined : part;
    const behind = pseudo && getComputedStyle(element, pseudo).position !== 'static' && Number(getComputedStyle(element, pseudo).zIndex) < 0;
    result.push({ element, order: anchor * 2 - 1 + (behind ? 0.25 : 0), ...(pseudo ? { pseudo } : {}) });
  }
  return result;
}

/** Splits retargeted hits into the originating box and generated boxes, ordered against subsequent element hits. */
export function generatedHits(hits: readonly Element[], hit: HitTest): readonly (Element | PaintHit)[] {
  let positions: Map<Element, number> | undefined;
  let layers: OrderedHit[] | undefined;
  for (let at = 0; at < hits.length; at++) {
    const element = hits[at]!;
    const before = generates(getComputedStyle(element, '::before'));
    const after = generates(getComputedStyle(element, '::after'));
    if (before || after) {
      positions ??= new Map(hits.map((el, i) => [el, i]));
      layers ??= hits.slice(0, at).map((el, i) => ({ element: el, order: i * 2 }));
      const generated: Pseudo[] = [];
      if (before) generated.push('::before');
      if (after) generated.push('::after');
      layers.push(...split(element, at, generated, hit, positions));
    } else if (layers) {
      layers.push({ element, order: at * 2 });
    }
  }
  return layers ? layers.sort((a, b) => a.order - b.order) : hits;
}
