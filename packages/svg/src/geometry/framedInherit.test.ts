import { describe, expect, it } from 'vitest';
import type { Clip } from '@weasel-js/animator';
import { serializeCssAnimatedSvg } from '../animate/css';
import { serializeSmilAnimatedSvg } from '../animate/smil';
import { parseSvg } from '../read/parse';
import { serializeSvg } from '../write/serialize';
import type { SvgGroupNode, SvgNode, SvgPathNode } from '../types';

/** A group whose uneven scale frames the path under it, which takes its paints. */
const group = (attrs: string): SvgNode[] => parseSvg(
  `<svg xmlns="http://www.w3.org/2000/svg"><g id="g" transform="scale(4 1)" ${attrs}><path d="M0 0H10V10"/></g></svg>`,
).nodes;
const pathOf = (nodes: readonly SvgNode[]): SvgPathNode => (nodes[0] as SvgGroupNode).children[0] as SvgPathNode;
const clip = (prop: string, from: string | number, to: string | number): Clip => ({
  version: 1, duration: 1000, tracks: [{ kind: 'sampled', target: `g.${prop}`, keys: [{ t: 0, value: from }, { t: 1000, value: to }] }],
});
const pathTag = (xml: string): string => /<path\b[^>]*>/.exec(xml)![0];
const writers = [serializeSmilAnimatedSvg, serializeCssAnimatedSvg];

describe('a framed path that takes its group\'s paint', () => {
  const nodes = group('fill="#ff0000" stroke="#0000ff" stroke-width="2" stroke-dasharray="3 1" stroke-linecap="round"');

  it('is framed, and reads back drawn as it was', () => {
    const before = pathOf(nodes);
    expect(before.frame).toBeDefined();
    expect(before.inherits).toEqual({ fill: true, stroke: true });
    const after = pathOf(parseSvg(serializeSvg(nodes)).nodes);
    expect(after).toMatchObject({ fill: before.fill, stroke: before.stroke, frame: before.frame });
  });

  it.each([['fill', '#ff0000'], ['stroke', '#0000ff']])('leaves its %s to the group, so an animated one reaches it', (prop, from) => {
    for (const write of writers) {
      const tag = pathTag(write(nodes, clip(prop, from, '#00ff00')));
      expect(tag).not.toMatch(new RegExp(` ${prop}="`));
      expect(tag).toContain('stroke-width="2"');
      expect(tag).toContain('stroke-dasharray="3 1"');
      expect(tag).not.toContain('stroke-linecap');
    }
  });

  it('states a gradient its frame moves', () => {
    const placed = parseSvg('<svg xmlns="http://www.w3.org/2000/svg"><defs><linearGradient id="p" gradientUnits="userSpaceOnUse" x2="10"><stop stop-color="#f00"/>'
      + '<stop offset="1" stop-color="#00f"/></linearGradient></defs><g transform="scale(4 1)" fill="url(#p)" stroke="#0000ff"><path d="M0 0H10V10"/></g></svg>').nodes;
    expect(pathTag(serializeSvg(placed).replace(/<defs>.*<\/defs>/, ''))).toContain('fill="url(#');
  });

  it('frames the document by the width it states, whatever its group\'s animates to', () => {
    const boxOf = (xml: string) => /viewBox="([^"]*)"/.exec(xml)![1];
    for (const write of writers) expect(boxOf(write(nodes, clip('stroke-width', 2, 50)))).toBe(boxOf(serializeSvg(nodes)));
  });
});
