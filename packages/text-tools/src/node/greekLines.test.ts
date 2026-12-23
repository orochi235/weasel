/** The greek rung's estimate of a text node's lines: wrapped as the full rung wraps them. */
import { describe, expect, it } from 'vitest';
import { DEFAULT_TEXT_FILL } from '@weasel-js/text';
import { paintGreekText } from './textLadder';
import type { TextNodeData } from './textPainter';

const bars = (data: TextNodeData, pose = { x: 0, y: 0, width: 100, height: 100 }) => {
  const group = paintGreekText({ data: { fill: DEFAULT_TEXT_FILL, ...data } }, pose).find((c) => c.kind === 'group');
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

  describe('indentation', () => {
    const spans = (text: string, style: TextNodeData['style'] = {}, pose?: Parameters<typeof bars>[1]) =>
      bars({ text, style: { fontSize: 10, lineHeight: 1, ...style } }, pose).map((b) => [b.x, b.x + b.width]);

    it('starts a bar after the spaces its paragraph opens with', () => {
      expect(spans('    ab\nab\n  ab')).toEqual([[20, 30], [0, 10], [10, 20]]);
      expect(spans('    ab', { align: 'center' })).toEqual([[55, 65]]);
      expect(spans('    ab', { align: 'right' })).toEqual([[90, 100]]);
    });

    it('indents a right-to-left paragraph from the right', () => {
      expect(spans('    ab', { align: 'start', direction: 'rtl' })).toEqual([[70, 80]]);
      expect(spans('    ab', { align: 'left', direction: 'rtl' })).toEqual([[0, 10]]);
    });

    it('leaves a wrapped line at the edge, and counts the indent toward the wrap', () => {
      const narrow = { x: 0, y: 0, width: 50, height: 100 };
      expect(spans('  aaaa    aaaa', { wrap: true }, narrow)).toEqual([[10, 30], [0, 20]]);
      expect(spans('  aaaa aaaa', { wrap: true }, { ...narrow, width: 55 })).toEqual([[10, 55]]);
    });
  });
});
