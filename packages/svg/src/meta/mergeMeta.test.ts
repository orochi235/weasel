import { describe, expect, it } from 'vitest';
import { mergeMeta } from './mergeMeta';
import { metaElementsXml } from './metaXml';
import type { NamespaceMeta } from '../types';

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

  it('keeps the added side\'s order across prefixes when its list sits on another bucket', () => {
    const ns = { p: 'urn:p', q: 'urn:q' };
    const have: NamespaceMeta = {
      p: { elements: { first: [el('p1')] }, content: [{ child: 'first', index: 0 }, { child: 'q:first', index: 0 }] },
      q: { elements: { first: [el('q1')] } },
    };
    const added: NamespaceMeta = {
      q: { elements: { second: [el('q2')] }, content: [{ child: 'second', index: 0 }, { child: 'p:second', index: 0 }] },
      p: { elements: { second: [el('p2')] } },
    };
    expect(metaElementsXml(mergeMeta(have, added), ns)).toBe(
      '<p:first n="p1"></p:first><q:first n="q1"></q:first><q:second n="q2"></q:second><p:second n="p2"></p:second>',
    );
  });

  it('writes every added element after the kept ones when only the kept side orders across prefixes', () => {
    const ns = { p: 'urn:p', q: 'urn:q' };
    const have: NamespaceMeta = {
      p: { elements: { only: [el('p0')] } },
      q: { elements: { first: [el('q1')] }, content: [{ child: 'first', index: 0 }, { child: 'p:only', index: 0 }] },
    };
    const added: NamespaceMeta = { p: { elements: { extra: [el('p3')] } } };
    expect(metaElementsXml(mergeMeta(have, added), ns)).toBe(
      '<q:first n="q1"></q:first><p:only n="p0"></p:only><p:extra n="p3"></p:extra>',
    );
  });

  it('keeps an empty order either side states, which writes none of the bucket\'s elements', () => {
    const hidden: NamespaceMeta = { a: { elements: { item: [el('1')] }, content: [] } };
    expect(metaElementsXml(hidden, namespaces)).toBe('');
    expect(metaElementsXml(mergeMeta(hidden, { a: { attrs: { k: 'v' } } }), namespaces)).toBe('');
    expect(metaElementsXml(mergeMeta({ a: { attrs: { k: 'v' } } }, hidden), namespaces)).toBe('');
  });

  it('keeps a later bucket\'s empty list under an order across prefixes, so it writes no element the list leaves out', () => {
    const across: NamespaceMeta = {
      a: { elements: { item: [el('1')] }, content: [{ child: 'item', index: 0 }, { child: 'b:item', index: 0 }] },
      b: { elements: { item: [el('2')], extra: [el('9')] }, content: [] },
    };
    expect(metaElementsXml(across, namespaces)).toBe('<a:item n="1"></a:item><b:item n="2"></b:item>');
    expect(metaElementsXml(mergeMeta(across, { a: { attrs: { k: 'v' } } }), namespaces)).toBe('<a:item n="1"></a:item><b:item n="2"></b:item>');
  });
});

it('merges plain buckets in namespace declaration order', () => {
  const ns = { b: 'urn:b', a: 'urn:a', c: 'urn:c', d: 'urn:d' };
  const item = { attrs: {} };
  const first = { a: { elements: { item: [item] } }, b: { elements: { item: [item] } } };
  const added = {
    c: { elements: { item: [item] }, content: [{ child: 'd:item', index: 0 }, { child: 'item', index: 0 }] },
    d: { elements: { item: [item] } },
  };
  expect(metaElementsXml(mergeMeta(first, added, ns), ns)).toBe(
    '<b:item></b:item><a:item></a:item><d:item></d:item><c:item></c:item>',
  );
});

it.each([undefined, [{ child: 'item', index: 0 }, { child: 'item', index: 0 }, { child: 'item', index: 1 }]])(
  'writes each sibling index once when an object is shared (%j)', (content) => {
    const item = { attrs: {} };
    const meta = { a: { elements: { item: [item, item] }, ...(content ? { content } : {}) } };
    expect(metaElementsXml(meta, { a: 'urn:a' })).toBe('<a:item></a:item><a:item></a:item>');
  },
);
