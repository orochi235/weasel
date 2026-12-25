import { describe, expect, it } from 'vitest';
import { cellLines } from './cellText';

describe('cellLines', () => {
  it('splits plain text at its line breaks', () => {
    expect(cellLines('One\nTwo', false)).toEqual(['One', 'Two']);
    expect(cellLines('', false)).toEqual([]);
  });

  it('keeps a tag in plain text as text', () => {
    expect(cellLines('a <b> c', false)).toEqual(['a <b> c']);
  });

  it('strips tags from HTML and keeps a break as a new line', () => {
    expect(cellLines('<b>Bold</b> word<br>next<br/>last', true)).toEqual(['Bold word', 'next', 'last']);
  });

  it('starts a new line at each block', () => {
    expect(cellLines('<div>First</div><div>Second</div>', true)).toEqual(['First', 'Second']);
    expect(cellLines('Lead<div>Then</div>', true)).toEqual(['Lead', 'Then']);
  });

  it('breaks lines at table rows, lists, and other blocks, and at a break with attributes', () => {
    expect(cellLines('<table><tr><td>a</td></tr><tr><td>b</td></tr></table>', true)).toEqual(['a', 'b']);
    expect(cellLines('x<ul><li>a</li></ul>y<pre>p</pre><blockquote>q</blockquote>r<hr>s', true)).toEqual(['x', 'a', 'y', 'p', 'q', 'r', 's']);
    expect(cellLines('a<br style="">b<BR class="c"/>c', true)).toEqual(['a', 'b', 'c']);
    expect(cellLines('<pref>a</pref><bring>b</bring>', true)).toEqual(['ab']);
  });

  it('keeps a table row\'s cells apart', () => {
    expect(cellLines('<table><tr><td>id</td><td>int</td></tr><tr><th>a</th> <th>b</th></tr></table>', true)).toEqual(['id int', 'a b']);
  });

  it('keeps the spaces and line breaks inside a pre', () => {
    expect(cellLines('<pre>a\n  b</pre>', true)).toEqual(['a', '  b']);
    expect(cellLines('x  y<pre>\n p  q \r\nr</pre>z  w', true)).toEqual(['x y', ' p  q ', 'r', 'z w']);
  });

  it('decodes entities', () => {
    expect(cellLines('a&nbsp;&amp;&nbsp;b &lt;c&gt; &#65;&#x42;', true)).toEqual(['a & b <c> AB']);
    // An HTML parser reads a reference past the last code point as U+FFFD, as a browser shows it.
    expect(cellLines('&#99999999;', true)).toEqual(['\uFFFD']);
  });

  it('keeps an empty line between two, and none at either end', () => {
    expect(cellLines('<div>a</div><div><br></div><div>b</div>', true)).toEqual(['a', '', 'b']);
  });

  it('folds HTML whitespace as a browser does, breaking only at a break or a block', () => {
    expect(cellLines('First part\nsecond part', true)).toEqual(['First part second part']);
    expect(cellLines('a    b\t c', true)).toEqual(['a b c']);
    expect(cellLines('one <br>  two', true)).toEqual(['one', 'two']);
    expect(cellLines('a&nbsp;&nbsp;b', true)).toEqual(['a  b']);
    expect(cellLines('a  b\nc', false)).toEqual(['a  b', 'c']);
  });

  it('leaves no blank line where whitespace stands between two blocks', () => {
    expect(cellLines('<div>First</div> <div>Second</div>', true)).toEqual(['First', 'Second']);
    expect(cellLines('<div>a</div>\n  <p>b</p>\n  <div>c</div>', true)).toEqual(['a', 'b', 'c']);
  });

  it('shows nothing of a comment, a script, or a style', () => {
    expect(cellLines('Ready<!-- <div>x</div> -->Now', true)).toEqual(['ReadyNow']);
    expect(cellLines('a<script>b</script><style>p { }</style>c', true)).toEqual(['ac']);
  });

  it('ends a tag at its close, not at a quoted greater-than sign', () => {
    expect(cellLines('<span title="1 > 0">Ready</span>', true)).toEqual(['Ready']);
    expect(cellLines("<div data-x='a>b'>One</div><div>Two</div>", true)).toEqual(['One', 'Two']);
  });
});
