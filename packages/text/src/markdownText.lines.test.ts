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

describe('layoutCanvasRuns line heights', () => {
  it('holds a blank line at the size of the newline that closes it', () => {
    const result = layoutCanvasRuns([{ text: 'A\n' }, { text: '\n', fontSize: 40 }, { text: 'B' }], Infinity, 10, tenEach);
    expect(result.lines.map((l) => l.height)).toEqual([13, 52, 13]);
  });

  it('holds a line at the size of a run of white space alone', () => {
    const blank = layoutCanvasRuns([{ text: '\n', fontSize: 40 }, { text: 'Next' }], Infinity, 16, tenEach);
    expect(blank.lines[0].height).toBe(52);
    const hung = layoutCanvasRuns([{ text: 'Hi' }, { text: ' ', fontSize: 40 }], Infinity, 16, tenEach);
    expect(hung.lines[0].height).toBe(52);
    expect(hung.lines[0].width).toBe(20);
  });
});
