import { describe, expect, it } from 'vitest';
import { BREAK_ALLOWED, lineBreakOpportunities, NO_BREAK } from './lineBreaks';
import { wrapOpportunities } from './wordBreaks';
import { wrapLines } from './wrapLines';

const cpsOf = (text: string): number[] => [...text].map((c) => c.codePointAt(0)!);
const allowed = (breaks: Uint8Array): number[] =>
  [...breaks].flatMap((b, i) => (b === BREAK_ALLOWED ? [i] : []));

describe('word breaks in scripts written without spaces', () => {
  it('breaks Thai between its words, where UAX #14 untailored finds none', () => {
    const cps = cpsOf('ภาษาไทยภาษาไทย');
    expect(allowed(lineBreakOpportunities(cps))).toEqual([]);
    expect(allowed(wrapOpportunities(cps, () => 'th'))).toEqual([4, 7, 11]);
  });

  it('wraps a Thai line at a word boundary rather than running it past the box', () => {
    const cps = cpsOf('ภาษาไทยภาษาไทย');
    const lines = wrapLines(cps, 8, (start, end) => end - start, null, () => 'th');
    expect(lines.map((l) => [l.start, l.end])).toEqual([[0, 7], [7, 14]]);
  });

  for (const [script, text] of [['Lao', 'ພາສາລາວພາສາລາວ'], ['Khmer', 'ភាសាខ្មែរភាសាខ្មែរ'], ['Burmese', 'မြန်မာဘာသာမြန်မာဘာသာ']]) {
    it(`breaks ${script} inside a run of letters`, () => {
      expect(allowed(wrapOpportunities(cpsOf(text))).length).toBeGreaterThan(0);
    });
  }

  it('leaves text in other scripts as UAX #14 breaks it', () => {
    const cps = cpsOf('hello wörld 漢字 abc-def');
    expect([...wrapOpportunities(cps)]).toEqual([...lineBreakOpportunities(cps)]);
  });

  it('keeps a break the default rules forbid forbidden', () => {
    const cps = cpsOf('ไทย⁠ไทย');
    expect(wrapOpportunities(cps)[3]).toBe(NO_BREAK);
    expect(wrapOpportunities(cps)[4]).toBe(NO_BREAK);
  });
});
