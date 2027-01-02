import { describe, expect, it } from 'vitest';
import { parseSvg } from '../read/parse';
import type { SvgTextNode } from '../types';

const node = (body: string): SvgTextNode =>
  parseSvg(`<svg xmlns="http://www.w3.org/2000/svg">${body}</svg>`).nodes[0] as SvgTextNode;

describe('the box of a text no loaded face measures', () => {
  it('widens by the letter spacing, a run\'s own over the text\'s', () => {
    const plain = node('<text x="200" text-anchor="end">ROOM</text>');
    const tracked = node('<text x="200" text-anchor="end" letter-spacing="10">ROOM</text>');
    expect(tracked.width - plain.width).toBeCloseTo(40);
    expect(tracked.x).toBeCloseTo(200 - tracked.width);
    expect(node('<text letter-spacing="10">RO<tspan letter-spacing="3">OM</tspan></text>').width - plain.width).toBeCloseTo(26);
  });

  it('counts a line at each break text layout takes, a CR LF once', () => {
    const one = node('<text xml:space="preserve">A</text>');
    for (const sep of ['&#x2028;', '&#x2029;', '&#x85;', '&#10;', '&#13;', '&#13;&#10;', '&#13;<tspan fill="red">&#10;</tspan>']) {
      const two = node(`<text xml:space="preserve">A${sep}B</text>`);
      expect(two.height, sep).toBeCloseTo(one.height * 2);
      expect(two.width, sep).toBeCloseTo(one.width);
    }
  });

  it('of no size of its own takes that of the first run drawn, whatever a hidden or empty one says', () => {
    const at = (first: string) => node(`<text y="120" font-size="0">${first}<tspan font-size="20">A</tspan></text>`);
    const shown = at('');
    expect([shown.y, shown.height]).toEqual([100, 24]);
    for (const first of ['<tspan display="none"><tspan font-size="100">X</tspan></tspan>', '<tspan font-size="100"></tspan>', '<title><tspan font-size="100">X</tspan></title>']) {
      expect(at(first), first).toMatchObject({ y: 100, height: 24 });
    }
  });
});

it('estimates fallback width at the run’s script size', () => {
  const script = node('<text x="100" text-anchor="middle">x<tspan baseline-shift="super">123</tspan></text>');
  expect(script.width).toBeLessThan(node('<text>x123</text>').width);
  expect(script.x).toBeCloseTo(100 - script.width / 2);
});

it('chooses the fallback font size from retained text', () => {
  expect(node('<text y="120" font-size="0"><tspan font-size="100"> </tspan><tspan font-size="20">A</tspan></text>'))
    .toMatchObject({ y: 100, height: 24 });
});
