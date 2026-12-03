/** The greek rung's estimate of a text node's lines: wrapped as the full rung wraps them. */
import { describe, expect, it } from 'vitest';
import { paintGreekText } from './textLadder';
import type { TextNodeData } from './textPainter';

const bars = (data: TextNodeData, pose = { x: 0, y: 0, width: 100, height: 100 }) => {
  const group = paintGreekText({ data }, pose).find((c) => c.kind === 'group');
  return (group && group.kind === 'group' ? group.children : []).map((c) => (c.kind === 'path' && c.path.kind === 'rect' ? c.path : null)!);
};

const words = (n: number) => Array.from({ length: n }, () => 'aaaa').join(' ');

describe('greek lines', () => {
  it('draws one bar per wrapped line when the style wraps', () => {
    const wrapped = bars({ text: words(8), style: { fontSize: 10, lineHeight: 1, wrap: true }, verticalAlign: 'center' });
    expect(wrapped).toHaveLength(2);
    for (const b of wrapped) expect(b.width).toBeLessThanOrEqual(100);
    expect(wrapped[0]!.y).toBeCloseTo(40 + 2);
  });

  it('keeps one bar per source line when it does not wrap', () => {
    expect(bars({ text: words(8), style: { fontSize: 10, lineHeight: 1 } })).toHaveLength(1);
  });

  it('shrinks wrapped lines until they fit the box', () => {
    const shrunk = bars({ text: words(16), style: { fontSize: 10, lineHeight: 1, wrap: true }, fit: 'shrink' }, { x: 0, y: 0, width: 100, height: 20 });
    const last = shrunk[shrunk.length - 1]!;
    expect(last.y + last.height).toBeLessThanOrEqual(20);
    expect(shrunk.length).toBeGreaterThan(1);
  });

  it('sets start and end against the reading direction', () => {
    const [start] = bars({ text: 'ab', style: { fontSize: 10, align: 'start', direction: 'rtl' } });
    expect(start!.x + start!.width).toBeCloseTo(100);
    const [end] = bars({ text: 'ab', style: { fontSize: 10, align: 'end', direction: 'rtl' } });
    expect(end!.x).toBeCloseTo(0);
  });
});
