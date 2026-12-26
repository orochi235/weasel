import { describe, expect, it } from 'vitest';
import type { ClipSampledTrack } from '@weasel-js/animator';
import { bindStylesheets } from '../cascade/cascade';
import { readCssAnimations } from '../cssAnimation/cssAnimation';
import { parseSvg } from './parse';

const FADE = '@keyframes fade { from { opacity: 0 } to { opacity: 1 } }';
const doc = (css: string, body: string) => `<svg xmlns="http://www.w3.org/2000/svg"><style>${FADE}${css}</style>${body}</svg>`;

describe('the name of an animated element with no id', () => {
  it('matches no selector of the document', () => {
    const css = '.a { animation: fade 1s } [id] + rect, #css-1 + rect, #smil-1 + rect { opacity: .2 } rect:not([id]) { fill: red }';
    const { nodes } = parseSvg(doc(css, '<rect class="a" width="1" height="1"/><rect width="1" height="1"/>'
      + '<rect width="1" height="1"><animate attributeName="x" to="5" dur="1s"/></rect><rect width="1" height="1"/>'));
    expect(nodes.map((n) => n.id)).toEqual(['css-1', undefined, 'smil-1', undefined]);
    expect(nodes.map((n) => n.opacity ?? 1)).toEqual([1, 1, 1, 1]);
    expect(nodes.map((n) => n.kind === 'path' && n.fill)).toEqual(Array(4).fill(expect.objectContaining({ color: expect.stringMatching(/^#ff0000$|^red$/i) })));
  });

  it('is none that an element of a detached root has', () => {
    const parsed = new DOMParser().parseFromString(doc('', '<g><rect id="css-1"/><rect style="animation: fade 1s"/></g>'), 'image/svg+xml');
    bindStylesheets(parsed);
    const g = parsed.getElementsByTagName('g')[0];
    g.remove();
    expect(readCssAnimations(g, () => {}).tracks.map((t) => (t as ClipSampledTrack).target)).toEqual(['css-2.opacity']);
  });
});
