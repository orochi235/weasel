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

  it('keeps a change apart with a delimiter that toggles nothing', () => {
    // `*` then `**` fuse into `***`, underline; the neutral `~` between them keeps them apart.
    const g: RunGrammar = { markers: [
      { delimiter: '*', repeat: 3, flags: ['underline'] },
      { delimiter: '*', repeat: 2, flags: ['bold'] },
      { delimiter: '*', repeat: 1, flags: ['italic'] },
      { delimiter: '~', repeat: 1, flags: [] },
    ] };
    const runs = [{ text: 'a', italic: true }, { text: 'b', bold: true }];
    expect(roundTrip(runs, g)).toEqual(runs);
  });

  it('spells a change that takes more than six delimiter runs', () => {
    // Each run of stars toggles at most one of the first four flags, so all four take four runs kept apart by `~`.
    const g: RunGrammar = { markers: [
      { delimiter: '*', repeat: 5, flags: ['overline'] },
      { delimiter: '*', repeat: 4, flags: ['strikethrough'] },
      { delimiter: '*', repeat: 3, flags: ['underline'] },
      { delimiter: '*', repeat: 2, flags: ['italic'] },
      { delimiter: '*', repeat: 1, flags: ['bold'] },
      { delimiter: '~', repeat: 1, flags: ['overline'] },
    ] };
    const runs = [{ text: 'x', bold: true, italic: true, underline: true, strikethrough: true }];
    expect(roundTrip(runs, g)).toEqual(runs);
  });
});
