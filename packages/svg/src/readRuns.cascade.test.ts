import { describe, it, expect } from 'vitest';
import { parseSvg } from './parse';
import type { SvgTextNode } from './types';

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
});
