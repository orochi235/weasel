import { describe, expect, it } from 'vitest';
import { layoutCanvasRuns } from './markdownText';

const tenEach = (text: string) => text.length * 10;

describe('layoutCanvasRuns tracking', () => {
  it('tracks a cluster split across two runs once, in the run holding its last code point', () => {
    const result = layoutCanvasRuns(
      [{ text: 'e', letterSpacing: 2 }, { text: '́', letterSpacing: 2, bold: true }], Infinity, 10, tenEach,
    );
    expect(result.lines[0].runs.map((r) => r.width)).toEqual([10, 12]);
    expect(result.width).toBe(22);
  });
});
