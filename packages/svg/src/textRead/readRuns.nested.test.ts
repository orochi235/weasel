import { describe, it, expect } from 'vitest';
import { parseSvg } from '../read/parse';
import type { SvgTextNode } from '../types';

function runsOf(body: string) {
  const parsed = parseSvg(`<svg xmlns="http://www.w3.org/2000/svg">${body}</svg>`);
  const node = parsed.nodes[0] as SvgTextNode;
  return { runs: node.runs ?? [], text: node.text, warnings: parsed.warnings };
}

const runWith = <R extends { text: string }>(runs: readonly R[], text: string): R | undefined => runs.find((r) => r.text === text);

describe('a <tspan> inside a <tspan>', () => {
  it('takes its own fill and dy over its parent tspan\'s weight', () => {
    const { runs, warnings } = runsOf('<text><tspan font-weight="bold">a<tspan fill="red" dy="5">b</tspan></tspan></text>');
    expect(runs.map((r) => r.text).join('')).toBe('ab');
    const a = runWith(runs, 'a');
    const b = runWith(runs, 'b');
    expect(a).toMatchObject({ bold: true });
    expect(a?.fill).toBeUndefined();
    expect(a?.baselineShift ?? 0).toBe(0);
    expect(b).toMatchObject({ bold: true, fill: { paint: { kind: 'solid', color: '#ff0000' } } });
    expect(b?.baselineShift).toBeLessThan(0);
    expect(warnings).toEqual([]);
  });

  it('gives the text after it back its parent tspan\'s styling', () => {
    const { runs } = runsOf('<text><tspan font-weight="bold">a<tspan fill="red">b</tspan>c</tspan></text>');
    expect(runWith(runs, 'c')).toMatchObject({ bold: true });
    expect(runWith(runs, 'c')?.fill).toBeUndefined();
  });

  it('overrides its parent tspan\'s weight with its own', () => {
    const { runs } = runsOf('<text><tspan font-weight="bold">a<tspan font-weight="normal">b</tspan></tspan></text>');
    expect(runWith(runs, 'b')?.bold).toBeUndefined();
    expect(runWith(runs, 'b')?.fontWeight).toBe(400);
  });

  it('moves its glyphs by its parent\'s lists where it has none of its own', () => {
    const { runs } = runsOf('<text><tspan dy="0 5">a<tspan fill="red">b</tspan></tspan></text>');
    expect(runWith(runs, 'a')?.baselineShift ?? 0).toBe(0);
    expect(runWith(runs, 'b')?.baselineShift).toBeLessThan(0);
  });

  it('turns its glyphs by its parent\'s rotate, whose last value goes on', () => {
    const { runs } = runsOf('<text><tspan rotate="10 20">a<tspan fill="red">bc</tspan></tspan></text>');
    expect(runWith(runs, 'a')?.rotate).toBe(10);
    expect(runWith(runs, 'bc')?.rotate).toBe(20);
  });

  it('reads a tspan nested two deep through both its parents', () => {
    const { runs, warnings } = runsOf(
      '<text><tspan font-style="italic">a<tspan font-weight="bold">b<tspan fill="red">c</tspan></tspan></tspan></text>',
    );
    expect(runWith(runs, 'c')).toMatchObject({ italic: true, bold: true, fill: { paint: { color: '#ff0000' } } });
    expect(warnings).toEqual([]);
  });

  it('still reports another element inside a tspan, read as its text', () => {
    const { text, warnings } = runsOf('<text><tspan>a<span>b</span></tspan></text>');
    expect(text).toBe('ab');
    expect(warnings.some((w) => w.includes('<span>'))).toBe(true);
  });

  it('reads CDATA inside it as text that takes its place in the lists', () => {
    const { runs, text } = runsOf('<text><tspan rotate="10 20 30"><![CDATA[ab]]><tspan fill="red">c</tspan></tspan></text>');
    expect(text).toBe('abc');
    expect(runWith(runs, 'c')?.rotate).toBe(30);
  });

  it('leaves out a tspan under display:none, which takes no place in the lists', () => {
    const { runs, text } = runsOf('<text><tspan rotate="10 20">A<tspan style="display:none">X</tspan>B</tspan></text>');
    expect(text).toBe('AB');
    expect(runWith(runs, 'B')?.rotate).toBe(20);
  });

  it('reads its parent\'s rotate as SVG numbers, as a tspan holding only text does', () => {
    expect(runWith(runsOf('<text><tspan rotate="10-20">A<tspan>B</tspan></tspan></text>').runs, 'B')?.rotate).toBe(-20);
    const { runs, warnings } = runsOf('<text rotate="5"><tspan rotate="10 x">A<tspan>B</tspan></tspan></text>');
    expect(runs.every((r) => r.rotate === 5)).toBe(true);
    expect(warnings).toEqual([expect.stringMatching(/<tspan rotate="10 x"> is not read/)]);
  });

  it('gives white space SVG collapses no place in its parent\'s lists', () => {
    const { runs, text } = runsOf('<text><tspan rotate="10 20">  A<tspan fill="red">B</tspan></tspan></text>');
    expect(text).toBe('AB');
    expect(runWith(runs, 'A')?.rotate).toBe(10);
    expect(runWith(runs, 'B')?.rotate).toBe(20);
  });
});

describe('the children of a <text>', () => {
  it('read CDATA as text', () => {
    expect(runsOf('<text><![CDATA[a]]><tspan>b</tspan></text>').text).toBe('ab');
  });

  it('leave out a tspan under display:none', () => {
    expect(runsOf('<text>A<tspan display="none">X</tspan>B</text>').text).toBe('AB');
  });
});

describe('a link inside a <text>, read as its text', () => {
  const HIDDEN = { fill: null, stroke: {} };

  it('takes its place and paints nothing where it is hidden, in a tspan or not', () => {
    for (const body of ['A<a visibility="hidden">B</a>C', '<tspan>A<a visibility="hidden">B</a>C</tspan>']) {
      const { runs, text } = runsOf(`<text>${body}</text>`);
      expect(text).toBe('ABC');
      expect(runWith(runs, 'B')).toMatchObject(HIDDEN);
      expect(runWith(runs, 'A')?.fill).toBeUndefined();
      expect(runWith(runs, 'C')?.fill).toBeUndefined();
    }
  });

  it('paints only the parts of it that are visible', () => {
    for (const [open, close] of [['', ''], ['<tspan rotate="1 2 3 4">', '</tspan>']]) {
      const { runs, text } = runsOf(`<text>${open}A<a>B<tspan visibility="hidden">C</tspan></a>D${close}</text>`);
      expect(text).toBe('ABCD');
      expect(runs.map((r) => r.fill === null)).toEqual([false, false, true, false]);
      if (open) expect(runs.map((r) => r.rotate)).toEqual([1, 2, 3, 4]);
    }
    const { runs } = runsOf('<text visibility="hidden">A<a>B<tspan visibility="visible">C</tspan></a></text>');
    expect(runWith(runs, 'B')).toMatchObject(HIDDEN);
    expect(runWith(runs, 'C')?.fill).toBeUndefined();
  });
});

it.each([
  '<a>A<tspan xml:space="preserve">B </tspan></a>',
  '<tspan><a>A<tspan xml:space="preserve">B </tspan></a></tspan>',
])('keeps preserved trailing whitespace inside flattened text %s', (body) => {
  expect(runsOf(`<text>${body}</text>`).text).toBe('AB ');
});

it('warns when a descendant’s white-space folds line breaks', () => {
  const { text, warnings } = runsOf('<text><tspan style="white-space:pre-line">A&#10;B</tspan></text>');
  expect(text).toBe('A B');
  expect(warnings).toEqual([expect.stringMatching(/line breaks fold to spaces/)]);
});
