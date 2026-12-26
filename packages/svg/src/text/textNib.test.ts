import { describe, expect, it } from 'vitest';
import { serializeSvg } from '../write/serialize';
import { parseSvg } from '../read/parse';
import type { SvgTextNode } from '../types';

const NIB = { angle: 0.5, ratio: 0.25 };
const text: SvgTextNode = {
  kind: 'text', x: 10, y: 20, width: 40, height: 14, text: 'Hi',
  fill: { paint: { kind: 'solid', color: '#ff0000' } }, stroke: { paint: { color: '#0000ff' }, width: 2, nib: NIB },
};

describe('a text stroke with a nib in SVG', () => {
  it('keeps its nib in the private namespace, warning that other viewers draw it uniform', () => {
    const warnings: string[] = [];
    const svg = serializeSvg([text], { onWarn: (m) => warnings.push(m) });
    expect(svg).toContain('wzl:nib="0.5 0.25"');
    expect(warnings.some((w) => w.includes('nib'))).toBe(true);
    const back = parseSvg(svg).nodes[0] as SvgTextNode;
    expect(back.stroke).toMatchObject({ width: 2, nib: NIB });
  });
});
