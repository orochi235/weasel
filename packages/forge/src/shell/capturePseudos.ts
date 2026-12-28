import { type BareElement, type Baselines, bareOf, differing } from './captureBaseline';
import { FLAT, FLAT_PSEUDOS } from './captureFlat';

/** What a pseudo-element computes with nothing set: an inline box, as a `<span>` has. */
const BOX: BareElement = { localName: 'span', namespaceURI: 'http://www.w3.org/1999/xhtml', attributes: [] };

/** Writes a rule, `selector`'s with `body`, for each pseudo-element `el`, flattened, shows. `mark` names its copy, given on first asking. */
export function restatePseudos(el: Element, baselines: Baselines, rule: (selector: string, body: string) => void, mark: () => string): void {
  const live = baselines.sample(el);
  for (const { name, bare, needs = [], on, paints } of FLAT_PSEUDOS) {
    if (!on(el, live)) continue;
    if (paints && !paints(getComputedStyle(el, name))) {
      // The user agent's quotation marks would come back.
      if (el.localName === 'q') rule(`[${FLAT}]${mark()}${name}`, 'content:none !important');
      continue;
    }
    const shown = baselines.sample(el, name);
    const answer = (unset: ReadonlyMap<string, string>) => {
      const body = differing(shown, unset, BOX.localName).map(([property, value]) => `${property}:${value} !important;`).join('');
      if (body) rule(`[${FLAT}]${mark()}${name}`, body);
    };
    const plain = bareOf(el);
    if (bare === 'part') baselines.comparePart(el, { ...plain, attributes: [...plain.attributes, ...needs] }, name, answer);
    else baselines.compare(el, BOX, answer);
  }
}
