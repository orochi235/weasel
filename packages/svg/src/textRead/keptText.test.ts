import { describe, expect, it } from 'vitest';
import { parseSvg } from '../read/parse';
import type { SvgTextNode } from '../types';

const text = (body: string): { node: SvgTextNode; warnings: string[] } => {
  const { nodes, warnings } = parseSvg(`<svg xmlns="http://www.w3.org/2000/svg">${body}</svg>`);
  return { node: nodes[0] as SvgTextNode, warnings };
};

/** What a list gives each glyph of `node`: its spacing for `dx`, its rise for `y` and `dy`, its turn for `rotate`. */
const FIELD = { dx: 'letterSpacing', y: 'baselineShift', dy: 'baselineShift', rotate: 'rotate' } as const;
const glyphs = (node: SvgTextNode, name: keyof typeof FIELD): [string, number][] =>
  (node.runs ?? [{ text: node.text }]).flatMap((r) => Array.from(r.text, (ch): [string, number] => [ch, Number(r[FIELD[name]] ?? 0)]));

const LISTS = [['dx', '0 1 2 4 8'], ['y', '20 21 22 24 28'], ['dy', '0 1 1 1 1'], ['rotate', '0 10 20 30 40']] as const;
const SPACED = [
  ['opening', '  A<tspan>B</tspan>', 'A<tspan>B</tspan>'],
  ['closing', 'A<tspan>B </tspan>\n', 'A<tspan>B</tspan>'],
  ['doubled', 'A  <tspan>B</tspan>C', 'A <tspan>B</tspan>C'],
  ['doubled across a tspan', 'A <tspan> B</tspan>C', 'A <tspan>B</tspan>C'],
  ['lone, between tspans', '<tspan>A</tspan> <tspan>B</tspan><tspan>C</tspan>', 'A <tspan>B</tspan>C'],
] as const;

describe.each(LISTS)('a %s list', (name, list) => {
  const on = (body: string, space = '') => ({
    text: text(`<text font-size="10" ${space} ${name === 'y' ? '' : 'y="20"'} ${name}="${list}">${body}</text>`),
    tspan: text(`<text font-size="10" ${space} y="20"><tspan ${name}="${list}">${body}</tspan></text>`),
  });

  it.each(SPACED)('counts %s white space as SVG collapses it', (_, body, kept) => {
    const read = on(body);
    const plain = on(kept, 'xml:space="preserve"');
    for (const at of ['text', 'tspan'] as const) {
      expect(read[at].warnings, at).toEqual([]);
      expect(glyphs(read[at].node, name), at).toEqual(glyphs(plain[at].node, name));
      expect(glyphs(read[at].node, name).some(([, v]) => v !== 0), at).toBe(true);
    }
  });

  it('counts every space xml:space="preserve" keeps', () => {
    const { node, warnings } = on('  A<tspan>B</tspan> ', 'xml:space="preserve"').text;
    expect(warnings).toEqual([]);
    expect(glyphs(node, name)).toEqual(glyphs(on('xxA<tspan>B</tspan>x').text.node, name).map(([ch, v]) => [ch === 'x' ? ' ' : ch, v]));
  });
});

describe('a list over white space at the edge of a tspan', () => {
  const turns = (body: string) => glyphs(text(body).node, 'rotate');

  it('turns the glyph after a space the text keeps', () => {
    expect(turns('<text rotate="0 0 45">A <tspan>B</tspan></text>')).toEqual([['A', 0], [' ', 0], ['B', 45]]);
  });

  it('goes on past a tspan and the space after it', () => {
    expect(turns('<text><tspan rotate="10 20 30 40"><tspan>A</tspan> <tspan>B</tspan><tspan>C</tspan></tspan></text>'))
      .toEqual([['A', 10], [' ', 20], ['B', 30], ['C', 40]]);
  });

  it('names the first glyph kept where a tspan opens with space', () => {
    expect(turns('<text><tspan rotate="0 45"> AB<tspan>C</tspan></tspan></text>')).toEqual([['A', 0], ['B', 45], ['C', 45]]);
  });

  it('spaces the glyph before a space that ends a stretch', () => {
    expect(glyphs(text('<text><tspan dx="0 12">A <tspan>B</tspan></tspan></text>').node, 'dx')).toEqual([['A', 12], [' ', 0], ['B', 0]]);
  });
});

describe('where white space places a text', () => {
  it('starts a text at its own x where preserved space opens it', () => {
    const { node } = text('<text x="10" y="20" font-size="10" xml:space="preserve">  <tspan x="100" y="40">A</tspan></text>');
    expect([node.text, node.x, node.y]).toEqual(['  \nA', 10, 10]);
    expect(text('<text x="10" xml:space="preserve">  <tspan x="100">A</tspan></text>').node.x).toBe(10);
  });

  it('drops the space a line ends in, and keeps one a later line opens with', () => {
    expect(text('<text>\n <tspan x="0" y="10">A</tspan>\n <tspan x="0" y="30"> B</tspan>\n</text>').node.text).toBe('A\nB');
    expect(text('<text><tspan x="0" y="10">A</tspan><tspan x="0" y="30"> B</tspan></text>').node.text).toBe('A\n B');
  });

  it('keeps the lines an empty tspan states', () => {
    expect(text('<text xml:space="preserve">A<tspan x="0" dy="19" data-weasel-lines="1"></tspan></text>').node.text).toBe('A\n');
    expect(text('<text xml:space="preserve">A<tspan x="0" dy="19" data-weasel-lines="1"><tspan></tspan></tspan></text>').node.text).toBe('A\n');
  });
});
