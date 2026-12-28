import { describe, expect, it } from 'vitest';
import { parseSvg } from '../read/parse';
import { serializeSvg } from '../write/serialize';
import { linesXml } from './tspanLines';
import type { SvgTextNode } from '../types';

const text = (body: string): { node: SvgTextNode; warnings: string[] } => {
  const { nodes, warnings } = parseSvg(`<svg xmlns="http://www.w3.org/2000/svg">${body}</svg>`);
  return { node: nodes[0] as SvgTextNode, warnings };
};

describe('lines of text written as positioned tspans', () => {
  it('breaks at a tspan that returns to x and steps down by dy', () => {
    const { node, warnings } = text(
      '<text x="10" y="20"><tspan x="10" dy="0">Line one</tspan><tspan x="10" dy="1.2em">Line two</tspan></text>',
    );
    expect(warnings).toEqual([]);
    expect(node.text).toBe('Line one\nLine two');
    // Two lines of the default 16px at the default 1.2 line height.
    expect(node.height).toBeCloseTo(38.4, 6);
  });

  it('breaks at a tspan with its own x and y', () => {
    expect(text('<text><tspan x="10" y="20">A</tspan><tspan x="10" y="40">B</tspan></text>').node.text).toBe('A\nB');
  });

  it('places the box by the first line\'s own y, not the text\'s', () => {
    expect(text('<text><tspan x="10" y="20">A</tspan></text>').node.y).toBeCloseTo(4);
    expect(text('<text y="5"><tspan x="10" y="20">A</tspan><tspan x="10" y="40">B</tspan></text>').node.y).toBeCloseTo(4);
    expect(text('<text x="10" y="20"><tspan x="10" dy="6">A</tspan></text>').node.y).toBeCloseTo(10);
    // Indentation before the first tspan sits nowhere.
    expect(text('<text y="5">\n  <tspan x="10" y="20">A</tspan></text>').node.y).toBeCloseTo(4);
  });

  it('keeps the text\'s y as the box top where it opens with blank lines it states', () => {
    const { node } = text('<text y="20"><tspan x="0" dy="19.2" data-weasel-lines="1">A</tspan></text>');
    expect(node.text).toBe('\nA');
    expect(node.y).toBeCloseTo(4);
  });

  it('keeps the source file\'s indentation out of the lines', () => {
    const { node } = text(`<text x="10" y="20">
      <tspan x="10" dy="0">Line one</tspan>
      <tspan x="10" dy="19">Line  two</tspan>
    </text>`);
    expect(node.text).toBe('Line one\nLine two');
  });

  it('reads a newline in text content as a space, as browsers draw it', () => {
    expect(text('<text>Hello\nworld</text>').node.text).toBe('Hello world');
    expect(text('<text>a<tspan font-weight="bold">\nb</tspan></text>').node.text).toBe('a b');
    expect(text('<text>\nHello\n</text>').node.text).toBe('Hello');
  });

  it('keeps one line for a tspan that only restyles or only moves sideways', () => {
    expect(text('<text>a<tspan font-weight="bold">b</tspan>c</text>').node.text).toBe('abc');
    expect(text('<text><tspan x="0">a</tspan><tspan x="30">b</tspan></text>').node.text).toBe('ab');
    expect(text('<text><tspan x="0" y="5">a</tspan><tspan x="30" y="5">b</tspan></text>').node.text).toBe('ab');
  });

  it('keeps the runs in step with the text', () => {
    const { node } = text(
      '<text><tspan x="0" dy="0" font-weight="bold">A</tspan><tspan x="0" dy="20">B</tspan></text>',
    );
    expect(node.runs?.map((r) => r.text)).toEqual(['A', '\nB']);
    expect(node.runs?.map((r) => r.text).join('')).toBe(node.text);
  });

  it('survives export and import', () => {
    const { node } = text('<text x="10" y="20"><tspan x="10" dy="0">One</tspan><tspan x="10" dy="20">Two</tspan></text>');
    expect((parseSvg(serializeSvg([node])).nodes[0] as SvgTextNode).text).toBe('One\nTwo');
  });

  it('reads the pitch the lines state as the line height', () => {
    const byDy = text('<text x="10" y="20" font-size="10"><tspan x="10" dy="0">A</tspan><tspan x="10" dy="2em">B</tspan><tspan x="10" dy="20">C</tspan></text>');
    expect(byDy.warnings).toEqual([]);
    expect(byDy.node.style?.lineHeight).toBeCloseTo(2);
    expect(byDy.node.height).toBeCloseTo(60);
    const byY = text('<text font-size="10"><tspan x="10" y="20">A</tspan><tspan x="10" y="35">B</tspan></text>');
    expect(byY.node.style?.lineHeight).toBeCloseTo(1.5);
    expect(byY.node.height).toBeCloseTo(30);
  });

  it('reads the pitch of a line that follows bare text', () => {
    const { node } = text('<text x="0" y="20" font-size="10">A<tspan x="0" dy="30">B</tspan></text>');
    expect(node.style?.lineHeight).toBeCloseTo(3);
  });

  it('leaves the default line height unstated', () => {
    const { node } = text('<text x="10" y="20"><tspan x="10" dy="0">A</tspan><tspan x="10" dy="1.2em">B</tspan></text>');
    expect(node.style?.lineHeight).toBeUndefined();
  });

  it('takes the mean of uneven pitches, and says so', () => {
    const { node, warnings } = text('<text font-size="10"><tspan x="0" y="10">A</tspan><tspan x="0" y="20">B</tspan><tspan x="0" y="40">C</tspan></text>');
    expect(node.style?.lineHeight).toBeCloseTo(1.5);
    expect(warnings).toEqual([expect.stringMatching(/uneven/)]);
  });

  it('leaves a tspan that moves up out of the pitch', () => {
    const { node } = text('<text font-size="10"><tspan x="0" y="10">A</tspan><tspan x="0" y="25">B</tspan><tspan x="0" y="-5">C</tspan></text>');
    expect(node.style?.lineHeight).toBeCloseTo(1.5);
  });

  it('reports per-glyph positions it reads only the first of', () => {
    const { node, warnings } = text('<text x="10 20 30" y="5">abc</text>');
    expect(node.text).toBe('abc');
    expect(warnings).toEqual([expect.stringMatching(/x="10 20 30"/)]);
  });

  it('reports them on a tspan too', () => {
    const { node, warnings } = text('<text x="10" y="5"><tspan x="10 20 30">abc</tspan></text>');
    expect(node.text).toBe('abc');
    expect(warnings).toEqual([expect.stringMatching(/<tspan x="10 20 30">/)]);
  });
});

describe('a stated line count past what a text can hold', () => {
  it('is read as one line, with a warning', () => {
    const { node, warnings } = text('<text>A<tspan x="0" dy="20" data-weasel-lines="1000000000">B</tspan></text>');
    expect(node.text).toBe('A\nB');
    expect(warnings.some((w) => w.includes('data-weasel-lines'))).toBe(true);
  });
});

describe('white space under a tspan\'s own xml:space', () => {
  it('keeps a preserving tspan\'s spaces in collapsing text', () => {
    expect(text('<text>a  <tspan xml:space="preserve">b   c</tspan>  d</text>').node.text).toBe('a b   c d');
  });

  it('collapses a default tspan\'s spaces in preserving text', () => {
    expect(text('<text xml:space="preserve">a  <tspan xml:space="default">b   c</tspan>  d</text>').node.text).toBe('a  b c  d');
  });

  it('keeps a preserving tspan\'s trailing space at the end of the text', () => {
    expect(text('<text>a <tspan xml:space="preserve">b </tspan></text>').node.text).toBe('a b ');
  });
});

describe('linesXml', () => {
  it('adds the text\'s own dy to the tspan that opens its first glyphs, which replaces it', () => {
    expect(linesXml([{ text: '\nab\ncd', attrs: null }], 0, 10, 3))
      .toBe('<tspan x="0" dy="13" data-weasel-lines="1">ab</tspan><tspan x="0" dy="10">cd</tspan>');
  });
});

describe('blank lines a tspan states at a pitch written as 0', () => {
  it('are kept, though the pen does not move', () => {
    expect(text('<text x="0" y="0" xml:space="preserve"><tspan x="0" dy="0" data-weasel-lines="2">A</tspan></text>').node.text)
      .toBe('\n\nA');
    expect(text('<text x="0" y="0" xml:space="preserve">A<tspan x="0" dy="0" data-weasel-lines="1">B</tspan></text>').node.text)
      .toBe('A\nB');
  });

  it('are stated by the writer even for one line', () => {
    expect(linesXml([{ text: 'a\nb', attrs: null }], 0, 1e-9)).toBe('a<tspan x="0" dy="0" data-weasel-lines="1">b</tspan>');
  });
});

describe('a run of blank lines past what one tspan may state', () => {
  it('is written as empty tspans each stating at most the cap, and read back whole', () => {
    const body = linesXml([{ text: `A${'\n'.repeat(10_001)}B`, attrs: null }], 0, 1);
    expect(body).toBe('A<tspan x="0" dy="0" data-weasel-lines="10000"></tspan><tspan x="0" dy="10001">B</tspan>');
    const { node, warnings } = text(`<text x="0" y="0" xml:space="preserve">${body}</text>`);
    expect(warnings).toEqual([]);
    expect(node.text).toBe(`A${'\n'.repeat(10_001)}B`);
    expect(node.style?.lineHeight).toBeCloseTo(1 / 16, 6);
  });

  it('is read back from a file that put each share of the distance on its empty tspan', () => {
    const { node, warnings } = text('<text x="0" y="0" xml:space="preserve">A<tspan x="0" dy="10000" data-weasel-lines="10000"></tspan>'
      + '<tspan x="0" dy="1">B</tspan></text>');
    expect(warnings).toEqual([]);
    expect(node.text).toBe(`A${'\n'.repeat(10_001)}B`);
    expect(node.style?.lineHeight).toBeCloseTo(1 / 16, 6);
  });

  it('opening the text, is read back whole', () => {
    const body = linesXml([{ text: `${'\n'.repeat(10_002)}B`, attrs: null }], 0, 1);
    expect(text(`<text x="0" y="0" xml:space="preserve">${body}</text>`).node.text).toBe(`${'\n'.repeat(10_002)}B`);
  });
});

describe('an empty tspan that states no line count', () => {
  it('moves nothing, as it positions no character', () => {
    const { node } = text('<text>A<tspan x="0" dy="20"></tspan>B</text>');
    expect(node.text).toBe('AB');
  });
});

describe('a tspan that only resets x after a raised one', () => {
  it('stays on the raised baseline rather than opening a line', () => {
    const { node } = text('<text>A<tspan dy="-5">B</tspan><tspan x="30">C</tspan></text>');
    expect(node.text).toBe('ABC');
  });
});

describe('a tspan placed by the text\'s x list', () => {
  it('opens a line where it moves to a new baseline, as one with its own x does', () => {
    expect(text('<text x="10 10" y="20">A<tspan y="40">B</tspan></text>').node.text).toBe('A\nB');
    expect(text('<text x="10" y="20">A<tspan y="40">B</tspan></text>').node.text).toBe('AB');
  });
});

describe('glyphs placed by the text\'s own x and y lists', () => {
  const wraps = (lists: string, glyphs = 'ABC') => [glyphs, `${glyphs[0]}<tspan>${glyphs.slice(1)}</tspan>`, `<tspan>${glyphs}</tspan>`,
    Array.from(glyphs, (g) => `<tspan>${g}</tspan>`).join('')].map((body) => text(`<text font-size="10" ${lists}>${body}</text>`));
  const glyphShifts = (node: SvgTextNode) => node.runs?.flatMap((r) => Array.from(r.text, () => r.baselineShift ?? 0));

  it('open a line where one steps down and back to where its line started, in a tspan or not', () => {
    for (const { node, warnings } of wraps('x="5 5 5" y="20 40 60"')) {
      expect(node).toMatchObject({ text: 'A\nB\nC', x: 5, y: 10 });
      expect(node.style?.lineHeight).toBeCloseTo(2);
      expect(warnings).toEqual([]);
    }
    for (const { node } of wraps('x="5 15 5" y="20 20 40"')) expect(node.text).toBe('AB\nC');
  });

  it('stay on their line, moved off it, anywhere else, in a tspan or not', () => {
    for (const { node } of wraps('x="0 20 40" y="20 30 40"')) {
      expect(node.text).toBe('ABC');
      expect(glyphShifts(node)).toEqual([0, -1, -2]);
    }
    for (const { node } of wraps('x="5 5 5" y="60 40 20"')) {
      expect(node.text).toBe('ABC');
      expect(glyphShifts(node)).toEqual([0, 2, 4]);
    }
    for (const { node } of wraps('x="5 5" dx="0 3" y="20 40"', 'AB')) expect(node.text).toBe('AB');
  });

  it('keep the rest of a tspan\'s own dx and rotate lists past a line that opens inside it', () => {
    const { node } = text('<text font-size="10" x="5 5 5 5" y="20 20 40"><tspan rotate="10 20 30 40" dx="0 0 0 4">ABCD</tspan></text>');
    expect(node.text).toBe('AB\nCD');
    expect(node.runs?.map((r) => [r.text, r.rotate])).toEqual([['A', 10], ['B', 20], ['\nC', 30], ['D', 40]]);
  });
});

describe('a first tspan with an x and a y of its own', () => {
  it('places the text at both', () => {
    expect(text('<text font-size="10"><tspan x="10" y="20">A</tspan><tspan x="10" y="40">B</tspan></text>').node)
      .toMatchObject({ text: 'A\nB', x: 10, y: 10 });
  });
});

describe('uneven pitches over several lines each', () => {
  it('weigh each step by the lines it covers, keeping the span from first to last baseline', () => {
    const { node } = text('<text font-size="10" xml:space="preserve"><tspan x="0" y="0">A</tspan>'
      + '<tspan x="0" y="20" data-weasel-lines="2">B</tspan><tspan x="0" y="50">C</tspan></text>');
    expect(node.text).toBe('A\n\nB\nC');
    expect(node.style?.lineHeight).toBeCloseTo(5 / 3, 5);
  });
});

describe('a line count stated on a tspan holding others', () => {
  it('steps down before its first text, however deep that sits, past the breaks it names', () => {
    const { node } = text('<text x="0" y="20" font-size="10">A<tspan x="0" dy="40" data-weasel-lines="2" data-weasel-breaks="lf ls"><tspan><tspan>B</tspan></tspan>C</tspan></text>');
    expect(node.text).toBe('A\n\u2028BC');
    expect(node.style?.lineHeight).toBeCloseTo(2);
  });
});

describe('a stated step that does not move', () => {
  it('counts toward the mean pitch, keeping the span from first to last baseline', () => {
    const { node } = text('<text font-size="10"><tspan x="0" y="0">A</tspan><tspan x="0" y="0" data-weasel-lines="1">B</tspan>'
      + '<tspan x="0" y="20" data-weasel-lines="1">C</tspan></text>');
    expect(node.text).toBe('A\nB\nC');
    expect(node.style?.lineHeight).toBeCloseTo(1);
  });

  it('leaves the line height a text states, or its default, where no line moves', () => {
    const lines = '<tspan x="0" dy="0">A</tspan><tspan x="0" dy="0" data-weasel-lines="1">B</tspan>';
    expect(text(`<text data-weasel-line-height="1.5">${lines}</text>`).node.style?.lineHeight).toBe(1.5);
    expect(text(`<text>${lines}</text>`).node.style?.lineHeight).toBeUndefined();
  });
});

describe('a nested tspan whose xml:space differs from the text\'s', () => {
  const shifts = (node: SvgTextNode) => node.runs?.map((r) => [r.text, r.baselineShift]);

  it('counts the slots an outer list indexes in each part\'s own white space mode', () => {
    const collapsed = text('<text y="20" font-size="10" xml:space="preserve"><tspan dy="0 0 0 3">a<tspan xml:space="default">  b</tspan>c</tspan></text>');
    expect(shifts(collapsed.node)?.at(-1)).toEqual(['c', -0.3]);
    const kept = text('<text y="20" font-size="10"><tspan dy="0 0 0 3">a<tspan xml:space="preserve">  b</tspan>c</tspan></text>');
    expect(shifts(kept.node)).toEqual([['a', undefined], ['  ', undefined], ['b', -0.3], ['c', -0.3]]);
  });

  it('reads the text\'s own whole list where only a preserving tspan holds white space', () => {
    const { node, warnings } = text('<text y="20" font-size="10" dy="0 0 0 3">a<tspan xml:space="preserve">  b</tspan></text>');
    expect(warnings).toEqual([]);
    expect(shifts(node)?.at(-1)).toEqual(['b', -0.3]);
  });
});

describe('white space around the glyphs that place a line', () => {
  const shifts = (node: SvgTextNode) => node.runs?.map((r) => [r.text, r.baselineShift]);

  it('takes a no-break space as the glyph that settles the first baseline', () => {
    const { node, warnings } = text('<text x="0" y="20" dy="10 15" font-size="10">&#160;A</text>');
    expect(warnings).toEqual([]);
    expect(node.y).toBeCloseTo(20);
    expect(shifts(node)).toEqual([['\u00a0', undefined], ['A', -1.5]]);
  });

  it('opens a line after a no-break space alone in a tspan', () => {
    const { node } = text('<text font-size="10"><tspan x="0" y="10">&#160;</tspan><tspan x="0" y="30">A</tspan></text>');
    expect(node.text).toBe('\u00a0\nA');
    expect(node.style?.lineHeight).toBeCloseTo(2);
  });

  it('moves nothing by a tspan whose white space is all collapsed away', () => {
    const opening = text('<text y="10" font-size="10"><tspan x="50" dy="30" dx="5"> </tspan>A</text>').node;
    expect([opening.text, opening.x, opening.y]).toEqual(['A', 0, 0]);
    const inside = text('<text y="10" font-size="10">A <tspan x="0" dy="30"> </tspan>B</text>').node;
    expect([inside.text, inside.runs]).toEqual(['A B', undefined]);
    const ending = text('<text y="10" font-size="10">A<tspan x="0" dy="30"> </tspan></text>').node;
    expect([ending.text, ending.style?.lineHeight]).toEqual(['A', undefined]);
  });

  it('gives the text\'s own dx and dy to the first glyph kept, not to white space dropped before it', () => {
    const { node } = text('<text y="10" dx="5" dy="4" font-size="10"> <tspan dx="7" dy="2">A</tspan></text>');
    expect([node.x, node.y]).toEqual([7, 2]);
  });
});
