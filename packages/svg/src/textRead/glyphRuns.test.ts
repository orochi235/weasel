import { expect, it } from 'vitest';
import { parseSvg } from '../read/parse';
import type { SvgTextNode } from '../types';

// Past what V8 takes as the arguments of one call on a vitest worker's 4 MB stack, which is more than a page's.
const GLYPHS = 500_000;

it.each([['dx', '0 1'], ['y', '0 1'], ['rotate', '0 1']])('reads a %s list giving every glyph of a long text a run of its own', (name, pair) => {
  const { nodes } = parseSvg(
    `<svg xmlns="http://www.w3.org/2000/svg"><text ${name}="${`${pair} `.repeat(GLYPHS / 2)}">${'a'.repeat(GLYPHS)}</text></svg>`);
  expect((nodes[0] as SvgTextNode).runs).toHaveLength(GLYPHS);
});
