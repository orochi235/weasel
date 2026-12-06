import { describe, expect, it } from 'vitest';
import { htmlToRuns } from './pasteRuns';

describe('styleStateFromElement, through a paste', () => {
  it('sets citations, variables, definitions, and addresses in italics, as a browser does', () => {
    expect(htmlToRuns('<cite>Book</cite> <var>x</var> <dfn>term</dfn>')).toEqual([
      { text: 'Book', italic: true }, { text: ' ' }, { text: 'x', italic: true }, { text: ' ' }, { text: 'term', italic: true },
    ]);
    expect(htmlToRuns('<address>Here</address>')).toEqual([{ text: 'Here', italic: true }]);
  });
});
