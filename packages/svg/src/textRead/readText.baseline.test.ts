import { describe, it, expect } from 'vitest';
import { parseSvg } from '../read/parse';
import type { SvgNode } from '../types';

const textIn = (n: SvgNode | undefined): SvgNode | undefined => (n?.kind === 'group' ? textIn(n.children[0]) : n);
const topOf = (body: string): number | undefined => {
  const n = textIn(parseSvg(`<svg xmlns="http://www.w3.org/2000/svg">${body}</svg>`).nodes[0]);
  return n?.kind === 'text' ? n.y : undefined;
};

describe('dominant-baseline through the cascade', () => {
  it('puts the box top at y wherever the text takes a hanging baseline from', () => {
    expect(topOf('<text y="10" font-size="20" dominant-baseline="hanging">A</text>')).toBeCloseTo(10);
    expect(topOf('<g dominant-baseline="hanging"><text y="10" font-size="20">A</text></g>')).toBeCloseTo(10);
    expect(topOf('<style>text{dominant-baseline:text-before-edge}</style><text y="10" font-size="20">A</text>')).toBeCloseTo(10);
    expect(topOf('<text y="10" font-size="20" style="dominant-baseline:hanging">A</text>')).toBeCloseTo(10);
  });

  it('puts the box top at y under text-top, and its middle under middle or central', () => {
    expect(topOf('<text y="10" font-size="20" dominant-baseline="text-top">A</text>')).toBeCloseTo(10);
    expect(topOf('<text y="10" font-size="20" dominant-baseline="middle">A</text>')).toBeCloseTo(0);
    expect(topOf('<text y="10" font-size="20" dominant-baseline="central">A</text>')).toBeCloseTo(0);
  });

  it('keeps y the baseline otherwise', () => {
    expect(topOf('<text y="30" font-size="20">A</text>')).toBeCloseTo(10);
  });
});

describe('a <text> placed by a <use> that sizes it', () => {
  const used = (attrs: string, text = 'A'): SvgNode | undefined =>
    textIn(parseSvg(`<svg xmlns="http://www.w3.org/2000/svg"><defs><text id="t" ${attrs}>${text}</text></defs><use href="#t" font-size="30"/></svg>`).nodes[0]);

  it('reads its y in ems of the size the use gives it', () => {
    const n = used('y="2em"');
    expect(n?.kind === 'text' ? n.y : undefined).toBeCloseTo(30);
  });

  it('reads its dx in ems of the size the use gives it', () => {
    const n = used('dx="1em"');
    expect(n?.kind === 'text' ? n.x : undefined).toBeCloseTo(30);
  });

  it('moves its glyphs by a dy list in ems of the size the use gives it', () => {
    const n = used('dy="0 1em"', 'AB');
    expect(n?.kind === 'text' ? n.runs?.find((r) => r.text === 'B')?.baselineShift : undefined).toBeCloseTo(-1);
  });
});

describe('nested tspan baseline shifts', () => {
  const shiftOf = (body: string, text: string): number | undefined => {
    const n = textIn(parseSvg(`<svg xmlns="http://www.w3.org/2000/svg">${body}</svg>`).nodes[0]);
    return n?.kind === 'text' ? n.runs?.find((r) => r.text === text)?.baselineShift : undefined;
  };

  it.each(['40px', '2em', '200%', '2'])('measures percentage shifts against line-height %s', (height) => {
    expect(shiftOf(`<text font-size="20" style="line-height:${height}">a<tspan baseline-shift="50%">b</tspan></text>`, 'b')).toBeCloseTo(1);
  });

  it('inherits a computed line height or a unitless multiplier as specified', () => {
    expect(shiftOf('<text font-size="20" style="line-height:200%">a<tspan font-size="30" baseline-shift="50%">b</tspan></text>', 'b')).toBeCloseTo(1);
    expect(shiftOf('<text font-size="20" style="line-height:2">a<tspan font-size="30" baseline-shift="50%">b</tspan></text>', 'b')).toBeCloseTo(1.5);
  });

  it('reads percentages in Weasel text as ems under a host line height', () => {
    expect(shiftOf('<g style="line-height:40px"><text font-size="20" data-weasel-width="60">a<tspan baseline-shift="50%">b</tspan></text></g>', 'b')).toBeCloseTo(0.5);
  });

  it('adds an inner shift to the outer one it sits on', () => {
    expect(shiftOf('<text font-size="20">a<tspan baseline-shift="10px">b<tspan baseline-shift="4px">c</tspan></tspan></text>', 'c')).toBeCloseTo(0.7);
    expect(shiftOf('<text font-size="20">a<tspan baseline-shift="super">b<tspan baseline-shift="sub">c</tspan></tspan></text>', 'c')).toBeCloseTo(0);
    expect(shiftOf('<text font-size="20">a<tspan baseline-shift="super">b<tspan baseline-shift="4px">c</tspan></tspan></text>', 'c')).toBeCloseTo(0.333 + 0.2);
  });

  it('takes an inherited shift at the length it comes to where it is set', () => {
    expect(shiftOf('<text font-size="20">a<tspan baseline-shift="1em">b<tspan font-size="40" baseline-shift="inherit">c</tspan></tspan></text>', 'c')).toBeCloseTo(2);
  });

  it('raises a script by its share of the size around it, not of the text\'s', () => {
    expect(shiftOf('<text font-size="40">A<tspan font-size="20">B<tspan baseline-shift="super">C</tspan></tspan></text>', 'C')).toBeCloseTo(0.333 / 2);
    expect(shiftOf('<text font-size="40">A<tspan font-size="20" baseline-shift="super">B</tspan></text>', 'B')).toBeUndefined();
  });

  it('keeps the outer shift under an inner one of zero', () => {
    expect(shiftOf('<text font-size="20">a<tspan baseline-shift="10px">b<tspan baseline-shift="baseline">c</tspan></tspan></text>', 'c')).toBeCloseTo(0.5);
  });
});
