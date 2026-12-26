import { describe, expect, it } from 'vitest';
import type { GradStop } from '@weasel-js/paint';
import { parseSvg } from './parse';

describe('a stop whose color cannot be read', () => {
  it('is black at its own stop-opacity, as SVG paints it', () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg"><linearGradient id="g"><stop offset="0" stop-color="nonesuch" stop-opacity="0.25"/>'
      + '<stop offset="1" stop-color="#ffffff"/></linearGradient><rect width="10" height="10" fill="url(#g)"/></svg>';
    const { nodes, warnings } = parseSvg(svg);
    expect(warnings).toEqual([expect.stringContaining('nonesuch')]);
    const stops = (nodes[0] as unknown as { fill: { paint: { stops: GradStop[] } } }).fill.paint.stops;
    expect(stops[0]!.color).toBe('#00000040');
  });
});
