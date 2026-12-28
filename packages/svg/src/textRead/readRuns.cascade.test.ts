import { describe, it, expect } from 'vitest';
import { parseSvg } from '../read/parse';
import type { SvgTextNode } from '../types';

function textOf(body: string): SvgTextNode {
  return parseSvg(`<svg xmlns="http://www.w3.org/2000/svg">${body}</svg>`).nodes[0] as SvgTextNode;
}

const runWith = (node: SvgTextNode, text: string) => node.runs?.find((r) => r.text === text);

describe('a <tspan> reading a CSS-wide keyword', () => {
  it('keeps the text\'s baseline-shift under baseline-shift="inherit"', () => {
    const node = textOf('<text baseline-shift="super">A<tspan baseline-shift="inherit">B</tspan></text>');
    expect(runWith(node, 'B')?.script).toBe('super');
  });

  it('drops the text\'s tracking under letter-spacing="normal"', () => {
    const node = textOf('<text letter-spacing="3">A<tspan letter-spacing="normal">BC</tspan></text>');
    expect(runWith(node, 'BC')?.letterSpacing).toBe(0);
    expect(runWith(node, 'A')?.letterSpacing).toBeUndefined();
  });

  it('drops an outer tspan\'s tracking under letter-spacing="normal"', () => {
    const node = textOf('<text><tspan letter-spacing="3">A<tspan letter-spacing="normal">B</tspan></tspan></text>');
    expect(runWith(node, 'B')?.letterSpacing).toBe(0);
  });

  it('resets the text\'s weight and style under initial', () => {
    const node = textOf('<text font-weight="bold" font-style="italic">A<tspan style="font-weight:initial;font-style:initial">B</tspan></text>');
    expect(runWith(node, 'B')).toMatchObject({ fontWeight: 400, italic: false });
  });

  it('resets size, case and caps under initial', () => {
    const node = textOf(
      '<text font-size="30" text-transform="uppercase" font-variant="small-caps">A'
      + '<tspan style="font-size:initial;text-transform:initial;font-variant:initial">B</tspan></text>',
    );
    expect(runWith(node, 'B')).toMatchObject({ fontSize: 16, textTransform: 'none', fontVariantCaps: 'normal' });
  });

  it('drops the text\'s baseline shift under baseline-shift="initial"', () => {
    const node = textOf('<text baseline-shift="super">A<tspan baseline-shift="initial">B</tspan></text>');
    expect(runWith(node, 'B')?.script).toBeUndefined();
  });

  it('drops the text\'s baseline shift, and an outer tspan\'s size of it, under baseline-shift: unset', () => {
    expect(runWith(textOf('<text baseline-shift="super">A<tspan style="baseline-shift:unset">B</tspan></text>'), 'B')?.script).toBeUndefined();
    const nested = textOf('<text><tspan baseline-shift="super">A<tspan style="baseline-shift:unset">B</tspan></tspan></text>');
    expect(runWith(nested, 'B')?.script).toBeUndefined();
    expect(runWith(nested, 'B')?.baselineShift).toBeCloseTo(0.333);
  });

  it.each(['calc(1px + 2px)', 'top'])('keeps the text\'s baseline shift under one it cannot read, %s', (v) => {
    const node = textOf(`<text font-size="16" baseline-shift="4px">A<tspan style="baseline-shift:${v}">B</tspan>C</text>`);
    expect(node.runs?.map((r) => r.baselineShift)).toEqual([0.25, 0.25, 0.25]);
  });

  it.each([
    ['font-weight', 'bold', { fontWeight: 400 }],
    ['font-style', 'italic', { italic: false }],
    ['font-size', '30px', { fontSize: 16 }],
    ['font-family', 'monospace', { fontFamily: 'sans-serif' }],
    ['letter-spacing', '3px', { letterSpacing: 0 }],
    ['text-transform', 'uppercase', { textTransform: 'none' }],
    ['font-variant', 'small-caps', { fontVariantCaps: 'normal' }],
  ])('resets %s under initial, whether the text or an outer tspan set it', (prop, value, reset) => {
    const inner = `A<tspan style="${prop}:initial">B</tspan>`;
    expect(runWith(textOf(`<text style="${prop}:${value}">${inner}</text>`), 'B')).toMatchObject(reset);
    expect(runWith(textOf(`<text><tspan style="${prop}:${value}">${inner}</tspan></text>`), 'B')).toMatchObject(reset);
  });
});

describe('a <tspan> inside a sized <tspan>', () => {
  it('takes a relative font size of the tspan around it', () => {
    const node = textOf('<text font-size="20">A<tspan font-size="40">B<tspan font-size="50%">C</tspan></tspan></text>');
    const c = runWith(node, 'C');
    expect(c?.fontSize).toBeUndefined();
    expect(c?.fontScale).toBeCloseTo(1);
  });

  it('keeps a relative font size of the text as it is', () => {
    const node = textOf('<text font-size="20">A<tspan font-size="50%">B</tspan></text>');
    expect(runWith(node, 'B')?.fontScale).toBe(0.5);
  });

  it('holds an absolute baseline shift in ems of the text\'s size', () => {
    const node = textOf('<text font-size="20">A<tspan font-size="40">B<tspan baseline-shift="10px">C</tspan></tspan></text>');
    expect(runWith(node, 'C')?.baselineShift).toBeCloseTo(0.5);
  });

  it('holds a relative baseline shift in ems of the text\'s size', () => {
    const node = textOf('<text font-size="20">A<tspan font-size="40">B<tspan baseline-shift="50%">C</tspan></tspan></text>');
    expect(runWith(node, 'C')?.baselineShift).toBeCloseTo(1);
  });
});

describe('a <tspan> paint', () => {
  it('repaints an inherited currentColor fill in its own color', () => {
    const node = textOf('<text fill="currentColor" color="red">A<tspan color="blue">B</tspan></text>');
    expect(runWith(node, 'B')?.fill).toEqual({ paint: { kind: 'solid', color: '#0000ff' } });
    expect(runWith(node, 'A')?.fill).toBeUndefined();
  });

  it('repaints an inherited currentColor stroke in its own color', () => {
    const node = textOf('<text stroke="currentColor" color="red">A<tspan color="blue">B</tspan></text>');
    expect(runWith(node, 'B')?.stroke).toMatchObject({ paint: { kind: 'solid', color: '#0000ff' }, width: 1 });
  });
});

describe('a <tspan> opacity', () => {
  it('paints the text\'s fill at its alpha, keeping its glyphs', () => {
    const node = textOf('<text fill="red">A<tspan opacity="0">B</tspan>C</text>');
    expect(node.text).toBe('ABC');
    expect(runWith(node, 'B')?.fill).toEqual({ paint: { kind: 'solid', color: '#ff0000', opacity: 0 } });
  });

  it('fades the initial black fill and an inherited stroke', () => {
    const node = textOf('<text stroke="blue" stroke-width="2">A<tspan opacity="0.5">B</tspan></text>');
    const b = runWith(node, 'B');
    expect(b?.fill).toEqual({ paint: { kind: 'solid', color: '#000000', opacity: 0.5 } });
    expect(b?.stroke).toMatchObject({ width: 2, paint: { kind: 'solid', color: '#0000ff', opacity: 0.5 } });
  });

  it('multiplies with an outer tspan\'s, over the inner tspan\'s own fill', () => {
    const node = textOf('<text><tspan opacity="0.5">A<tspan opacity="0.5" fill="red">B</tspan></tspan></text>');
    expect(runWith(node, 'A')?.fill?.paint).toMatchObject({ opacity: 0.5 });
    expect(runWith(node, 'B')?.fill).toEqual({ paint: { kind: 'solid', color: '#ff0000', opacity: 0.25 } });
  });
});

describe('a nested <tspan> with a zero baseline shift', () => {
  it.each(['baseline', '0', '0%'])('keeps the outer rise but not its size under baseline-shift="%s"', (v) => {
    const node = textOf(`<text><tspan baseline-shift="super">a<tspan baseline-shift="${v}">b</tspan></tspan></text>`);
    expect(runWith(node, 'a')?.script).toBe('super');
    expect(runWith(node, 'b')?.script).toBeUndefined();
    expect(runWith(node, 'b')?.baselineShift).toBeCloseTo(0.333);
  });
});

describe('a zero-size <text>', () => {
  it('keeps a sized tspan\'s absolute shift finite, and scales the zero-size text to nothing', () => {
    const node = textOf('<text font-size="0">x<tspan font-size="16" baseline-shift="4px">A</tspan></text>');
    expect(node.style?.fontSize).toBe(16);
    expect(runWith(node, 'A')).toMatchObject({ fontSize: 16, baselineShift: 0.25 });
    expect(runWith(node, 'x')?.fontScale).toBe(0);
    for (const r of node.runs ?? []) for (const v of Object.values(r)) if (typeof v === 'number') expect(Number.isFinite(v)).toBe(true);
  });
});
