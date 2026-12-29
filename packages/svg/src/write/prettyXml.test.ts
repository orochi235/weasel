import { prettyXml } from './prettyXml';
import { describe, it, expect } from 'vitest';
import { parseSvg, serializeSvg } from '../index';
import type { SvgNode } from '../types';

const rect = (x: number): SvgNode => ({
  kind: 'path',
  path: { kind: 'rect', x, y: 0, width: 10, height: 10 },
  fill: { kind: 'solid', color: '#123456' },
});

const NODES: SvgNode[] = [
  { kind: 'group', children: [rect(0), { kind: 'group', children: [rect(20)] }] },
  rect(40),
];

describe('serializeSvg pretty', () => {
  it('puts each element on its own line, indented by depth', () => {
    const out = serializeSvg(NODES, { pretty: true, title: 'a > b' });
    const lines = out.split('\n');
    expect(lines[0]).toMatch(/^<svg /);
    expect(lines[1]).toBe('  <title>a &gt; b</title>');
    expect(lines[2]).toBe('  <g>');
    expect(lines[3]).toMatch(/^ {4}<path .*\/>$/);
    expect(lines[4]).toBe('    <g>');
    expect(lines[5]).toMatch(/^ {6}<path .*\/>$/);
    expect(lines[6]).toBe('    </g>');
    expect(lines[7]).toBe('  </g>');
    expect(lines[8]).toMatch(/^ {2}<path .*\/>$/);
    expect(lines[9]).toBe('</svg>');
    expect(lines).toHaveLength(10);
  });

  it('is the compact document with whitespace added between elements only', () => {
    const compact = serializeSvg(NODES, { title: 'a > b' });
    const pretty = serializeSvg(NODES, { pretty: true, title: 'a > b' });
    expect(compact).not.toContain('\n');
    expect(pretty).toContain('\n');
    expect(pretty.replace(/\n */g, '')).toBe(compact);
  });

  it('leaves a <text> element whole, since whitespace inside it is content', () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">'
      + '<g><text x="5" y="20" font-size="12"><tspan font-weight="700">a</tspan> b</text></g></svg>';
    const nodes = parseSvg(svg).nodes;
    const compact = serializeSvg(nodes);
    const pretty = serializeSvg(nodes, { pretty: true });
    const textOf = (s: string) => /<text[\s\S]*<\/text>/.exec(s)![0];
    expect(pretty).toContain('\n  <g>\n');
    expect(textOf(pretty)).toBe(textOf(compact));
    expect(parseSvg(pretty).nodes).toEqual(parseSvg(compact).nodes);
  });

  it('does not split on a > inside an attribute value', () => {
    const namespaces = { wd: 'https://example.test/ns' };
    const nodes: SvgNode[] = [{ ...rect(0), meta: { wd: { attrs: { note: 'a > b' } } } } as SvgNode];
    const pretty = serializeSvg(nodes, { pretty: true, namespaces });
    expect(pretty.split('\n')).toHaveLength(3);
    expect(pretty).toContain('wd:note="a > b"');
  });
});


it('leaves an empty element empty', () => {
  expect(prettyXml('<svg><desc></desc></svg>')).toBe('<svg>\n  <desc></desc>\n</svg>');
});

it('preserves mixed content that starts with an element', () => {
  const desc = '<desc><tspan>First</tspan>second</desc>';
  expect(prettyXml(`<svg>${desc}</svg>`)).toBe(`<svg>\n  ${desc}\n</svg>`);
});

describe('prettyXml on markup the hooks may write', () => {
  it.each([
    '<svg:text><svg:tspan>No</svg:tspan><svg:tspan>where</svg:tspan></svg:text>',
    '<foreignObject width="9" height="9"><p xmlns="http://www.w3.org/1999/xhtml"><b>No</b><i>where</i></p></foreignObject>',
  ])('adds no white space where it would be drawn as a space between words: %s', (inner) => {
    expect(prettyXml(`<g>${inner}</g>`)).toBe(`<g>\n  ${inner}\n</g>`);
  });

  it('keeps a CDATA section as its element\'s content', () => {
    const out = prettyXml('<g><desc><![CDATA[hello]]></desc><rect/></g>');
    expect(out).toContain('<desc><![CDATA[hello]]></desc>');
  });

  it('keeps a comment holding a quote whole', () => {
    const out = prettyXml('<g><pattern id="p"><rect/><!-- separator " --></pattern></g>');
    expect(out).toContain('<!-- separator " -->');
    expect(out.split('\n')).toContain('    <!-- separator " -->');
  });

  it('adds no white space inside an element under xml:space="preserve"', () => {
    const inner = '<x:note xmlns:x="urn:x" xml:space="preserve"><x:a/><x:b/></x:note>';
    expect(prettyXml(`<metadata>${inner}</metadata>`)).toContain(inner);
  });
});

it('preserves ordered metadata and its nested content', () => {
  const namespaces = { m: 'urn:meta' };
  const { documentMeta } = parseSvg('<svg xmlns="http://www.w3.org/2000/svg" xmlns:m="urn:meta">'
    + '<m:list><m:a/><m:b><m:a/><m:b/><m:a/></m:b><m:a/></m:list></svg>', { namespaces });
  expect(documentMeta?.m?.elements?.list[0].content).toHaveLength(3);
  const read = (pretty: boolean) => parseSvg(serializeSvg([], { namespaces, documentMeta, pretty }), { namespaces }).documentMeta;
  expect(read(true)).toEqual(read(false));
});

it('indents prefixed SVG containers while preserving foreign containers with the same local names', () => {
  const foreign = '<s:g xmlns:s="urn:meta"><s:a/><s:b/></s:g>';
  const svg = '<s:g><s:rect/></s:g>';
  const root = '<svg xmlns:s="http://www.w3.org/2000/svg">';
  expect(prettyXml(root + foreign + svg + '</svg>')).toBe([
    root, '  ' + foreign, '  <s:g>', '    <s:rect/>', '  </s:g>', '</svg>',
  ].join('\n'));
});
