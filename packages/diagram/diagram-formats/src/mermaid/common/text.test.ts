import { describe, expect, it } from 'vitest';
import { decodeEntities } from '../../graphRead';
import { mermaidEscaped, mermaidIds, spelledBreaks, textLines } from './text';

describe('mermaidIds', () => {
  it('never picks a reserved id for a renamed one', () => {
    const classes = mermaidIds(['direction']);
    expect(classes.get('direction')).toBe('direction_');
    const namespaces = mermaidIds(['direction['], { reserved: [...classes.values()] });
    expect(namespaces.get('direction[')).not.toBe('direction_');
  });

  it('tells renamed of each id it writes as another, and only those', () => {
    const heard: [string, string][] = [];
    mermaidIds(['a', 'b c'], { renamed: (id, written) => heard.push([id, written]) });
    expect(heard).toEqual([['b c', 'b_c']]);
  });
});

describe('a markdown string\'s emphasis', () => {
  const md = (text: string) => textLines(`\`${text}\``);

  it('drops matched ** and __ pairs', () => {
    expect(md('**bold** and __bold__')).toEqual(['bold and bold']);
  });

  it('keeps what is inside a code span, an unpaired **, and an intraword __', () => {
    expect(md('call `__init__` now')).toEqual(['call `__init__` now']);
    expect(md('2 ** 3')).toEqual(['2 ** 3']);
    expect(md('a **b')).toEqual(['a **b']);
    expect(md('snake__case__name')).toEqual(['snake__case__name']);
    expect(md('**a `__x__` b**')).toEqual(['a `__x__` b']);
  });
});

describe('literal text that looks like an entity', () => {
  it('reads back as written through mermaidEscaped and spelledBreaks', () => {
    for (const text of ['&sup2;', '&frac12;', '&&sup2;', 'x &#178; y']) {
      expect(textLines(mermaidEscaped([text]))).toEqual([text]);
      // The class writer, spelledBreaks' caller, spells a `#` before it.
      if (!text.includes('#')) expect(decodeEntities(spelledBreaks(text), true)).toBe(text);
    }
  });
});

describe('spelling an & that opens an entity', () => {
  it('covers every name the reader decodes, digits after the first letter included', () => {
    for (const text of ['&frac12;', '&sup1;', '&amp;', '&#65;', '&#x41;', 'a & b']) expect(decodeEntities(mermaidEscaped([text]), true)).toBe(text);
    // spelledBreaks leaves `#` as it is, so it is read back only where no `#n;` follows the `&`.
    for (const text of ['&frac12;', '&sup1;', '&amp;', 'a & b']) expect(decodeEntities(spelledBreaks(text), true)).toBe(text);
  });
});
