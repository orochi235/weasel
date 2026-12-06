import { describe, expect, it } from 'vitest';
import { htmlToRuns } from './pasteRuns';

describe('styleStateFromElement, through a paste', () => {
  it('sets citations, variables, definitions, and addresses in italics, as a browser does', () => {
    expect(htmlToRuns('<cite>Book</cite> <var>x</var> <dfn>term</dfn>')).toEqual([
      { text: 'Book', italic: true }, { text: ' ' }, { text: 'x', italic: true }, { text: ' ' }, { text: 'term', italic: true },
    ]);
    expect(htmlToRuns('<address>Here</address>')).toEqual([{ text: 'Here', italic: true }]);
  });

  it('reads an oblique slant as italic', () => {
    expect(htmlToRuns('a<span style="font-style: oblique">b</span><span style="font-style: oblique 10deg">c</span>'))
      .toEqual([{ text: 'a' }, { text: 'bc', italic: true }]);
  });
});
