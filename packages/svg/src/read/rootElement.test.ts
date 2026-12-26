import { describe, expect, it } from 'vitest';
import { boundsOfPath } from '@weasel-js/core';
import { parseSvg } from './parse';
import type { SvgGroupNode, SvgPathNode } from '../types';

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

  it('clips its content by its own clip-path', () => {
    const { nodes, warnings } = root(
      'clip-path="url(#c)"',
      `<clipPath id="c"><rect width="4" height="4"/></clipPath><rect width="10" height="10"/>`,
    );
    expect(warnings).toEqual([]);
    expect(nodes).toHaveLength(1);
    const group = nodes[0] as SvgGroupNode;
    expect(group.kind).toBe('group');
    const b = boundsOfPath(group.clip!);
    expect([b.width, b.height]).toEqual([4, 4]);
  });

  it('puts its clip and its opacity on one group, the clip through its transform', () => {
    const { nodes } = root(
      'opacity="0.5" clip-path="url(#c)" transform="translate(5 0)"',
      `<clipPath id="c"><rect width="4" height="4"/></clipPath>${RECT}`,
    );
    expect(nodes).toMatchObject([{ kind: 'group', opacity: 0.5, children: [{ kind: 'path' }] }]);
    expect(boundsOfPath((nodes[0] as SvgGroupNode).clip!).x).toBe(5);
  });
});
