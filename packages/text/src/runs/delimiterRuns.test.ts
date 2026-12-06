/** The fitted writer: grammars whose markers fuse, read back by the reader. */
import { describe, expect, it } from 'vitest';
import { markdownToRuns, runsToMarkdown, type RunGrammar, type StyledRun } from '../runs';

const roundTrip = (runs: StyledRun[], g: RunGrammar): StyledRun[] => markdownToRuns(runsToMarkdown(runs, g), g);

describe('runsToMarkdown in a grammar whose markers fuse', () => {
  it('spells a change without reading every length of an unused long marker', () => {
    const g: RunGrammar = { markers: [
      { delimiter: '*', repeat: 100_000, flags: ['overline'] },
      { delimiter: '*', repeat: 3, flags: ['underline'] },
      { delimiter: '*', repeat: 2, flags: ['bold'] },
      { delimiter: '*', repeat: 1, flags: ['italic'] },
    ] };
    const t = performance.now();
    const back = roundTrip([{ text: 'a', italic: true }, { text: 'b', bold: true }], g);
    expect(performance.now() - t).toBeLessThan(2000);
    expect(back.map((r) => r.text).join('')).toBe('ab');
  });
});
