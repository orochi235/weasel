import { describe, expect, it } from 'vitest';
import { SCRIPT_METRICS } from '@weasel-js/text';
import { parseSvg } from '../read/parse';
import { raiseRuns } from './glyphRises';
import { serializeSvg } from '../write/serialize';
import type { SvgTextNode } from '../types';

const text = (body: string): { node: SvgTextNode; warnings: string[] } => {
  const { nodes, warnings } = parseSvg(`<svg xmlns="http://www.w3.org/2000/svg">${body}</svg>`);
  return { node: nodes[0] as SvgTextNode, warnings };
};
const shifts = (node: SvgTextNode) => node.runs?.map((r) => [r.text, r.baselineShift]);

describe('glyphs moved off their line, read as baseline shift', () => {
  it('reads a tspan dy list as a rise that carries on to the glyphs after', () => {
    const { node, warnings } = text('<text x="10" y="5" font-size="10"><tspan dy="0 3 0">abc</tspan></text>');
    expect(warnings).toEqual([]);
    expect(node.text).toBe('abc');
    expect(shifts(node)).toEqual([['a', undefined], ['bc', -0.3]]);
  });

  it('raises a tspan moved by dy without an x, and the text after it, until it moves back', () => {
    const carried = text('<text x="10" y="20" font-size="10">a<tspan dy="-5">b</tspan>c</text>');
    expect(carried.warnings).toEqual([]);
    expect(carried.node.text).toBe('abc');
    expect(shifts(carried.node)).toEqual([['a', undefined], ['b', 0.5], ['c', 0.5]]);
    const back = text('<text x="10" y="20" font-size="10">a<tspan dy="-5">b</tspan><tspan dy="5">c</tspan></text>');
    expect(shifts(back.node)).toEqual([['a', undefined], ['b', 0.5], ['c', undefined]]);
  });

  it('reads a y without an x, and a y list, against the line', () => {
    const placed = text('<text y="20" font-size="10">a<tspan y="12">b</tspan></text>');
    expect(placed.warnings).toEqual([]);
    expect(shifts(placed.node)).toEqual([['a', undefined], ['b', 0.8]]);
    const list = text('<text y="20" font-size="10"><tspan y="20 15 25">abc</tspan></text>');
    expect(list.warnings).toEqual([]);
    expect(shifts(list.node)).toEqual([['a', undefined], ['b', 0.5], ['c', -0.5]]);
  });

  it('hands a text\'s list to the glyph it counts to, through its tspans', () => {
    const { node, warnings } = text('<text y="20" dy="3 0 -4" font-size="10">ab<tspan>cd</tspan></text>');
    expect(warnings).toEqual([]);
    expect(shifts(node)).toEqual([['ab', undefined], ['cd', 0.4]]);
    // The first value moves the first glyph, and with it the line.
    expect(node.y).toBeCloseTo(23 - 10);
    const own = text('<text y="20" dy="0 0 -4" font-size="10">ab<tspan dy="-2">cd</tspan></text>');
    expect(shifts(own.node)).toEqual([['ab', undefined], ['cd', 0.2]]);
  });

  it('ends a rise at a new line, and pitches the line from the last one\'s baseline', () => {
    const { node } = text('<text x="0" y="20" font-size="10">a<tspan dy="-5">b</tspan><tspan x="0" dy="20">c</tspan></text>');
    expect(node.text).toBe('ab\nc');
    expect(node.runs?.map((r) => r.baselineShift)).toEqual([undefined, 0.5, undefined]);
    expect(node.style?.lineHeight).toBeCloseTo(1.5);
  });

  it('keeps a tspan that returns to its line\'s baseline on that line', () => {
    const { node } = text('<text font-size="10"><tspan x="0" y="10">a</tspan><tspan dy="-2">b</tspan><tspan x="30" y="10">c</tspan></text>');
    expect(node.text).toBe('abc');
    expect(shifts(node)).toEqual([['a', undefined], ['b', 0.2], ['c', undefined]]);
  });

  it('adds the rise to a run\'s own baseline shift, or its script\'s', () => {
    const own = text('<text y="20" font-size="10">a<tspan dy="-5" baseline-shift="10%">b</tspan></text>');
    expect(own.node.runs?.[1].baselineShift).toBeCloseTo(0.6);
    const script = text('<text y="20" font-size="10">a<tspan dy="-5" baseline-shift="super">b</tspan></text>');
    expect(script.node.runs?.[1].script).toBe('super');
    expect(script.node.runs?.[1].baselineShift).toBeCloseTo(SCRIPT_METRICS.super.shift + 0.5);
  });

  it('counts a list by the characters collapsing white space keeps', () => {
    const { node, warnings } = text('<text y="20" font-size="10"><tspan dy="-1 0 3">a  b</tspan></text>');
    expect(warnings).toEqual([]);
    expect(shifts(node)).toEqual([['a ', undefined], ['b', -0.3]]);
    // The first value moves every glyph, so it moves the box instead.
    expect(node.y).toBeCloseTo(20 - 1 - 10);
  });

  it('reads the whole list over white space xml:space="preserve" keeps', () => {
    const { node, warnings } = text('<text y="20" font-size="10" xml:space="preserve"><tspan dy="0 0 0 3">a  b</tspan></text>');
    expect(warnings).toEqual([]);
    expect(shifts(node)).toEqual([['a  ', undefined], ['b', -0.3]]);
  });

  it('moves the box by another writer\'s dy on <text>, and not by the half leading weasel writes there', () => {
    const bare = text('<text y="20" dy="5" font-size="10">a</text>');
    expect(bare.warnings).toEqual([]);
    expect(bare.node.y).toBeCloseTo(15);
    expect(shifts(bare.node)).toBeUndefined();
    const opened = text('<text y="20" dy="5" font-size="10"><tspan>a</tspan>b</text>');
    expect(opened.node.y).toBeCloseTo(15);
    // A tspan's own dy wins over the text's for its first glyph.
    const own = text('<text y="20" dy="5" font-size="10"><tspan dy="2">a</tspan></text>');
    expect(own.node.y).toBeCloseTo(12);
    const weasel = text(
      '<text x="0" y="20" dominant-baseline="text-before-edge" dy="3" data-weasel-width="10" data-weasel-height="12" font-size="10">a</text>',
    );
    expect(weasel.node.y).toBeCloseTo(20);
  });

  it('reads an em of a text of no size as nothing', () => {
    for (const attrs of ['dy="0 1em"', 'y="20 1em" dy="0 20"', 'baseline-shift="50%"', 'baseline-shift="1em"']) {
      const { node } = text(`<text y="20" font-size="0" ${attrs}><tspan font-size="10">ab</tspan></text>`.replace('y="20" font-size="0" y=', 'font-size="0" y='));
      expect(node.runs?.map((r) => r.baselineShift ?? 0), attrs).toEqual([0]);
    }
  });

  it('survives export and import', () => {
    const { node } = text('<text x="10" y="20" font-size="10">a<tspan dy="-5">b</tspan>c</text>');
    const back = parseSvg(serializeSvg([node])).nodes[0] as SvgTextNode;
    expect(shifts(back)).toEqual([['a', undefined], ['b', 0.5], ['c', 0.5]]);
  });
});

describe('raiseRuns', () => {
  it('raises only the last glyphs of a run that holds earlier ones too', () => {
    const line = [{ text: 'abc' }];
    raiseRuns(line, [5], 10, {});
    expect(line).toEqual([{ text: 'ab' }, { text: 'c', baselineShift: 0.5 }]);
  });
});

it('opens a line for a return to the start inside a tspan’s own list', () => {
  const { nodes } = parseSvg('<svg xmlns="http://www.w3.org/2000/svg"><text><tspan x="20 20" y="30 60">AB</tspan></text></svg>');
  expect(nodes[0]).toMatchObject({ text: 'A\nB' });
});

it('keeps a vertical shift on its line when x is empty', () => {
  const { nodes } = parseSvg('<svg xmlns="http://www.w3.org/2000/svg"><text y="20">A<tspan x="" dy="5">B</tspan></text></svg>');
  expect(nodes[0]).toMatchObject({ text: 'AB' });
});

it('keeps an upward move at an absolute x on its original line', () => {
  const { nodes } = parseSvg('<svg xmlns="http://www.w3.org/2000/svg"><text x="20" y="40">A<tspan x="80" dy="-5">B</tspan></text></svg>');
  expect(nodes[0]).toMatchObject({ text: 'AB' });
});
