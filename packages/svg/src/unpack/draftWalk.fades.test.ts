import { describe, expect, it } from 'vitest';
import { parseSvg } from '../read/parse';
import { svgNodesToKitDrafts } from './unpack';

const CLIP = '<defs><clipPath id="c"><rect width="8" height="8"/></clipPath></defs>';

/** The fade of each draft, by the element it came from, with `m` read as a mark. */
function fadesOf(body: string): Record<string, { by: Record<string, number>; rest: number } | undefined> {
  const parsed = parseSvg(`<svg xmlns="http://www.w3.org/2000/svg">${CLIP}${body}</svg>`);
  let n = 0;
  const drafts = svgNodesToKitDrafts(parsed, () => `d${++n}`, { mark: (g) => g.id === 'm' });
  return Object.fromEntries(drafts.filter((d) => d.source !== undefined).map((d) => [d.source!, d.kind === 'mark' ? d.fade : undefined]));
}

const mark = (attrs: string, inner = '') => `<g id="m" opacity="0.5" ${attrs}><rect id="own" width="10" height="10" fill="red"/>`
  + `<g><rect id="kid" x="2" width="3" height="3" fill="blue"/></g>${inner}</g>`;

describe('a clipped mark under an opacity animation', () => {
  it('counts its static opacity once, on its own leaf and its children, as it does unclipped', () => {
    const animated = (m: string) => `<g id="g"><animate attributeName="opacity" from="1" to="0" dur="1s"/>${m}</g>`;
    const clipped = fadesOf(animated(mark('clip-path="url(#c)"')));
    const plain = fadesOf(animated(mark('')));
    for (const id of ['own', 'kid']) {
      expect(clipped[id]?.rest).toBeCloseTo(0.5);
      expect(clipped[id]).toMatchObject({ by: plain[id]!.by, rest: plain[id]!.rest });
    }
  });

  it('holds its own animated opacity in `by` and leaves it out of `rest`', () => {
    const fades = fadesOf(mark('clip-path="url(#c)"', '<animate attributeName="opacity" from="0.5" to="1" dur="1s"/>'));
    for (const id of ['own', 'kid']) {
      expect(fades[id]?.by).toEqual({ m: 0.5 });
      expect(fades[id]?.rest).toBeCloseTo(1);
    }
  });
});
