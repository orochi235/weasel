/** The fitted writer: grammars whose markers fuse, read back by the reader. */
import { describe, expect, it } from 'vitest';
import { markdownToRuns, runsToMarkdown, type RunGrammar, type StyledRun } from '../runs';
import { fittedMarkdown, markersByDelimiter } from './delimiterRuns';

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

  it('passes through flags no one change says, when the next run gives a way out', () => {
    // Bold and italic together are `*` then `**`, which no one change spells, yet `*a**b*c**` reads back whole.
    const g: RunGrammar = { markers: [
      { delimiter: '*', repeat: 3, flags: ['underline'] },
      { delimiter: '*', repeat: 2, flags: ['italic'] },
      { delimiter: '*', repeat: 1, flags: ['bold'] },
    ] };
    const runs: StyledRun[] = [{ text: 'a', bold: true }, { text: 'b', bold: true, italic: true }, { text: 'c', italic: true }];
    const wants = runs.map((r) => new Set((['bold', 'italic'] as const).filter((f) => r[f])));
    const md = fittedMarkdown(runs.map((r) => r.text), wants, markersByDelimiter(g), (t) => t);
    expect(markdownToRuns(md, g)).toEqual(runs);
  });

  it('writes flags no one marker spells by combining markers that each toggle several', () => {
    const g: RunGrammar = { markers: [
      { delimiter: '*', repeat: 1, flags: ['bold', 'italic'] },
      { delimiter: '~', repeat: 1, flags: ['underline', 'strikethrough'] },
    ] };
    const runs = [{ text: 'x', bold: true, italic: true, underline: true, strikethrough: true }];
    expect(roundTrip(runs, g)).toEqual(runs);
  });
});

describe('runsToMarkdown fitting a change the grammar cannot spell directly', () => {
  // `*` then `**` fuse, and no run of stars toggles bold and italic at once.
  const g: RunGrammar = { markers: [
    { delimiter: '*', repeat: 3, flags: ['underline'] },
    { delimiter: '*', repeat: 2, flags: ['bold'] },
    { delimiter: '*', repeat: 1, flags: ['italic'] },
  ] };
  /** Graphemes of `back` that lack a flag `runs` gives them. */
  const lost = (runs: StyledRun[], back: StyledRun[]): number => {
    const flagsAt = (rs: StyledRun[]): string[] => rs.flatMap((r) => [...new Intl.Segmenter().segment(r.text)]
      .map(() => (['bold', 'italic'] as const).filter((f) => r[f]).join('+')));
    const want = flagsAt(runs);
    const got = flagsAt(back);
    expect(got.length).toBe(want.length);
    return want.filter((w, i) => w !== got[i]).length;
  };

  it('counts escaped delimiters as the text they show', () => {
    const runs: StyledRun[] = [{ text: '**', italic: true }, { text: 'cat', bold: true }];
    const back = roundTrip(runs, g);
    expect(back.map((r) => r.text).join('')).toBe('**cat');
    expect(lost(runs, back)).toBe(1);
  });

  it('drops a flag from one grapheme rather than a whole run', () => {
    const runs: StyledRun[] = [{ text: 'Hello', bold: true }, { text: 'world', italic: true }];
    const md = runsToMarkdown(runs, g);
    expect(lost(runs, markdownToRuns(md, g))).toBe(1);
    // However the runs are cut, the same text loses the same amount.
    const split: StyledRun[] = [{ text: 'Hello', bold: true }, { text: 'w', italic: true }, { text: 'orld', italic: true }];
    expect(lost(split, markdownToRuns(runsToMarkdown(split, g), g))).toBe(1);
  });

  it('changes flags only between grapheme clusters', () => {
    const cluster = 'e\u0301';
    const runs: StyledRun[] = [{ text: `${cluster}${cluster}`, italic: true }, { text: `${cluster}x`, bold: true }];
    const back = roundTrip(runs, g);
    expect(back.map((r) => r.text).join('')).toBe(`${cluster}${cluster}${cluster}x`);
    for (const r of back) expect(r.text.startsWith('\u0301')).toBe(false);
    expect(lost(runs, back)).toBe(1);
  });

  it('fits long runs without stepping through every grapheme', () => {
    const long = 'abcdefghij'.repeat(20_000);
    const runs: StyledRun[] = [{ text: long, italic: true }, { text: long, bold: true }, { text: long, italic: true }];
    const t = performance.now();
    const back = roundTrip(runs, g);
    expect(performance.now() - t).toBeLessThan(2000);
    expect(lost(runs, back)).toBe(2);
  });
});
