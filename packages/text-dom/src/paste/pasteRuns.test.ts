import { describe, expect, it } from 'vitest';
import { DEFAULT_TEXT_STYLE } from '@weasel-js/text';
import { domToRuns, runsToDom } from '../domText/domRuns';
import { clipboardRuns, htmlToRuns } from './pasteRuns';

/** The styles Chromium writes onto every element it copies, as it wrote them for a page's `<p>`. */
const COMPUTED =
  'font-style: normal; font-variant-ligatures: normal; font-variant-caps: normal; font-weight: 400; '
  + 'letter-spacing: normal; orphans: 2; text-align: start; text-indent: 0px; text-transform: none; widows: 2; '
  + 'word-spacing: 0px; -webkit-text-stroke-width: 0px; white-space: normal; text-decoration-thickness: initial; '
  + 'text-decoration-style: initial; text-decoration-color: initial;';

function transfer(data: Record<string, string>): DataTransfer {
  return { getData: (type: string) => data[type] ?? '' } as DataTransfer;
}

describe('htmlToRuns', () => {
  it('reads what Chromium copies from a page: blocks as lines, cells after tabs, emphasis and nothing else', () => {
    const html =
      `<p style="${COMPUTED} color: red; font-family: Georgia; font-size: 30px;">Hello <b>bold</b> and <i>it</i></p>`
      + `<ul style="color: rgb(0, 0, 0); font-family: Times; font-size: medium; ${COMPUTED}"><li>one</li><li>two</li></ul>`
      + `<table style="${COMPUTED}"><tbody><tr><td>a</td><td>b</td></tr><tr><td>c</td><td>d</td></tr></tbody></table>`;
    expect(htmlToRuns(html)).toEqual([
      { text: 'Hello ' },
      { text: 'bold', bold: true },
      { text: ' and ' },
      { text: 'it', italic: true },
      { text: '\none\ntwo\na\tb\nc\td' },
    ]);
  });

  it('reads what Chromium copies from the overlay: a weight as bold, kept white space, no color', () => {
    const span = (style: string, text: string) =>
      `<span data-run="" style="color: rgb(0, 0, 0); font-family: Arial; font-size: 20px; ${style} white-space: pre;">${text}</span>`;
    const html = span('font-weight: 400;', 'plain ') + span('font-weight: 700;', 'bold\nline')
      + span('font-weight: 400; color: rgb(255, 0, 0);', '  red');
    expect(htmlToRuns(html)).toEqual([
      { text: 'plain ' },
      { text: 'bold\nline', bold: true },
      { text: '  red' },
    ]);
  });

  it('collapses white space as a browser draws it', () => {
    expect(htmlToRuns('<p>\n  one\n  two  </p>\n<p> three</p>')).toEqual([{ text: 'one two\nthree' }]);
    expect(htmlToRuns('<span>a </span><span> b</span>')).toEqual([{ text: 'a b' }]);
    expect(htmlToRuns('<pre>a\n  b</pre>')).toEqual([{ text: 'a\n  b' }]);
    expect(htmlToRuns('<div style="white-space-collapse: preserve">a  b</div>')).toEqual([{ text: 'a  b' }]);
  });

  it('collapses spaces but keeps line breaks under pre-line and preserve-breaks', () => {
    expect(htmlToRuns('<div style="white-space: pre-line">a \t  b  \n  c</div>')).toEqual([{ text: 'a b\nc' }]);
    expect(htmlToRuns('<div style="white-space-collapse: preserve-breaks">a   b\nc</div>')).toEqual([{ text: 'a b\nc' }]);
    expect(htmlToRuns('<div style="white-space-collapse: preserve-spaces">a  b\nc</div>')).toEqual([{ text: 'a  b c' }]);
    expect(htmlToRuns('<pre style="white-space: normal">a   b</pre>')).toEqual([{ text: 'a b' }]);
  });

  it('reads a break as a line of its own and a block as one line, however deep', () => {
    expect(htmlToRuns('a<br>b')).toEqual([{ text: 'a\nb' }]);
    expect(htmlToRuns('<p>a</p><p><br></p><p>b</p>')).toEqual([{ text: 'a\n\nb' }]);
    expect(htmlToRuns('<div>a<br></div><div>b</div>')).toEqual([{ text: 'a\nb' }]);
    expect(htmlToRuns('<div><div><blockquote>a</blockquote></div></div>b<h2>c</h2>')).toEqual([{ text: 'a\nb' }, { text: '\nc', bold: true }]);
    expect(htmlToRuns('a<br class="Apple-interchange-newline">')).toEqual([{ text: 'a' }]);
    expect(htmlToRuns('<table><tr><td>a </td><td></td></tr><tr><td>c</td></tr></table>')).toEqual([{ text: 'a\nc' }]);
    expect(htmlToRuns('<table><tr>\n  <td>\n    a\n  </td>\n  <td>\n    b\n  </td>\n</tr></table>')).toEqual([{ text: 'a\tb' }]);
  });

  it('draws no line for a break that ends its block', () => {
    expect(htmlToRuns('<p>a<br></p>')).toEqual([{ text: 'a' }]);
    expect(htmlToRuns('<div>a<br></div>')).toEqual([{ text: 'a' }]);
    expect(htmlToRuns('<div>a<br><br></div><div>b</div>')).toEqual([{ text: 'a\n\nb' }]);
    expect(htmlToRuns('<div>a<br><br>b</div>')).toEqual([{ text: 'a\n\nb' }]);
    expect(htmlToRuns('<table><tr><td>a<br></td><td>b</td></tr></table>')).toEqual([{ text: 'a\tb' }]);
    expect(htmlToRuns('a<br>')).toEqual([{ text: 'a\n' }]);
  });

  it('keeps a line feed that ends its block as that block\'s own break', () => {
    expect(htmlToRuns('<pre>a\n</pre><p>b</p>')).toEqual([{ text: 'a\nb' }]);
    expect(htmlToRuns('<pre>a\n</pre>')).toEqual([{ text: 'a\n' }]);
    expect(htmlToRuns('<div style="white-space: pre-line">a\n</div><p>b</p>')).toEqual([{ text: 'a\nb' }]);
    expect(htmlToRuns('<pre>a\n\n</pre><p>b</p>')).toEqual([{ text: 'a\n\nb' }]);
    expect(htmlToRuns('<pre>a\n<b>b</b>\n</pre>')).toEqual([{ text: 'a\n' }, { text: 'b', bold: true }, { text: '\n' }]);
  });

  it('keeps a column for each empty cell before a cell with text', () => {
    expect(htmlToRuns('<table><tr><td>a</td><td></td><td>b</td></tr></table>')).toEqual([{ text: 'a\t\tb' }]);
    expect(htmlToRuns('<table><tr><td></td><td> </td><td>c</td></tr></table>')).toEqual([{ text: '\t\tc' }]);
  });

  it('sets a cell whose text sits in a block after a tab, on its row\'s line', () => {
    const row = (a: string, b: string): string => `<tr><td><p>${a}</p></td><td><p>${b}</p></td></tr>`;
    expect(htmlToRuns(`<table>${row('a', 'b')}${row('c', 'd')}</table>`)).toEqual([{ text: 'a\tb\nc\td' }]);
    expect(htmlToRuns('<table><tr><td><p>a</p></td><td>b</td></tr></table>')).toEqual([{ text: 'a\tb' }]);
    expect(htmlToRuns('<table><tr><td><p>a</p><p>b</p></td><td><div>c</div></td></tr></table>'))
      .toEqual([{ text: 'a\nb\tc' }]);
    expect(htmlToRuns('<table><tr><td><p>a</p></td><td></td></tr><tr><td>c</td></tr></table>')).toEqual([{ text: 'a\nc' }]);
  });

  it('keeps the rules and the scripts, and reads a heavy weight as bold', () => {
    expect(htmlToRuns(
      '<u>u</u><s>s</s><span style="text-decoration: overline">o</span><sup>2</sup><sub>3</sub><span style="font-weight: 600">w</span>',
    )).toEqual([
      { text: 'u', underline: true },
      { text: 's', strikethrough: true },
      { text: 'o', overline: true },
      { text: '2', script: 'super' },
      { text: '3', script: 'sub' },
      { text: 'w', bold: true },
    ]);
  });

  it('reads no text out of what a page does not show', () => {
    expect(htmlToRuns(
      '<meta charset="utf-8"><style>p { color: red }</style><!--StartFragment--><script>x()</script><p>a</p><!--EndFragment-->',
    )).toEqual([{ text: 'a' }]);
  });

  it('reads no text hidden by an inline style or the hidden attribute', () => {
    expect(htmlToRuns('a<span style="display:none">x</span>b')).toEqual([{ text: 'ab' }]);
    expect(htmlToRuns('a<span style="visibility: hidden">x<span style="visibility: visible">y</span></span>b'))
      .toEqual([{ text: 'ayb' }]);
    expect(htmlToRuns('a<span style="visibility: hidden">x<i style="visibility: initial">y</i></span>b'))
      .toEqual([{ text: 'a' }, { text: 'y', italic: true }, { text: 'b' }]);
    expect(htmlToRuns('a<span style="visibility: hidden">x<i style="visibility: unset">y</i></span>b')).toEqual([{ text: 'ab' }]);
    expect(htmlToRuns('<p>a</p><p hidden>x</p><p>b</p>')).toEqual([{ text: 'a\nb' }]);
  });

  it('reads a no-break space as the space a plain-text paste of it gives', () => {
    expect(htmlToRuns('<p>a&nbsp; b&nbsp;</p>')).toEqual([{ text: 'a  b ' }]);
    expect(htmlToRuns('<pre>a\u00a0b</pre>')).toEqual([{ text: 'a b' }]);
  });
});

describe('clipboardRuns', () => {
  it('prefers markup, and falls back to plain text when the markup holds none', () => {
    expect(clipboardRuns(transfer({ 'text/html': '<b>a</b>', 'text/plain': 'a' }))).toEqual([{ text: 'a', bold: true }]);
    expect(clipboardRuns(transfer({ 'text/html': '<img src="x.png">', 'text/plain': 'x.png' }))).toEqual([{ text: 'x.png' }]);
  });

  it('reads plain text as one run, a CRLF as its line feed', () => {
    expect(clipboardRuns(transfer({ 'text/plain': 'a\r\nb\tc' }))).toEqual([{ text: 'a\nb\tc' }]);
    expect(clipboardRuns(transfer({}))).toEqual([]);
  });
});

it('reads a lone CR in plain text as the line break an HTML paste of it gives', () => {
  expect(clipboardRuns(transfer({ 'text/plain': 'a\rb\r\nc' }))).toEqual([{ text: 'a\nb\nc' }]);
});

describe('htmlToRuns, an element by its own styles', () => {
  it('collapses white space an element resets to its initial value inside a pre', () => {
    expect(htmlToRuns('<pre><span style="white-space: initial">a   b</span></pre>')).toEqual([{ text: 'a b' }]);
  });

  it('takes off emphasis an element resets to its initial value', () => {
    for (const [tag, reset] of [['b', 'font-weight'], ['i', 'font-style']]) {
      expect(htmlToRuns(`<${tag}><span style="${reset}: initial">a</span></${tag}>`)).toEqual([{ text: 'a' }]);
    }
    for (const [tag, reset] of [['u', 'text-decoration'], ['sup', 'vertical-align']]) {
      expect(htmlToRuns(`<${tag} style="${reset}: initial">a</${tag}>`)).toEqual([{ text: 'a' }]);
    }
  });

  it('reads what the document root sets, which the body inherits', () => {
    expect(htmlToRuns('<html style="font-style:italic; white-space:pre"><body>a  b</body></html>'))
      .toEqual([{ text: 'a  b', italic: true }]);
    expect(htmlToRuns('<html style="visibility:hidden"><body>a<b style="visibility:visible">b</b></body></html>'))
      .toEqual([{ text: 'b', bold: true }]);
  });

  it('reads tabs as spaces where markup preserves spaces only', () => {
    expect(htmlToRuns('<span style="white-space-collapse: preserve-spaces">a\tb\nc</span>')).toEqual([{ text: 'a b c' }]);
  });

  it('leaves out a line break that is hidden, by its own visibility or its parent\'s', () => {
    expect(htmlToRuns('a<span style="visibility:hidden">x<br></span>b')).toEqual([{ text: 'ab' }]);
    expect(htmlToRuns('a<br style="visibility:hidden">b')).toEqual([{ text: 'ab' }]);
  });

  it('ends no line for a hidden block or row, while what is visible in one still does', () => {
    expect(htmlToRuns('a<div style="visibility:hidden">x</div>b')).toEqual([{ text: 'ab' }]);
    expect(htmlToRuns('a<div style="visibility:hidden">x<p style="visibility:visible">y</p></div>b')).toEqual([{ text: 'a\ny\nb' }]);
    expect(htmlToRuns('a<div style="visibility:hidden"><p>x</p><i style="display:table-cell">y</i></div>b')).toEqual([{ text: 'ab' }]);
  });

  it('reads an overlay stand-in by its own visibility', () => {
    const stand = (visibility: string): string => `<span data-break="2028" style="visibility:${visibility}">\n</span>`;
    expect(htmlToRuns(`a${stand('hidden')}b`)).toEqual([{ text: 'ab' }]);
    expect(htmlToRuns(`a<span style="visibility:hidden">x${stand('visible')}</span>b`)).toEqual([{ text: 'a\u2028b' }]);
    expect(htmlToRuns('a<span data-shows="" style="visibility:hidden"><span>ß</span>SS</span>b')).toEqual([{ text: 'ab' }]);
  });

  it('starts lines where an element\'s own display makes it a block, and none where it makes a block inline', () => {
    expect(htmlToRuns('<span style="display:block">a</span><span style="display:block">b</span>'))
      .toEqual([{ text: 'a\nb' }]);
    expect(htmlToRuns('<div style="display:inline">a</div><div style="display: inline-block">b</div>'))
      .toEqual([{ text: 'ab' }]);
  });

  it('reads a closed disclosure as its summary alone, and an open one whole', () => {
    expect(htmlToRuns('<details><summary>Heading</summary><p>Collapsed body</p></details>'))
      .toEqual([{ text: 'Heading' }]);
    expect(htmlToRuns('<details open><summary>Heading</summary><p>Body</p></details>'))
      .toEqual([{ text: 'Heading\nBody' }]);
  });

  it('opens a row at its first displayed cell, with no tab for a hidden one before it', () => {
    expect(htmlToRuns('<table><tr><td style="display:none">x</td><td>a</td><td>b</td></tr></table>'))
      .toEqual([{ text: 'a\tb' }]);
  });

  it('keeps a nested table\'s rows apart from the row of the cell holding it', () => {
    const inner = '<table><tr><td>B</td></tr><tr><td></td></tr></table>';
    expect(htmlToRuns(`<table><tr><td>A</td></tr><tr><td>${inner}</td><td>C</td></tr></table>`))
      .toEqual([{ text: 'A\nB\tC' }]);
  });

  for (const text of ['a\r\nb', 'a\rb', 'a\u2028b', 'a\u2029b', 'a\u000bb', 'a\u0085b']) {
    it(`reads the overlay's stand-ins in a copy of ${JSON.stringify(text)} as the breaks they stand for`, () => {
      const el = document.createElement('div');
      runsToDom([{ text }], el);
      expect(htmlToRuns(`<div style="white-space: pre">${el.innerHTML}</div>`)).toEqual([{ text }]);
    });
  }

  it('ends a block at any hard break the text ends in, as at a line feed', () => {
    for (const brk of ['\u2028', '\u2029', '\u000b', '\u0085']) {
      expect(htmlToRuns(`<pre>a${brk}</pre><p>b</p>`)).toEqual([{ text: `a${brk}b` }]);
      expect(htmlToRuns(`<p>a ${brk} b</p>`)).toEqual([{ text: `a${brk}b` }]);
      const el = document.createElement('div');
      runsToDom([{ text: `a${brk}` }], el);
      expect(htmlToRuns(`<p>${el.innerHTML}</p><p>b</p>`)).toEqual([{ text: `a${brk}b` }]);
    }
  });

  it('reads a CRLF copied from the overlay as one break, wherever it falls', () => {
    for (const [text, joined] of [['a\r\n', 'a\r\nb'], ['\r\n', '\r\nb'], ['a\r\r\n', 'a\r\r\nb'], ['a\r\n\n', 'a\r\n\nb']]) {
      const el = document.createElement('div');
      runsToDom([{ text: text! }], el);
      expect(htmlToRuns(`<div style="white-space: pre">${el.innerHTML}</div><p>b</p>`)).toEqual([{ text: joined }]);
    }
  });

  it('keeps the script a copied run took from its node, which reading the overlay back leaves to the node', () => {
    const el = document.createElement('div');
    runsToDom([{ text: 'a' }, { text: 'b', script: 'sub' }], el, { ...DEFAULT_TEXT_STYLE, script: 'super' });
    expect(htmlToRuns(el.innerHTML)).toEqual([{ text: 'a', script: 'super' }, { text: 'b', script: 'sub' }]);
    expect(domToRuns(el)).toEqual([{ text: 'a' }, { text: 'b', script: 'sub' }]);
  });

  it('reads an element with a break code that is no hard break as markup', () => {
    expect(htmlToRuns('<span data-break="41">x</span><span data-break="zz">y</span>')).toEqual([{ text: 'xy' }]);
  });
});

describe('htmlToRuns, drawings and formulas', () => {
  const text = (html: string): string => htmlToRuns(html).map((run) => run.text).join('');

  it('reads each text of a drawing on lines of its own, and nothing between its shapes', () => {
    expect(text('Before <svg><text x="0" y="15">Total</text></svg> after')).toBe('Before\nTotal\nafter');
    expect(text('<svg> <g> stray <text>a<tspan>b</tspan> <a><textPath>c</textPath></a></text>\n<text>d</text> </g> </svg>'))
      .toBe('ab c\nd');
    expect(text('a<svg> <path d="M0 0"/> </svg>b')).toBe('ab');
    expect(text('<svg><foreignObject><p>a</p><p>b</p></foreignObject></svg>')).toBe('a\nb');
    expect(text('<svg><text xml:space="preserve">a  b</text></svg>')).toBe('a  b');
  });

  it('leaves out what a drawing does not draw', () => {
    for (const tag of ['title', 'desc', 'defs', 'symbol', 'clipPath', 'linearGradient', 'g display="none"', 'g visibility="hidden"', 'g style="display:none"']) {
      expect(text(`a<svg><${tag}><text>x</text></${tag.split(' ')[0]}></svg>b`), tag).toBe('ab');
    }
    expect(text('<svg><g visibility="hidden"><text visibility="visible">x</text></g></svg>')).toBe('x');
  });

  it('keeps the emphasis a drawing sets by attribute or style, and not the lines of the text around it', () => {
    expect(htmlToRuns('<svg><text font-weight="bold">a<tspan style="font-style:italic" text-decoration="underline">b</tspan></text></svg>'))
      .toEqual([{ text: 'a', bold: true }, { text: 'b', bold: true, italic: true, underline: true }]);
    expect(htmlToRuns('<u>a<svg><text>b</text></svg></u>')).toEqual([{ text: 'a', underline: true }, { text: '\nb' }]);
  });

  it('reads a formula in its line, without its annotations', () => {
    expect(text('so <math> <semantics> <mrow> <mi>x</mi> <mo>=</mo> <mn>1</mn> </mrow> <annotation>x=1</annotation></semantics> </math> holds'))
      .toBe('so x=1 holds');
    expect(text('a<math display="block"><mi>x</mi></math>b')).toBe('a\nx\nb');
    expect(text('<math><mi>x</mi><mphantom><mi>y</mi></mphantom></math>')).toBe('x');
  });
});

describe('htmlToRuns, the box an element gets', () => {
  const text = (html: string): string => htmlToRuns(html).map((run) => run.text).join('');

  it('sets every element a browser gives lines of its own on them', () => {
    expect(text('Before<menu><button>One</button></menu>After')).toBe('Before\nOne\nAfter');
    for (const tag of ['center', 'dir', 'hgroup', 'legend', 'search', 'dialog open']) {
      expect(text(`a<${tag}>b</${tag.split(' ')[0]}>c`)).toBe('a\nb\nc');
    }
  });

  it('leaves out what a browser draws nothing for until its display says otherwise', () => {
    expect(text('a<dialog>x</dialog>b')).toBe('ab');
    expect(text('<ruby>漢<rp>(</rp><rt>kan</rt><rp>)</rp></ruby>')).toBe('漢kan');
    expect(text('a <span hidden style="display:inline">b</span> c')).toBe('a b c');
    expect(text('a <span hidden style="display:revert">b</span>c')).toBe('a c');
    expect(text('a<div hidden="until-found" style="display:block">x</div>b')).toBe('ab');
  });

  it('reads an inline-level display on a block tag as inline, and a block one as a block', () => {
    expect(text('a<div style="display:ruby">b</div>c')).toBe('abc');
    expect(text('a<div style="display:unset">b</div>c')).toBe('abc');
    expect(text('a<span style="display:block ruby">b</span>c')).toBe('a\nb\nc');
  });

  const row = (...cells: string[]): string => `<table><tr>${cells.join(' ')}</tr></table>`;
  const block = (html: string): string => `<td style="display:block">${html}</td>`;

  it('sets a block cell apart from a table cell by a tab, and from another block cell by a line', () => {
    expect(text(row(block('a'), '<td>b</td>'))).toBe('a\tb');
    expect(text(row('<td>a</td>', block('b')))).toBe('a\tb');
    expect(text(row(block('a'), block('b')))).toBe('a\nb');
    expect(text(row('<td>a</td>', block('b'), block('c'), '<td>d</td>'))).toBe('a\tb\nc\td');
  });

  it('keeps the outer cell\'s tab past a nested table with no text', () => {
    const empty = '<table><tr><td></td><td></td></tr></table>';
    expect(text(row('<td>a</td>', `<td>${empty}x</td>`))).toBe('a\tx');
    expect(text(row('<td>a</td>', `<td>${empty}</td>`, '<td>c</td>'))).toBe('a\t\tc');
    expect(text(row('<td>a</td>', `<td>b${empty}c</td>`, '<td>d</td>'))).toBe('a\tb\nc\td');
    expect(text(row('<td>a</td>', '<td><table><tr><td></td><td>b</td></tr></table>c</td>'))).toBe('a\t\tb\nc');
  });

  it('keeps a blank line before a cell\'s text, and none for a break that ends its cell', () => {
    expect(text(row('<td>a</td>', '<td><p><br></p><p>b</p></td>'))).toBe('a\t\nb');
    expect(text(row('<td>a</td>', '<td><br>b</td>'))).toBe('a\t\nb');
    expect(text(row('<td><p><br></p><p>a</p></td>', '<td>b</td>'))).toBe('\na\tb');
    expect(text(row('<td>a</td>', '<td><br></td>', '<td>c</td>'))).toBe('a\t\tc');
    expect(text(row('<td>a</td>', '<td><p><br></p></td>', '<td>c</td>'))).toBe('a\t\tc');
    expect(text(row('<td><br></td>', '<td>b</td>'))).toBe('\tb');
    expect(text(row('<td>a<br><br></td>', '<td>b</td>'))).toBe('a\n\tb');
    expect(text(row('<td><p>a</p><p><br></p></td>', '<td>b</td>'))).toBe('a\n\tb');
  });

  it('reads a row whose cells hold breaks alone as one blank line', () => {
    const rows = (...cells: string[]): string => `<table><tr><td>a</td></tr><tr>${cells.join('')}</tr><tr><td>b</td></tr></table>`;
    expect(text(rows('<td><br></td>'))).toBe('a\n\nb');
    expect(text(rows('<td><br></td>', '<td><br></td>'))).toBe('a\n\nb');
    expect(text(rows('<td></td>', '<td></td>'))).toBe('a\nb');
    expect(text(rows('<td>x<br><br></td>'))).toBe('a\nx\n\nb');
  });

  it('reads rows and cells made by display alone, through elements with no box', () => {
    const cell = (html: string): string => `<div style="display:table-cell">${html}</div>`;
    expect(text(`<div style="display:table-row">${cell('a')} ${cell('b')}</div>`)).toBe('a\tb');
    expect(text(`x<div>${cell('a')}<div style="display:contents">${cell('b')}</div></div>y`)).toBe('x\na\tb\ny');
    expect(text(`${cell('a')}<p>b</p>${cell('c')}`)).toBe('a\nb\nc');
    expect(text('<table><tr style="display:block"><td>a</td><td>b</td></tr></table>')).toBe('a\tb');
  });
});
