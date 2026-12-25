import { describe, expect, it } from 'vitest';
import { Warnings } from '@weasel-js/registry';
import { Membership, decodeEntities, markupLines, withEdgeIds } from './graphRead';

describe('Warnings', () => {
  it('keeps each warning once, and gathers a list warning into one sentence', () => {
    const w = new Warnings();
    w.add('One.');
    w.list('Dropped', 'a');
    w.add('One.');
    w.list('Dropped', 'b');
    w.list('Dropped', 'a');
    expect(w.all()).toEqual(['One.', 'Dropped: a, b.']);
  });
});

describe('text', () => {
  it('decodes named and numbered references, and Mermaid\'s hash spelling when asked', () => {
    expect(decodeEntities('&lt;a&gt; &amp; &#65;&#x42; &bogus;')).toBe('<a> & AB &bogus;');
    expect(decodeEntities('#quot;hi#quot; #35; #9829;', true)).toBe('"hi" # ♥');
    expect(decodeEntities('#quot;', false)).toBe('#quot;');
    // `&` opens only an HTML reference, `#` only Mermaid's: `&65;` and `&x41;` are neither, `##65;` is a `#` then `#65;`.
    expect(decodeEntities('&65; &x41; ##65; &#65;', true)).toBe('&65; &x41; #A A');
    // A name made of `x` and hex digits is a name, not a hex reference; Mermaid has no hex spelling.
    expect(decodeEntities('&xa; &xcafe; &#xa9;')).toBe('&xa; &xcafe; ©');
    expect(decodeEntities('#xa; #x41; &xa;', true)).toBe('#xa; #x41; &xa;');
    expect(decodeEntities('&#1114112; &#x110000; &#1114111;')).toBe('&#1114112; &#x110000; \u{10ffff}');
    // A name may hold digits after its first letter, as `frac12` and `sup2` do.
    expect(decodeEntities('&frac12; cup, m&sup2;')).toBe('½ cup, m²');
    expect(decodeEntities('x#sup2;', true)).toBe('x²');
  });

  it('reads every HTML 4 named reference, by its exact case', () => {
    expect(decodeEntities('caf&eacute; &mdash; &copy; &Omega;&omega; &rArr; &euro; &lang;')).toBe('café — © Ωω ⇒ € \u2329');
    expect(decodeEntities('&Eacute; &EACUTE; &AMP; &Nbsp;')).toBe('É &EACUTE; & \u00a0');
    expect(decodeEntities('#eacute;', true)).toBe('é');
  });

  it('reads markup as lines, breaking at <br> and dropping tags', () => {
    expect(markupLines('<b>Bold</b> text<br/>next <i>line</i>')).toEqual(['Bold text', 'next line']);
    expect(markupLines('one<BR ALIGN="LEFT"/>two<br class=x>three<bR\n/>four')).toEqual(['one', 'two', 'three', 'four']);
    expect(markupLines('a<bra>b')).toEqual(['ab']);
  });

  it('keeps a literal comparison, and drops a whole tag whose quoted attribute holds a >', () => {
    expect(markupLines('Check x < 10 and y > 5')).toEqual(['Check x < 10 and y > 5']);
    expect(markupLines('a <3 b > c')).toEqual(['a <3 b > c']);
    expect(markupLines('<TD HREF="https://example.com/?q=a>b">Open</TD>')).toEqual(['Open']);
    expect(markupLines('one<br title="a>b"/>two<!-- <b> -->')).toEqual(['one', 'two']);
  });

  it('keeps a no-break space at either end of a line', () => {
    expect(markupLines('  &nbsp;&nbsp;indented&nbsp; <br/> x ')).toEqual(['\u00a0\u00a0indented\u00a0', 'x']);
    expect(markupLines('#nbsp;x', true)).toEqual(['\u00a0x']);
  });
});

describe('Membership', () => {
  it('keeps a node in the first cluster to name it, moving it only deeper', () => {
    const w = new Warnings();
    const m = new Membership(w, 'DOT');
    m.openCluster('outer', null);
    m.openCluster('inner', 'outer');
    m.openCluster('other', null);
    m.place('a', null);
    m.place('a', 'outer');
    m.place('a', 'inner');
    m.place('a', 'outer');
    m.place('b', 'outer');
    m.place('b', 'other');
    expect(m.members('outer')).toEqual(['b', 'inner']);
    expect(m.members('inner')).toEqual(['a']);
    expect(w.all()).toEqual(['DOT nodes in two clusters, kept in the first: b.']);
  });
});

describe('withEdgeIds', () => {
  it('names each edge by its ends, numbering repeats and skipping taken ids', () => {
    const edges = withEdgeIds([{ from: 'a', to: 'b' }, { from: 'a', to: 'b' }, { from: 'b', to: 'c' }], ['b-c']);
    expect(edges.map((e) => e.id)).toEqual(['a-b', 'a-b-2', 'b-c-2']);
  });

  it('keeps an edge object listed twice under its id once, minting the second occurrence its own', () => {
    const e = { id: 'x', from: 'a', to: 'b' };
    expect(withEdgeIds([e, e], []).map((d) => d.id)).toEqual(['x', 'a-b']);
  });
});
