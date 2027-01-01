import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { registerFont, FIXTURE_FONT, setFontFallbackPolicy } from '@weasel-js/font';
import { _resetFontRegistryForTests } from '@weasel-js/font/test-seams';
import { bidi } from '@weasel-js/bidi';
import { registerBidi } from '@weasel-js/text';
import { parseSvg } from '../read/parse';
import { serializeSvg } from '../write/serialize';
import type { SvgTextNode } from '../types';

const text = (body: string): { node: SvgTextNode; warnings: string[] } => {
  const { nodes, warnings } = parseSvg(`<svg xmlns="http://www.w3.org/2000/svg">${body}</svg>`);
  return { node: nodes[0] as SvgTextNode, warnings };
};
const spacing = (node: SvgTextNode) => node.runs?.map((r) => [r.text, r.letterSpacing]);
/** Each glyph's letter spacing, whichever runs the glyphs fall in. */
const perGlyph = (node: SvgTextNode) => node.runs?.flatMap((r) => Array.from(r.text, () => r.letterSpacing));

describe('a first tspan with an x of its own', () => {
  it('starts the text at its x, not the text\'s', () => {
    expect(text('<text x="10" y="5"><tspan x="80">ABC</tspan></text>').node.x).toBe(80);
    expect(text('<text x="10" y="5">\n  <tspan x="80">ABC</tspan></text>').node.x).toBe(80);
    expect(text('<text x="10" y="5"><tspan x="80" dx="2">ABC</tspan></text>').node.x).toBe(82);
    expect(text('<text x="10" y="5">A<tspan x="80">BC</tspan></text>').node.x).toBe(10);
  });
});

describe('a tspan dx list read as letter spacing', () => {
  it('gives each glyph the shift of the glyph after it as extra advance', () => {
    const even = text('<text x="10" y="5"><tspan dx="0 2 2">abc</tspan></text>');
    expect(even.warnings).toEqual([]);
    expect(even.node.text).toBe('abc');
    expect(spacing(even.node)).toEqual([['ab', 2], ['c', undefined]]);

    const kerned = text('<text x="10" y="5"><tspan dx="0 1 -0.5 0 3">abcde</tspan></text>');
    expect(spacing(kerned.node)).toEqual([['a', 1], ['b', -0.5], ['c', undefined], ['d', 3], ['e', undefined]]);
  });

  it('stops at the end of a list shorter than the text', () => {
    expect(spacing(text('<text><tspan dx="0 2">abcd</tspan></text>').node)).toEqual([['a', 2], ['bcd', undefined]]);
  });

  it('leaves unused a value past the tspan\'s last glyph', () => {
    const { node, warnings } = text('<text x="10" y="5"><tspan dx="0 20">A</tspan><tspan>B</tspan></text>');
    expect(warnings).toEqual([]);
    expect(node.text).toBe('AB');
    expect(node.runs?.some((r) => r.letterSpacing !== undefined) ?? false).toBe(false);
  });

  it('lands a leading shift on the glyph before the tspan', () => {
    const { node, warnings } = text('<text x="10" y="5">ab<tspan dx="4">cd</tspan></text>');
    expect(warnings).toEqual([]);
    expect(spacing(node)).toEqual([['a', undefined], ['b', 4], ['cd', undefined]]);
    expect(node.text).toBe('abcd');
  });

  it('moves the text by a leading shift that opens it', () => {
    const { node, warnings } = text('<text x="10" y="5"><tspan dx="3 1">ab</tspan></text>');
    expect(warnings).toEqual([]);
    expect(node.x).toBeCloseTo(13);
    expect(spacing(node)).toEqual([['a', 1], ['b', undefined]]);
  });

  it('adds to the letter spacing already in force', () => {
    const { node } = text('<text letter-spacing="1"><tspan dx="0 2">ab</tspan><tspan letter-spacing="5" dx="0 2">cd</tspan></text>');
    expect(spacing(node)).toEqual([['a', 3], ['b', undefined], ['c', 7], ['d', 5]]);
  });

  it('reads a shift in ems of the tspan font size', () => {
    expect(spacing(text('<text font-size="10"><tspan dx="0 0.5em">ab</tspan></text>').node)).toEqual([['a', 5], ['b', undefined]]);
  });

  it('reads a shift in ems of the size a <use> gives the tspan', () => {
    const used = (tspan: string) =>
      text(`<defs><text id="t">${tspan}</text></defs><use href="#t" font-size="30"/>`).node;
    const runsOf = (n: SvgTextNode | { kind: string; children?: unknown[] }): SvgTextNode =>
      (n.kind === 'group' ? runsOf((n as { children: SvgTextNode[] }).children[0]!) : n) as SvgTextNode;
    expect(spacing(runsOf(used('<tspan dx="0 1em">ab</tspan>')))).toEqual([['a', 30], ['b', undefined]]);
    expect(spacing(runsOf(used('<tspan font-size="10" dx="0 1em"><tspan>a</tspan>b</tspan>')))).toEqual([['a', 10], ['b', undefined]]);
  });

  it('survives export and import', () => {
    const { node } = text('<text x="10" y="5"><tspan dx="0 2 2">abc</tspan></text>');
    const back = parseSvg(serializeSvg([node])).nodes[0] as SvgTextNode;
    expect(spacing(back)).toEqual([['ab', 2], ['c', undefined]]);
  });

  it('says so where a leading shift opens a later line, which the model starts at the box edge', () => {
    const { node, warnings } = text('<text><tspan x="0" dy="0">A</tspan><tspan x="0" dy="20" dx="3 1">BC</tspan></text>');
    expect(node.text).toBe('A\nBC');
    expect(warnings).toEqual([expect.stringMatching(/dx="3 1"/)]);
    expect(spacing(node)).toEqual([['A', undefined], ['\nB', 1], ['C', undefined]]);
  });

  it('reads a lone first value over white space SVG collapses, which cannot move the glyph it names', () => {
    const spaced = text('<text x="0" y="20">Hello<tspan dx="4">\n  world</tspan></text>');
    expect(spaced.warnings).toEqual([]);
    expect(spacing(spaced.node)).toEqual([['Hell', undefined], ['o', 4], [' world', undefined]]);
    const own = text('<text x="0" y="20" dx="10">\n    Label\n  </text>');
    expect(own.warnings).toEqual([]);
    expect(own.node).toMatchObject({ x: text('<text x="0" y="20" dx="10">Label</text>').node.x });
  });

  it('counts a list by the characters collapsing white space keeps', () => {
    const { node, warnings } = text('<text><tspan dx="0 2 3"> a  b</tspan></text>');
    expect(warnings).toEqual([]);
    expect(spacing(node)).toEqual([['a', 2], [' ', 3], ['b', undefined]]);
  });

  it('reads a list over white space xml:space="preserve" keeps, on a tspan or the text', () => {
    const tspan = text('<text xml:space="preserve"><tspan dx="0 0 2 2">a  b</tspan></text>');
    expect(tspan.warnings).toEqual([]);
    expect(spacing(tspan.node)).toEqual([['a', undefined], ['  ', 2], ['b', undefined]]);
    const own = text('<text dx="0 0 2 2" xml:space="preserve">a  b</text>');
    expect(own.warnings).toEqual([]);
    expect(spacing(own.node)).toEqual([['a', undefined], ['  ', 2], ['b', undefined]]);
  });

  it('reads a dx list on a text holding only text, the same way', () => {
    const { node, warnings } = text('<text x="10" y="5" dx="3 1 2">abc</text>');
    expect(warnings).toEqual([]);
    expect(node.x).toBeCloseTo(13);
    expect(node.text).toBe('abc');
    expect(spacing(node)).toEqual([['a', 1], ['b', 2], ['c', undefined]]);
  });
});

// FIXTURE_FONT at 32: A advances 23 and B 22, and A kerns -1 before B, so 'ABA' lays its glyphs at 0, 22 and 44.
describe('a per-glyph x list, where a loaded face measures the glyphs', () => {
  const realFetch = global.fetch;
  const realBitmap = global.createImageBitmap;
  beforeEach(async () => {
    _resetFontRegistryForTests();
    global.fetch = vi.fn().mockImplementation((url: string) => url.endsWith('.json')
      ? Promise.resolve({ ok: true, json: () => Promise.resolve(FIXTURE_FONT) })
      : Promise.resolve({ ok: true, blob: () => Promise.resolve(new Blob([new Uint8Array(3)], { type: 'image/png' })) })) as typeof fetch;
    global.createImageBitmap = vi.fn().mockResolvedValue({ width: 512, height: 512, close: vi.fn() } as unknown as ImageBitmap);
    await registerFont('inter', {}, '/f/inter.json', '/f/inter.png');
  });
  afterEach(() => {
    _resetFontRegistryForTests();
    global.fetch = realFetch;
    global.createImageBitmap = realBitmap;
  });
  const set = (attrs: string, body = 'ABA') =>
    text(`<text font-family="inter" font-size="32" y="40"><tspan ${attrs}>${body}</tspan></text>`);

  it('fits positions using the zero size of inherited runs', () => {
    const { node, warnings } = text('<text font-family="inter" font-size="0" x="0 50">A<tspan font-size="32">B</tspan></text>');
    expect(warnings).toEqual([]);
    expect(perGlyph(node)?.[0]).toBe(50);
  });

  it('warns when only some glyph positions can be measured', () => {
    setFontFallbackPolicy('none');
    const parsed = text('<text font-family="inter" x="0 40 80">A中B</text>');
    expect(parsed.warnings).toEqual([expect.stringMatching(/no loaded face measures its glyphs/)]);
    expect(parsed.node.runs).toBeUndefined();
  });

  it('reads each position as the spacing that puts the glyph there', () => {
    const { node, warnings } = set('x="0 30 50"');
    expect(warnings).toEqual([]);
    expect(spacing(node)).toEqual([['A', 8], ['B', -2], ['A', undefined]]);
  });

  it('lets the glyphs past a short list flow on', () => {
    expect(spacing(set('x="0 30"').node)).toEqual([['A', 8], ['BA', undefined]]);
  });

  it('adds a dx list on top of the positions', () => {
    expect(spacing(set('x="0 30 50" dx="0 1"').node)).toEqual([['A', 9], ['B', -3], ['A', undefined]]);
  });

  it('reads the list on a text holding only text the same way', () => {
    const { node, warnings } = text('<text font-family="inter" font-size="32" x="5 35 55" y="40">ABA</text>');
    expect(warnings).toEqual([]);
    expect(node.x).toBeCloseTo(5);
    expect(spacing(node)).toEqual([['A', 8], ['B', -2], ['A', undefined]]);
  });

  it('reads a text\'s list through its tspans, measuring the glyphs across runs', () => {
    const { node, warnings } = text('<text font-family="inter" font-size="32" x="5 35 55" y="40">A<tspan fill="red">BA</tspan></text>');
    expect(warnings).toEqual([]);
    expect(node.x).toBeCloseTo(5);
    expect(node.text).toBe('ABA');
    expect(spacing(node)).toEqual([['A', 8], ['B', -2], ['A', undefined]]);
  });

  it('measures each glyph in its own run\'s size', () => {
    // B at 16 advances 11, half of what it does at 32.
    const { node, warnings } = text('<text font-family="inter" font-size="32" x="0 30 50" y="40">A<tspan font-size="16">B</tspan>A</text>');
    expect(warnings).toEqual([]);
    expect(spacing(node)).toEqual([['A', 8], ['B', 9], ['A', undefined]]);
  });

  it('adds the text\'s dx list on top of its positions', () => {
    const { node } = text('<text font-family="inter" font-size="32" x="0 30 50" dx="0 1" y="40">A<tspan fill="red">BA</tspan></text>');
    expect(spacing(node)).toEqual([['A', 9], ['B', -3], ['A', undefined]]);
  });

  it('takes each glyph\'s x from its own tspan where that has one, and from the text past the tspan\'s list', () => {
    const agrees = text('<text font-family="inter" font-size="32" x="0 30 50" y="40">A<tspan x="30">BA</tspan></text>');
    expect(agrees.warnings).toEqual([]);
    expect(spacing(agrees.node)).toEqual([['A', 8], ['B', -2], ['A', undefined]]);
    const own = text('<text font-family="inter" font-size="32" x="0 30 50" y="40">A<tspan x="40 60">BA</tspan></text>');
    expect(own.warnings).toEqual([]);
    expect(spacing(own.node)).toEqual([['A', 18], ['B', -2], ['A', undefined]]);
  });

  it('adds a tspan\'s own dx list to the text\'s positions', () => {
    const { node, warnings } = text('<text font-family="inter" font-size="32" x="0 30 50" y="40">A<tspan dx="0 3">BA</tspan></text>');
    expect(warnings).toEqual([]);
    expect(spacing(node)).toEqual([['A', 8], ['B', 1], ['A', undefined]]);
  });

  it('reads an em in a tspan\'s dx at the size a <use> gives it, folded into the text\'s positions', () => {
    const { node, warnings } = text('<defs><text id="t" font-family="inter" x="0 30 50" y="40">A<tspan dx="0 0.125em">BA</tspan></text></defs>'
      + '<use href="#t" font-size="32"/>');
    expect(warnings).toEqual([]);
    const leaf = (n: { kind: string; children?: unknown[] }): SvgTextNode =>
      (n.kind === 'group' ? leaf((n.children as { kind: string }[])[0]!) : n) as SvgTextNode;
    expect(spacing(leaf(node))).toEqual([['A', 8], ['B', 2], ['A', undefined]]);
  });

  // B advances 22 and A 23 with no kerning between them in that order, so each chunk's advance is its glyphs'.
  it('centers each glyph an absolute x places on its own x, under text-anchor="middle"', () => {
    const { node, warnings } = text('<text font-family="inter" font-size="32" text-anchor="middle" x="40 100" y="40">BA</text>');
    expect(warnings).toEqual([]);
    // B spans 29 to 51, centered on 40; A spans 88.5 to 111.5, centered on 100.
    expect(node.x).toBeCloseTo(29);
    expect(spacing(node)).toEqual([['B', 37.5], ['A', undefined]]);
  });

  it('ends each glyph an absolute x places at its own x, under text-anchor="end"', () => {
    const { node } = text('<text font-family="inter" font-size="32" text-anchor="end" x="40 100" y="40">BA</text>');
    expect(node.x).toBeCloseTo(18);
    expect(spacing(node)).toEqual([['B', 37], ['A', undefined]]);
  });

  it('takes no kerning against the next chunk into a chunk it anchors, and keeps its letter spacing', () => {
    // A advances 23, kerned to 22 before B: A spans 28.5 to 51.5, and B 89 to 111.
    const { node } = text('<text font-family="inter" font-size="32" text-anchor="middle" x="40 100" y="40">AB</text>');
    expect(node.x).toBeCloseTo(28.5);
    expect(spacing(node)).toEqual([['A', 38.5], ['B', undefined]]);
    const spaced = text('<text font-family="inter" font-size="32" letter-spacing="2" text-anchor="end" x="40 100" y="40">AB</text>');
    expect(spaced.node.x).toBeCloseTo(15);
  });

  it('measures each line alone where one opens at a stated count and no step down', () => {
    const line = (attrs: string) => text('<text font-family="inter" font-size="32" x="20" y="40" text-anchor="middle">'
      + `BAB<tspan x="200" ${attrs}>A</tspan></text>`);
    const flat = line('dy="0" data-weasel-lines="1"');
    expect(flat.warnings).toEqual([expect.stringMatching(/starts at the box edge/)]);
    expect(flat.node.text).toBe('BAB\nA');
    expect(flat.node.x).toBeCloseTo(line('dy="40"').node.x);
    expect(perGlyph(flat.node)?.every((v) => v === undefined) ?? true).toBe(true);
  });

  it('leaves a start anchor where it was', () => {
    const { node } = text('<text font-family="inter" font-size="32" x="40 100" y="40">BA</text>');
    expect(node.x).toBeCloseTo(40);
    expect(spacing(node)).toEqual([['B', 38], ['A', undefined]]);
  });

  it('anchors a chunk of several glyphs over all of them, through the runs after a tspan x on the line', () => {
    // B ends at 100; "ABA" from the tspan's x on runs 22 + 22 + 23 and ends at 200, so it starts at 133.
    const { node, warnings } = text('<text font-family="inter" font-size="32" text-anchor="end" x="100" y="40">B<tspan x="200">AB</tspan>A</text>');
    expect(warnings).toEqual([]);
    expect(node.x).toBeCloseTo(78);
    expect(perGlyph(node)).toEqual([33, undefined, undefined, undefined]);
  });

  it('anchors the last chunk a first tspan\'s own list starts over the text after the tspan', () => {
    // B centered on 40 spans 29 to 51; "AB" runs 44 centered on 100, from 78.
    const { node, warnings } = text('<text font-family="inter" font-size="32" text-anchor="middle" y="40"><tspan x="40 100">BA</tspan>B</text>');
    expect(warnings).toEqual([]);
    expect(node.x).toBeCloseTo(29);
    expect(perGlyph(node)).toEqual([27, undefined, undefined]);
  });

  it('reads a text\'s list through a tspan with an x and a dy that leave the pen on the line', () => {
    const { node, warnings } = text('<text font-family="inter" font-size="32" x="0 30 50" y="40">A<tspan x="30" dy="0">BA</tspan></text>');
    expect(warnings).toEqual([]);
    expect(spacing(node)).toEqual([['A', 8], ['B', -2], ['A', undefined]]);
  });

  it('measures a text\'s list one line at a time where a tspan it reaches opens a line', () => {
    // B opens the second line at the box edge; A, at 50, sits 28 past where B leaves it.
    const { node, warnings } = text('<text font-family="inter" font-size="32" x="0 30 50 0" y="40">A<tspan x="0" dy="40">BA</tspan></text>');
    expect(warnings).toEqual([]);
    expect(node.text).toBe('A\nBA');
    expect(spacing(node)).toEqual([['A', undefined], ['\nB', 28], ['A', undefined]]);
  });

  it('reads a tspan x that stays on the line, and a y that does not move it, as spacing on that line', () => {
    const { node, warnings } = text('<text font-family="inter" font-size="32" x="0 30 99" y="40">AB<tspan x="70" y="40">A</tspan></text>');
    expect(warnings).toEqual([]);
    expect(node.text).toBe('ABA');
    expect(spacing(node)).toEqual([['A', 8], ['B', 18], ['A', undefined]]);
  });

  it('reads a lone tspan x on the line it shares as spacing, with no x list on the text', () => {
    const { node, warnings } = text('<text font-family="inter" font-size="32" y="40">AB<tspan x="70">A</tspan></text>');
    expect(warnings).toEqual([]);
    expect(node.text).toBe('ABA');
    expect(spacing(node)).toEqual([['A', undefined], ['B', 26], ['A', undefined]]);
  });

  it('reads a tspan\'s own list on a line it opens, measured on that line', () => {
    const { node, warnings } = text('<text font-family="inter" font-size="32" x="0 30 99" y="40">AB<tspan x="0 30" y="80">BA</tspan></text>');
    expect(warnings).toEqual([]);
    expect(node.text).toBe('AB\nBA');
    expect(spacing(node)).toEqual([['A', 8], ['B', undefined], ['\nB', 8], ['A', undefined]]);
  });

  it('measures a tab at the size data-weasel-tab-size gives it', () => {
    const tabbed = (attrs: string) => text(`<text font-family="inter" font-size="32" y="40" x="0 30 200" xml:space="preserve" ${attrs}>A&#9;B</text>`).node;
    const saved = tabbed('tab-size="8" data-weasel-tab-size="2"');
    expect(saved.style?.tabSize).toBe(2);
    expect(perGlyph(saved)).toEqual(perGlyph(tabbed('tab-size="2"')));
    expect(perGlyph(saved)).not.toEqual(perGlyph(tabbed('tab-size="8"')));
  });

  it('reads an em in the lists of a text of no size as nothing', () => {
    const { node, warnings } = text('<text font-family="inter" font-size="0" x="1em 2em" y="40"><tspan font-size="32">AB</tspan></text>');
    expect(warnings).toEqual([]);
    expect(node.x).toBe(0);
    expect(perGlyph(node)).toEqual(perGlyph(text('<text font-family="inter" font-size="0" x="0 0" y="40"><tspan font-size="32">AB</tspan></text>').node));
  });

  it.each([
    ['opening', '  A<tspan>B</tspan>', 'A<tspan>B</tspan>'],
    ['closing', 'A<tspan>B</tspan>\n', 'A<tspan>B</tspan>'],
    ['doubled', 'A  <tspan>B</tspan>', 'A <tspan>B</tspan>'],
    ['lone, between tspans', '<tspan>A</tspan> <tspan>B</tspan>', 'A <tspan>B</tspan>'],
  ])('places the same glyphs over %s white space as over what it collapses to', (_, body, kept) => {
    const read = (on: string, space: string, inner: string) => {
      const list = 'x="0 30 70"';
      return text(`<text font-family="inter" font-size="32" y="40"${space} ${on === 'text' ? list : ''}>`
        + `${on === 'text' ? inner : `<tspan ${list}>${inner}</tspan>`}</text>`);
    };
    for (const on of ['text', 'tspan']) {
      const { node, warnings } = read(on, '', body);
      expect(warnings).toEqual([]);
      expect(perGlyph(node)?.[0]).toBeGreaterThan(0);
      expect(perGlyph(node)).toEqual(perGlyph(read(on, ' xml:space="preserve"', kept).node));
    }
  });
});

describe('a per-glyph x list with no face loaded', () => {
  it('is left unread on a text holding tspans, and says why', () => {
    const { warnings } = text('<text font-size="32" x="0 30 50">A<tspan fill="red">BA</tspan></text>');
    expect(warnings).toEqual([expect.stringMatching(/<text x="0 30 50"> positions each glyph; only the first value is read: no loaded face/)]);
  });

  it('says so where a lone tspan x on the line it shares is left unread', () => {
    const { warnings } = text('<text font-size="32" y="40">AB<tspan x="70">A</tspan></text>');
    expect(warnings).toEqual([expect.stringMatching(/<tspan x="70"> places a glyph on the line before it; it is not read: no loaded face/)]);
  });

  it('is left unread, and says so', () => {
    const { node, warnings } = text('<text font-size="32"><tspan x="0 30 50">ABA</tspan></text>');
    expect(warnings).toEqual([expect.stringMatching(/x="0 30 50"> positions each glyph; only the first value is read/)]);
    expect(node.runs).toBeUndefined();
  });
});

describe('a dx list on a text holding tspans', () => {
  it('hands each value to the glyph it counts to, through the text and its tspans', () => {
    const { node, warnings } = text('<text x="10" y="5" dx="3 1 2 4">ab<tspan font-weight="700">cd</tspan></text>');
    expect(warnings).toEqual([]);
    expect(node.x).toBeCloseTo(13);
    expect(node.text).toBe('abcd');
    expect(spacing(node)).toEqual([['a', 1], ['b', 2], ['c', 4], ['d', undefined]]);
  });

  it('lets a tspan\'s own values replace the text\'s where it has them', () => {
    const { node } = text('<text dx="0 1 1 1">ab<tspan dx="5">cd</tspan></text>');
    expect(spacing(node)).toEqual([['a', 1], ['b', 5], ['c', 1], ['d', undefined]]);
  });

  it('counts the list by the characters collapsing white space keeps', () => {
    const { node, warnings } = text('<text dx="0 1">\n  <tspan>ab</tspan>\n</text>');
    expect(warnings).toEqual([]);
    expect(spacing(node)).toEqual([['a', 1], ['b', undefined]]);
  });
});

// The fixture's A and B again as Hebrew alef and bet, so 'אבא' lays out right to
// left with the same advances and kerning, its glyphs' right edges at 0, -22 and -44.
describe('glyph lists in right-to-left text', () => {
  const realFetch = global.fetch;
  const realBitmap = global.createImageBitmap;
  const hebrew: Record<number, number> = { 65: 0x5d0, 66: 0x5d1 };
  const font = {
    ...FIXTURE_FONT,
    chars: [...FIXTURE_FONT.chars, ...FIXTURE_FONT.chars.map((c) => ({ ...c, id: hebrew[c.id]! }))],
    kernings: [
      ...FIXTURE_FONT.kernings,
      ...FIXTURE_FONT.kernings.map((k) => ({ ...k, first: hebrew[k.first]!, second: hebrew[k.second]! })),
    ],
  };
  let unregister: (() => void) | null = null;
  beforeEach(async () => {
    _resetFontRegistryForTests();
    global.fetch = vi.fn().mockImplementation((url: string) => url.endsWith('.json')
      ? Promise.resolve({ ok: true, json: () => Promise.resolve(font) })
      : Promise.resolve({ ok: true, blob: () => Promise.resolve(new Blob([new Uint8Array(3)], { type: 'image/png' })) })) as typeof fetch;
    global.createImageBitmap = vi.fn().mockResolvedValue({ width: 512, height: 512, close: vi.fn() } as unknown as ImageBitmap);
    await registerFont('inter', {}, '/f/inter.json', '/f/inter.png');
  });
  afterEach(() => {
    unregister?.();
    unregister = null;
    _resetFontRegistryForTests();
    global.fetch = realFetch;
    global.createImageBitmap = realBitmap;
  });
  const rtl = (attrs: string, body = 'אבא') =>
    text(`<text direction="rtl" font-family="inter" font-size="32" x="100" y="40"><tspan ${attrs}>${body}</tspan></text>`);

  it('reads a dx toward +x as narrowing the gap before the glyph', () => {
    unregister = registerBidi(bidi);
    const { node, warnings } = rtl('dx="0 2"');
    expect(warnings).toEqual([]);
    expect(spacing(node)).toEqual([['א', -2], ['בא', undefined]]);
  });

  it('reads each x position as the spacing that puts the glyph\'s right edge there', () => {
    unregister = registerBidi(bidi);
    const { node, warnings } = rtl('x="100 70 50"');
    expect(warnings).toEqual([]);
    expect(spacing(node)).toEqual([['א', 8], ['ב', -2], ['א', undefined]]);
  });

  it('centers each glyph an absolute x places on its own x, reading right to left', () => {
    unregister = registerBidi(bidi);
    const { node, warnings } = text('<text direction="rtl" text-anchor="middle" font-family="inter" font-size="32" x="100 40" y="40">בא</text>');
    expect(warnings).toEqual([]);
    // ב spans 89 to 111, centered on 100; א spans 28.5 to 51.5, centered on 40.
    expect(node.x).toBeCloseTo(28.5);
    expect(spacing(node)).toEqual([['ב', 37.5], ['א', undefined]]);
  });

  it('ends each glyph an absolute x places at its own x, reading right to left', () => {
    unregister = registerBidi(bidi);
    // text-anchor="end" in right-to-left text is each chunk's left edge: ב spans 100 to 122, א 40 to 63.
    const { node } = text('<text direction="rtl" text-anchor="end" font-family="inter" font-size="32" x="100 40" y="40">בא</text>');
    expect(node.x).toBeCloseTo(40);
    expect(spacing(node)).toEqual([['ב', 37], ['א', undefined]]);
  });

  it('moves the whole text toward +x by a leading shift', () => {
    unregister = registerBidi(bidi);
    const plain = rtl('').node;
    const moved = rtl('dx="3"').node;
    expect(moved.x - plain.x).toBeCloseTo(3);
  });

  it('is left unread, and says so, where a glyph reads left to right', () => {
    unregister = registerBidi(bidi);
    const { node, warnings } = rtl('dx="0 2"', 'אA');
    expect(warnings).toEqual([expect.stringMatching(/<tspan dx="0 2"> is not read: .* every glyph reads right to left/)]);
    expect(node.runs).toBeUndefined();
  });

  it('moves the whole text by a leading shift with no bidi engine or face to lay it, and keeps that where the rest is refused', () => {
    _resetFontRegistryForTests();
    const plain = rtl('').node;
    const lone = rtl('dx="12"');
    expect(lone.warnings).toEqual([]);
    expect(lone.node.x - plain.x).toBeCloseTo(12);
    const refused = rtl('dx="12 2"');
    expect(refused.warnings).toEqual([expect.stringMatching(/<tspan dx="12 2"> is read only to its first value, which moves the line: .* reads right to left/)]);
    expect(refused.node.x - plain.x).toBeCloseTo(12);
    expect(refused.node.runs).toBeUndefined();
  });

  it('is left unread in left-to-right text, and says so, where a glyph reads right to left', () => {
    unregister = registerBidi(bidi);
    const { node, warnings } = text('<text font-family="inter" font-size="32" x="10" y="40"><tspan dx="0 0 2">Aאב</tspan></text>');
    expect(warnings).toEqual([expect.stringMatching(/<tspan dx="0 0 2"> is not read: .* every glyph reads left to right/)]);
    expect(node.runs).toBeUndefined();
  });

  it('says a left-to-right text\'s x list needs its glyphs to read left to right', () => {
    unregister = registerBidi(bidi);
    const { warnings } = text('<text direction="ltr" font-family="inter" font-size="32" x="10 30 50 70" y="40">AB<tspan>אב</tspan></text>');
    expect(warnings).toEqual([expect.stringMatching(/in left-to-right text .* every glyph reads left to right/)]);
  });

  it('is left unread, and says so, with no bidi engine to say which way the glyphs read', () => {
    const { node, warnings } = rtl('dx="0 2"');
    expect(warnings).toEqual([expect.stringMatching(/<tspan dx="0 2"> is not read: .* every glyph reads right to left/)]);
    expect(node.runs).toBeUndefined();
  });
});

it('takes the first glyph’s x after an empty line marker', () => {
  expect(text('<text x="10"><tspan x="100" data-weasel-lines="1"/><tspan x="20">A</tspan></text>').node.x).toBe(20);
});

it.each(['', ' xml:space="preserve"'])('keeps an explicit trailing line with whitespace attributes %s', (space) => {
  expect(text(`<text${space}>A<tspan x="0" dy="19" data-weasel-lines="1"/></text>`).node.text).toBe('A\n');
});

it('warns when a later line starts at an x different from the first line', () => {
  const parsed = text('<text x="10" y="20">A<tspan x="40" y="40">B</tspan></text>');
  expect(parsed.node.text).toBe('A\nB');
  expect(parsed.warnings).toEqual([expect.stringMatching(/starts at the box edge/)]);
});
