import { describe, expect, it } from 'vitest';
import { parseSvg } from './parse';

const NS = 'xmlns="http://www.w3.org/2000/svg"';
const parsed = (body: string) => parseSvg(`<svg ${NS} viewBox="0 0 100 100">${body}</svg>`).nodes;

describe('a shape whose size disables rendering', () => {
  it('draws nothing for a zero or negative radius, width, or height', () => {
    expect(parsed('<circle cx="10" cy="10" r="0" stroke="black" stroke-linecap="round"/>')).toEqual([]);
    expect(parsed('<circle cx="10" cy="10" r="-5" stroke="black"/>')).toEqual([]);
    expect(parsed('<rect width="0" height="20" stroke="black"/>')).toEqual([]);
    expect(parsed('<rect width="20" height="-1" stroke="black"/>')).toEqual([]);
    expect(parsed('<ellipse cx="10" cy="10" rx="0" ry="5" stroke="black"/>')).toEqual([]);
  });

  it('still draws a positive size, and an ellipse radius taken from the other', () => {
    expect(parsed('<circle r="1"/><rect width="1" height="1"/><ellipse rx="4"/>')).toHaveLength(3);
  });

  it('keeps a shape whose size is animated, so the animation has a node to drive', () => {
    const nodes = parseSvg(
      `<svg ${NS} viewBox="0 0 100 100"><circle id="c" r="0"><animate attributeName="r" from="0" to="5" dur="1s"/></circle></svg>`,
    ).nodes;
    expect(nodes).toHaveLength(1);
  });
});
