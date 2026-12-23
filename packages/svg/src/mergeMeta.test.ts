import { describe, expect, it } from 'vitest';
import { mergeMeta } from './mergeMeta';
import { metaElementsXml } from './metaXml';
import type { NamespaceMeta } from './types';

describe('mergeMeta', () => {
  const namespaces = { a: 'urn:a', b: 'urn:b' };
  const el = (n: string) => ({ attrs: { n } });
  const ordered: NamespaceMeta = {
    a: { elements: { item: [el('1'), el('3')], note: [el('4')] }, content: [{ child: 'item', index: 0 }, { child: 'b:item', index: 0 }, { child: 'item', index: 1 }, { child: 'note', index: 0 }] },
    b: { elements: { item: [el('2')] } },
  };

  it('keeps an ordered bucket\'s order through a merge that adds elements', () => {
    const merged = mergeMeta(ordered, { a: { elements: { extra: [el('5')] } } });
    expect(metaElementsXml(merged, namespaces)).toBe(
      '<a:item n="1"></a:item><b:item n="2"></b:item><a:item n="3"></a:item><a:note n="4"></a:note><a:extra n="5"></a:extra>',
    );
  });

  it('drops the references to what the other side replaced, and writes its replacement', () => {
    const merged = mergeMeta(ordered, { b: { elements: { item: [el('6')] } } });
    expect(metaElementsXml(merged, namespaces)).toBe(
      '<a:item n="1"></a:item><a:item n="3"></a:item><a:note n="4"></a:note><b:item n="6"></b:item>',
    );
  });
});
