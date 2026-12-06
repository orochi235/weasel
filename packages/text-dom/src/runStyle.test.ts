import { describe, expect, it } from 'vitest';
import { domToRuns, runsToDom } from './domRuns';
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

  it('reads a relative weight against the weight it is inside', () => {
    expect(htmlToRuns('<span style="font-weight:400"><span style="font-weight:bolder">Important</span></span>'))
      .toEqual([{ text: 'Important', bold: true }]);
    expect(htmlToRuns('<span style="font-weight:700">a<span style="font-weight:lighter">b</span></span>'))
      .toEqual([{ text: 'a', bold: true }, { text: 'b' }]);
  });

  it('lets an element\'s own decoration replace its tag\'s, but not an ancestor\'s', () => {
    expect(htmlToRuns('<s style="text-decoration:none">price</s>')).toEqual([{ text: 'price' }]);
    expect(htmlToRuns('<u style="text-decoration-line: line-through">a</u>')).toEqual([{ text: 'a', strikethrough: true }]);
    expect(htmlToRuns('<u>a<s style="text-decoration: none">b</s></u>')).toEqual([{ text: 'ab', underline: true }]);
    const copied = 'text-decoration-thickness: initial; text-decoration-style: initial; text-decoration-color: initial;';
    expect(htmlToRuns(`<s style="${copied}">c</s>`)).toEqual([{ text: 'c', strikethrough: true }]);
  });

  it('keeps a script that an element aligned to its baseline is inside, and undoes one of its own tag', () => {
    expect(htmlToRuns('x<sup><span style="vertical-align:baseline">2</span></sup>'))
      .toEqual([{ text: 'x' }, { text: '2', script: 'super' }]);
    expect(htmlToRuns('x<sup style="vertical-align:baseline">2</sup>')).toEqual([{ text: 'x2' }]);
  });
});

describe('styleStateFromElement, through the overlay', () => {
  it('keeps a run\'s empty font family', () => {
    const el = document.createElement('div');
    runsToDom([{ text: 'a', fontFamily: '' }], el);
    expect(domToRuns(el)).toEqual([{ text: 'a', fontFamily: '' }]);
  });

  it('reads small caps out of a font-variant shorthand that names more than caps', () => {
    const el = document.createElement('div');
    el.innerHTML = '<span style="font-variant: small-caps oldstyle-nums">abc</span><span style="font-variant: oldstyle-nums">d</span>';
    expect(domToRuns(el)).toEqual([
      { text: 'abc', fontVariantCaps: 'small-caps' }, { text: 'd', fontVariantCaps: 'normal' },
    ]);
  });

  it('scales a relative size by the size it is inside', () => {
    const el = document.createElement('div');
    el.innerHTML = '<span style="font-size: 24px"><span style="font-size: 150%">a</span><span style="font-size: 0.5em">b</span></span>'
      + '<span style="font-size: 200%"><span style="font-size: 50%">c</span></span>';
    expect(domToRuns(el)).toEqual([
      { text: 'a', fontSize: 36 }, { text: 'b', fontSize: 12 }, { text: 'c', fontScale: 1 },
    ]);
  });
});
