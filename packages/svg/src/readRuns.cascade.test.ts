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
});
