import { describe, expect, it } from 'vitest';
import { boundsOfPath } from '@weasel-js/core';
import { parseSvg } from './parse';
import type { SvgGroupNode, SvgPathNode } from '../types';

const S = 'xmlns:s="http://www.w3.org/2000/svg"';

describe('SVG elements written with a prefix', () => {
  it('reads a prefixed root and its prefixed shapes', () => {
    const out = parseSvg(`<s:svg ${S}><s:rect width="20" height="20"/></s:svg>`);
    expect(out.error).toBeUndefined();
    expect(out.nodes).toMatchObject([{ kind: 'path' }]);
  });

  it('reads a prefixed shape under an unprefixed root', () => {
    const out = parseSvg(`<svg xmlns="http://www.w3.org/2000/svg" ${S}><s:g><s:circle r="2"/></s:g></svg>`);
    expect(out.warnings).toEqual([]);
    expect(out.nodes).toMatchObject([{ kind: 'group', children: [{ kind: 'path' }] }]);
  });

  it('resolves prefixed paint servers, clips, and use targets', () => {
    const out = parseSvg(
      `<s:svg ${S} xmlns:xlink="http://www.w3.org/1999/xlink"><s:defs>`
      + '<s:linearGradient id="g"><s:stop offset="0" stop-color="red"/><s:stop offset="1" stop-color="blue"/></s:linearGradient>'
      + '<s:clipPath id="c"><s:rect width="4" height="4"/></s:clipPath>'
      + '<s:symbol id="y"><s:rect width="3" height="3"/></s:symbol></s:defs>'
      + '<s:g clip-path="url(#c)"><s:rect width="10" height="10" fill="url(#g)"/></s:g>'
      + '<s:use href="#y" x="20"/></s:svg>',
    );
    expect(out.warnings).toEqual([]);
    const [g, used] = out.nodes as [SvgGroupNode, SvgPathNode];
    expect(boundsOfPath(g.clip!).width).toBe(4);
    expect((g.children[0] as SvgPathNode).fill).toMatchObject({ kind: 'gradient' });
    expect(boundsOfPath(used.path).x).toBe(20);
  });

  it('reads a prefixed SMIL animation', () => {
    const out = parseSvg(`<s:svg ${S}><s:rect width="1" height="1"><s:animate attributeName="width" from="1" to="5" dur="1s"/></s:rect></s:svg>`);
    expect(out.clip).toBeDefined();
  });

  it('refuses a root named svg in another namespace', () => {
    expect(parseSvg('<svg xmlns="urn:other"><rect width="1" height="1"/></svg>').error).toBe('root element is not <svg>');
  });
});
