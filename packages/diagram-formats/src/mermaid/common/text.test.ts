import { describe, expect, it } from 'vitest';
import { decodeEntities } from '../../graphRead';
import { mermaidEscaped, mermaidIds, spelledBreaks } from './text';

describe('mermaidIds', () => {
  it('never picks a reserved id for a renamed one', () => {
    const classes = mermaidIds(['direction']);
    expect(classes.get('direction')).toBe('direction_');
    const namespaces = mermaidIds(['direction['], { reserved: [...classes.values()] });
    expect(namespaces.get('direction[')).not.toBe('direction_');
  });
});

describe('spelling an & that opens an entity', () => {
  it('covers every name the reader decodes, digits after the first letter included', () => {
    for (const text of ['&frac12;', '&sup1;', '&amp;', '&#65;', '&#x41;', 'a & b']) expect(decodeEntities(mermaidEscaped([text]), true)).toBe(text);
    // spelledBreaks leaves `#` as it is, so it is read back only where no `#n;` follows the `&`.
    for (const text of ['&frac12;', '&sup1;', '&amp;', 'a & b']) expect(decodeEntities(spelledBreaks(text), true)).toBe(text);
  });
});
