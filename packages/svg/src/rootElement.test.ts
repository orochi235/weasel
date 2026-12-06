import { describe, expect, it } from 'vitest';
import { boundsOfPath } from '@weasel-js/core';
import { parseSvg } from './parse';
import type { SvgPathNode } from './types';

const RECT = '<rect width="10" height="10"/>';
const root = (attrs: string, body = RECT) => parseSvg(`<svg xmlns="http://www.w3.org/2000/svg" ${attrs}>${body}</svg>`);

describe('the outermost <svg>', () => {
  it('draws nothing when it has display="none"', () => {
    expect(root('display="none"').nodes).toEqual([]);
    expect(root('style="display:none"').nodes).toEqual([]);
  });

  it('keeps its content marked hidden under keepHidden', () => {
    const { nodes } = parseSvg(`<svg xmlns="http://www.w3.org/2000/svg" display="none">${RECT}</svg>`, { keepHidden: true });
    expect(nodes).toMatchObject([{ kind: 'path', hidden: true }]);
  });

  it('applies its own transform to its content', () => {
    const { nodes } = root('transform="translate(15 20)"');
    const b = boundsOfPath((nodes[0] as SvgPathNode).path);
    expect([b.x, b.y, b.width, b.height]).toEqual([15, 20, 10, 10]);
  });
});
