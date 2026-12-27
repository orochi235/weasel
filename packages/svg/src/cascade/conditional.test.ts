import { describe, expect, it } from 'vitest';
import { parseSvg } from '../read/parse';
import type { SvgGroupNode, SvgNode } from '../types';

const parse = (body: string) => parseSvg(`<svg xmlns="http://www.w3.org/2000/svg">${body}</svg>`);
const kinds = (nodes: SvgNode[]): unknown[] =>
  nodes.map((n) => (n.kind === 'group' ? kinds((n as SvgGroupNode).children) : n.kind));

describe('conditional processing', () => {
  it('reads <a> as a group, keeping what it holds', () => {
    const out = parse('<a href="https://example.com" opacity="0.5"><rect width="1" height="1"/></a>');
    expect(kinds(out.nodes)).toEqual([['path']]);
    expect((out.nodes[0] as SvgGroupNode).opacity).toBe(0.5);
    expect(out.warnings).toEqual(['<a> is read as a group; its link is not kept']);
  });

  it('draws only the first child of a <switch> whose conditions hold', () => {
    const out = parse(
      '<switch><rect requiredExtensions="http://example.com/x" width="1" height="1"/>'
      + '<text systemLanguage="zz">a</text><circle r="1"/><rect width="1" height="1"/></switch>',
    );
    expect(kinds(out.nodes)).toEqual([['path']]);
    expect(out.warnings).toEqual([]);
  });

  it('draws from a <switch> in a document of no namespace', () => {
    expect(parseSvg('<svg><switch><rect width="10" height="10"/></switch></svg>').nodes).toHaveLength(1);
  });

  it('takes the fallback after a <foreignObject> in a <switch>', () => {
    const out = parse(
      '<switch><foreignObject width="9" height="9"><div xmlns="http://www.w3.org/1999/xhtml">a</div></foreignObject>'
      + '<text x="0" y="9">a</text></switch>',
    );
    expect(kinds(out.nodes)).toEqual([['text']]);
  });

  it('draws a <use> child of a <switch> rather than passing over it', () => {
    const out = parse('<defs><rect id="r" width="1" height="1"/></defs><switch><use href="#r"/><text>fallback</text></switch>');
    expect(kinds(out.nodes)).toEqual([['path']]);
  });

  it('leaves out an element outside a <switch> whose conditions fail', () => {
    expect(parse('<rect systemLanguage="zz" width="1" height="1"/><rect width="1" height="1"/>').nodes).toHaveLength(1);
  });

  const FAILS = '<rect systemLanguage="zz" width="9" height="9"/>';

  it('leaves it out of a clip, which then hides all it clips', () => {
    const { nodes } = parse(`<clipPath id="c">${FAILS}</clipPath><rect width="5" height="5" clip-path="url(#c)"/>`);
    expect((nodes[0] as SvgGroupNode).clip).toMatchObject({ width: 0, height: 0 });
  });

  it('leaves it out of a marker and a pattern', () => {
    const marker = `<marker id="m">${FAILS}<x:a xmlns:x="urn:x"/><path d="M0 0H3V3Z"/></marker><path d="M0 0H9" stroke="red" marker-end="url(#m)"/>`;
    const drawn = parse(marker);
    expect(drawn.warnings).toEqual([]);
    expect(JSON.stringify(drawn.nodes)).not.toMatch(/9 0 9 9|M0 0H9V9/);
    const picture = '<image href="data:image/png;base64,AA==" width="4" height="4" preserveAspectRatio="none"/>';
    const pattern = `<pattern id="p" width="4" height="4" patternUnits="userSpaceOnUse"><title>t</title>${FAILS}${picture}</pattern><rect width="5" height="5" fill="url(#p)"/>`;
    expect(JSON.stringify(parse(pattern).nodes[0])).toContain('"kind":"image"');
  });

  it.each([
    ['another namespace\'s element', '<x:note xmlns:x="urn:x">Source</x:note>'],
    ['a <title>', '<title>Source</title>'],
    ['a failing tspan', '<tspan systemLanguage="zz">Source</tspan>'],
    ['an animation', '<animate attributeName="x" to="3" dur="1s"/>'],
  ])('leaves %s out of a text and its lists', (_, extra) => {
    const plain = parse('<text y="9" dx="0 1 2 3">He<tspan dx="0 4">ll</tspan>o</text>');
    for (const body of [
      `<text y="9" dx="0 1 2 3">${extra}He<tspan dx="0 4">ll</tspan>o</text>`,
      `<text y="9" dx="0 1 2 3">He${extra}<tspan dx="0 4">l${extra}l</tspan>o${extra}</text>`,
    ]) {
      const read = parse(body);
      expect(read.nodes[0]).toMatchObject({ text: 'Hello' });
      expect((read.nodes[0] as { width: number }).width).toBe((plain.nodes[0] as { width: number }).width);
      expect(read.warnings.filter((w) => /not supported|read as that/.test(w))).toEqual([]);
    }
    expect(parse(`<text y="9">Hello${extra}</text>`).nodes[0]).toMatchObject({ text: 'Hello' });
  });
});
