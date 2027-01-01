import { describe, expect, it } from 'vitest';
import { domToRuns, runsToDom } from './domRuns';
import { htmlToRuns } from '../paste/pasteRuns';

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

  const inside = (outer: string, tag: string, css: string): object[] =>
    htmlToRuns(`<span style="${outer}"><${tag} style="${css}">x</${tag}></span>`);

  it('sets table headers and headings bold, as a browser does', () => {
    for (const html of ['<table><tr><th>x</th></tr></table>', '<h1>x</h1>', '<h6>x</h6>']) {
      expect(htmlToRuns(html)).toEqual([{ text: 'x', bold: true }]);
    }
  });

  it('sets a bold tag one step bolder than what it is in', () => {
    expect(inside('font-weight:300', 'strong', '')).toEqual([{ text: 'x' }]);
    expect(inside('font-weight:200', 'strong', 'font-weight:bolder')).toEqual([{ text: 'x' }]);
    expect(inside('font-weight:400', 'b', 'font-weight:bolder')).toEqual([{ text: 'x', bold: true }]);
    expect(inside('font-weight:700', 'b', '')).toEqual([{ text: 'x', bold: true }]);
  });

  it('resolves a CSS-wide keyword in place of the tag\'s default', () => {
    const cases: Array<[tag: string, property: string, outer: string, flag: object]> = [
      ['strong', 'font-weight', 'bold', { bold: true }],
      ['em', 'font-style', 'italic', { italic: true }],
      ['u', 'text-decoration-line', 'underline', { underline: true }],
      ['u', 'text-decoration', 'underline', { underline: true }],
      ['sup', 'vertical-align', 'super', { script: 'super' }],
    ];
    for (const [tag, property, outer, flag] of cases) {
      for (const keyword of ['initial', 'inherit', 'unset']) {
        expect(inside('', tag, `${property}:${keyword}`), `${tag} ${property}:${keyword}`).toEqual([{ text: 'x' }]);
      }
      expect(inside(`${property}:${outer}`, tag, `${property}:inherit`)).toEqual([{ text: 'x', ...flag }]);
      expect(inside('', tag, `${property}:revert`)).toEqual([{ text: 'x', ...flag }]);
    }
  });

  it('stops an ancestor\'s lines at a box they are not carried into', () => {
    const inU = (tag: string, css = ''): object[] => htmlToRuns(`<u>A<${tag} style="${css}">B</${tag}>C</u>`);
    const stopped = [{ text: 'A', underline: true }, { text: 'B' }, { text: 'C', underline: true }];
    for (const css of ['display:inline-block', 'display:inline-flex', 'float:left', 'position:absolute']) {
      expect(inU('span', css), css).toEqual(stopped);
    }
    expect(inU('button')).toEqual(stopped);
    for (const css of ['', 'display:inline', 'float:none; position:relative', 'display:inline-block; text-decoration:inherit']) {
      expect(inU('span', css), css).toEqual([{ text: 'ABC', underline: true }]);
    }
  });

  it('takes a tag\'s script off for any other alignment', () => {
    for (const align of ['0px', '-3px', '50%', 'middle']) {
      expect(htmlToRuns(`x<sup style="vertical-align:${align}">2</sup>`)).toEqual([{ text: 'x2' }]);
    }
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

  it('converts absolute CSS lengths and inherits color and font family', () => {
    const el = document.createElement('div');
    el.innerHTML = '<span style="color: red; font-family: Arial; font-size: 12pt; letter-spacing: 0.25pc">'
      + '<span style="color: currentColor; font-family: inherit; font-size: unset; letter-spacing: inherit">a</span></span>';
    expect(domToRuns(el)).toEqual([{
      text: 'a', fontSize: 16, fontFamily: 'Arial', letterSpacing: 4,
      fill: { paint: { kind: 'solid', color: 'red' } },
    }]);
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
