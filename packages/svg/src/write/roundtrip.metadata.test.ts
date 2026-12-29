import { NESTING_LIMIT } from '../read/nestingLimit';
import { getOwn } from '@weasel-js/registry';
import { describe, it, expect } from 'vitest';
import { parseSvg, serializeSvg } from '../index';
import * as F from '../__fixtures__/fixtures';

describe('round-trip', () => {
  it('generic namespace pass-through: two declared namespaces stay isolated', () => {
    const namespaces = {
      foo: 'https://example.com/foo',
      bar: 'https://example.com/bar',
    };
    const first = parseSvg(F.TWO_NAMESPACES_SVG, { namespaces });
    expect(first.warnings).toEqual([]);

    // Document-level: each prefix has its own attrs bucket.
    expect(first.documentMeta?.foo?.attrs?.rootAttr).toBe('alpha');
    expect(first.documentMeta?.bar?.attrs?.rootAttr).toBe('beta');
    // Document-level: foo has a <registry> element with two <item> children;
    // bar has no document-level elements.
    expect(first.documentMeta?.foo?.elements?.registry).toBeDefined();
    expect(first.documentMeta?.foo?.elements!.registry[0].children?.item).toHaveLength(2);
    expect(first.documentMeta?.foo?.elements!.registry[0].children!.item[0].attrs.id).toBe('a');
    expect(first.documentMeta?.bar?.elements).toBeUndefined();

    // Per-element: <g> has foo:group + bar:tag; the inner <path> has foo:annotation.
    const g = first.nodes[0];
    if (g.kind !== 'group') throw new Error('expected group');
    expect(g.meta?.foo?.attrs?.group).toBe('g1');
    expect(g.meta?.bar?.attrs?.tag).toBe('left');
    const leaf = g.children[0];
    expect(leaf.meta?.foo?.attrs?.annotation).toBe('leaf');

    // Serialize back: prefixes survive, attribute values survive, the
    // <registry> sub-tree comes back. Undeclared namespaces would be
    // silently dropped — but we declared both.
    const out = serializeSvg(first.nodes, {
      viewBox: { x: 0, y: 0, width: 100, height: 100 },
      namespaces,
      documentMeta: first.documentMeta,
    });
    expect(out).toContain('xmlns:foo="https://example.com/foo"');
    expect(out).toContain('xmlns:bar="https://example.com/bar"');
    expect(out).toContain('foo:rootAttr="alpha"');
    expect(out).toContain('bar:rootAttr="beta"');
    expect(out).toContain('foo:group="g1"');
    expect(out).toContain('bar:tag="left"');
    expect(out).toContain('foo:annotation="leaf"');
    expect(out).toContain('<foo:registry>');
    expect(out).toContain('<foo:item id="a" name="Alpha"');

    // Second parse equals first parse on every namespaced field.
    const second = parseSvg(out, { namespaces });
    expect(second.documentMeta).toEqual(first.documentMeta);
    const g2 = second.nodes[0];
    if (g2.kind !== 'group') throw new Error('expected group');
    expect(g2.meta).toEqual(g.meta);
    expect(g2.children[0].meta).toEqual(leaf.meta);
  });

  it('document-level metadata: viewBox, wd:paperSize, wd:units, title', () => {
    const namespaces = { wd: 'https://weaseldraw.app/svg-ext' };
    const first = parseSvg(F.WEASELDRAW_MINIMAL_SVG, { namespaces });
    expect(first.viewBox).toEqual({ x: 0, y: 0, width: 816, height: 1056 });
    expect(first.documentMeta?.wd?.attrs?.paperSize).toBe('letter');
    expect(first.documentMeta?.wd?.attrs?.units).toBe('px');
    expect(first.title).toBe('My Doc');

    const out = serializeSvg(first.nodes, {
      viewBox: first.viewBox,
      width: first.viewBox!.width,
      height: first.viewBox!.height,
      title: first.title,
      namespaces,
      documentMeta: first.documentMeta,
    });
    expect(out).toContain('xmlns:wd="https://weaseldraw.app/svg-ext"');
    expect(out).toContain('width="816"');
    expect(out).toContain('height="1056"');
    expect(out).toContain('wd:paperSize="letter"');
    expect(out).toContain('wd:units="px"');
    expect(out).toContain('<title>My Doc</title>');

    const second = parseSvg(out, { namespaces });
    expect(second.viewBox).toEqual(first.viewBox);
    expect(second.documentMeta?.wd?.attrs?.paperSize).toBe('letter');
    expect(second.title).toBe('My Doc');
  });

  it('generic namespace pass-through: undeclared namespaces are dropped on serialize', () => {
    // Parse declaring only `foo`. The `bar:*` content lives in the source
    // XML DOM but is not promoted into `meta`. When we re-serialize, the
    // bar attributes vanish — there is no `meta.bar` for the writer to find.
    const first = parseSvg(F.TWO_NAMESPACES_SVG, { namespaces: { foo: 'https://example.com/foo' } });
    expect(first.documentMeta?.foo).toBeDefined();
    expect(first.documentMeta?.bar).toBeUndefined();
    const out = serializeSvg(first.nodes, {
      viewBox: { x: 0, y: 0, width: 100, height: 100 },
      namespaces: { foo: 'https://example.com/foo' },
      documentMeta: first.documentMeta,
    });
    expect(out).toContain('foo:rootAttr="alpha"');
    expect(out).not.toContain('bar:rootAttr');
    expect(out).not.toContain('xmlns:bar');
  });
  it('keeps namespaced names like constructor and __proto__ as data', () => {
    const namespaces = { foo: 'https://example.com/foo' };
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:foo="https://example.com/foo" foo:constructor="c">`
      + `<foo:constructor foo:__proto__="p"><foo:toString/></foo:constructor>`
      + `<g foo:toString="t"><foo:constructor/></g></svg>`;
    const { documentMeta, nodes } = parseSvg(svg, { namespaces });
    expect(Object.hasOwn(documentMeta!.foo.attrs!, 'constructor')).toBe(true);
    const el = getOwn(documentMeta!.foo.elements!, 'constructor')![0]!;
    expect(Object.hasOwn(el.attrs, 'foo:__proto__')).toBe(true);
    expect(Object.getPrototypeOf(el.attrs)).toBe(Object.prototype);
    expect(getOwn(el.children!, 'toString')).toHaveLength(1);
    expect(getOwn(nodes[0].meta!.foo.attrs!, 'toString')).toBe('t');
    expect(getOwn(nodes[0].meta!.foo.elements!, 'constructor')).toHaveLength(1);
  });

  it('reads no meta for a declared prefix the document does not use', () => {
    const out = serializeSvg([], {
      viewBox: { x: 0, y: 0, width: 1, height: 1 },
      namespaces: { constructor: 'https://example.com/c' },
      documentMeta: {},
    });
    expect(out).toContain('xmlns:constructor=');
  });
});

describe('a namespaced element whose attributes share a local name', () => {
  it('keeps id and foo:id apart through parse and serialize', () => {
    const namespaces = { foo: 'https://example.com/foo' };
    const src = '<svg xmlns="http://www.w3.org/2000/svg" xmlns:foo="https://example.com/foo" xmlns:xlink="http://www.w3.org/1999/xlink">'
      + '<foo:item id="a" foo:id="b" xml:lang="en" xlink:href="#x"/><rect width="1" height="1"/></svg>';
    const first = parseSvg(src, { namespaces });
    const item = first.documentMeta?.foo?.elements?.item[0];
    expect(item?.attrs).toEqual({ id: 'a', 'foo:id': 'b', 'xml:lang': 'en' });
    const out = serializeSvg(first.nodes, { namespaces, documentMeta: first.documentMeta });
    expect(parseSvg(out, { namespaces }).documentMeta).toEqual(first.documentMeta);
  });

  it('keeps a child in another declared namespace in its own through parse and serialize', () => {
    const namespaces = { a: 'https://example.com/a', b: 'https://example.com/b' };
    const src = '<svg xmlns="http://www.w3.org/2000/svg" xmlns:a="https://example.com/a" xmlns:b="https://example.com/b">'
      + '<a:meta><b:item x="1"/><a:item/></a:meta><rect width="1" height="1"/></svg>';
    const first = parseSvg(src, { namespaces });
    const meta = first.documentMeta?.a?.elements?.meta[0];
    expect(Object.keys(meta?.children ?? {})).toEqual(['b:item', 'item']);
    const out = serializeSvg(first.nodes, { namespaces, documentMeta: first.documentMeta });
    expect(out).toContain('<b:item x="1"></b:item><a:item></a:item>');
    expect(parseSvg(out, { namespaces }).documentMeta).toEqual(first.documentMeta);
  });
});

describe('a namespaced element\'s content order', () => {
  const namespaces = { m: 'https://example.com/m' };
  const svg = (meta: string) => '<svg xmlns="http://www.w3.org/2000/svg" xmlns:m="https://example.com/m">'
    + `${meta}<rect width="1" height="1"/></svg>`;
  const again = (src: string) => {
    const first = parseSvg(src, { namespaces });
    return serializeSvg(first.nodes, { namespaces, documentMeta: first.documentMeta });
  };

  it('keeps text between child elements, and children of one name apart, through parse and serialize', () => {
    const out = again(svg('<m:label>Before<m:b/>after</m:label><m:list><m:a n="1"/><m:b/><m:a n="2"/></m:list>'));
    expect(out).toContain('<m:label>Before<m:b></m:b>after</m:label>');
    expect(out).toContain('<m:list><m:a n="1"></m:a><m:b></m:b><m:a n="2"></m:a></m:list>');
  });

  it('keeps top-level elements of one name apart', () => {
    expect(again(svg('<m:a n="1"/><m:b/><m:a n="2"/>'))).toContain('<m:a n="1"></m:a><m:b></m:b><m:a n="2"></m:a>');
  });

  it('records no order where grouping by name keeps it', () => {
    const first = parseSvg(svg('<m:list><m:a/><m:a/><m:b/></m:list>'), { namespaces });
    expect(first.documentMeta?.m?.content).toBeUndefined();
    expect(first.documentMeta?.m?.elements?.list[0]?.content).toBeUndefined();
  });
});

describe('metadata siblings in more than one namespace', () => {
  const namespaces = { a: 'urn:a', b: 'urn:b' };
  const items = '<a:item n="1"/><b:item n="2"/><a:item n="3"/>';
  const written = '<a:item n="1"></a:item><b:item n="2"></b:item><a:item n="3"></a:item>';
  const svg = (body: string) => `<svg xmlns="http://www.w3.org/2000/svg" xmlns:a="urn:a" xmlns:b="urn:b">${body}</svg>`;

  it('keep their order at the root and on a group, with both namespaces declared', () => {
    const first = parseSvg(svg(`${items}<g>${items}<rect width="1" height="1"/></g>`), { namespaces });
    const out = serializeSvg(first.nodes, { namespaces, documentMeta: first.documentMeta });
    expect(out.split(written)).toHaveLength(3);
  });

  it('write those in the one declared namespace, once each, with the other left undeclared', () => {
    const first = parseSvg(svg(`${items}<g>${items}<rect width="1" height="1"/></g>`), { namespaces });
    const out = serializeSvg(first.nodes, { namespaces: { b: 'urn:b' }, documentMeta: first.documentMeta });
    expect(out.split('<b:item n="2"></b:item>')).toHaveLength(3);
    expect(out).not.toContain('a:item');
  });
});

describe('a namespaced element\'s attributes', () => {
  it('keeps an ordinary attribute whose name starts with xmlns, and leaves the declarations out', () => {
    const namespaces = { m: 'https://example.com/m' };
    const first = parseSvg('<svg xmlns="http://www.w3.org/2000/svg">'
      + '<m:source xmlns:m="https://example.com/m" xmlnsVersion="2"/></svg>', { namespaces });
    expect(first.documentMeta?.m?.elements?.source[0]?.attrs).toEqual({ xmlnsVersion: '2' });
  });
});

describe('a namespaced element\'s text', () => {
  const namespaces = { m: 'urn:meta' };
  const meta = (body: string) => parseSvg(
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:m="urn:meta">${body}</svg>`, { namespaces },
  ).documentMeta?.m?.elements;

  it('takes no text from a child in an undeclared namespace', () => {
    expect(meta('<m:record xmlns:u="urn:other"><u:entry>discard me</u:entry></m:record>')?.record[0]?.text).toBeUndefined();
  });

  it('keeps text that is only whitespace', () => {
    expect(meta('<m:separator xml:space="preserve">   </m:separator>')?.separator[0]?.text).toBe('   ');
  });
});

it('preserves whitespace between metadata children according to inherited xml:space', () => {
  const namespaces = { m: 'urn:meta' };
  const kept = '<m:label><m:word>A</m:word> <m:word>B</m:word></m:label>';
  const folded = '<m:label xml:space="default"><m:word>A</m:word> <m:word>B</m:word></m:label>';
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:m="urn:meta"><m:labels xml:space="preserve">${kept}${folded}</m:labels></svg>`;
  const { nodes, documentMeta } = parseSvg(svg, { namespaces });
  const xml = serializeSvg(nodes, { namespaces, documentMeta });
  expect(xml).toContain(kept);
  expect(xml).toContain(folded.replace('</m:word> <m:word>', '</m:word><m:word>'));
});

describe('metadata text across saves', () => {
  const namespaces = { m: 'urn:metadata' };
  const save = (body: string, rootAttrs = ''): string => {
    const parsed = parseSvg(`<svg xmlns="http://www.w3.org/2000/svg" xmlns:m="urn:metadata" xmlns:u="urn:unknown" ${rootAttrs}>${body}</svg>`, { namespaces });
    return serializeSvg(parsed.nodes, { namespaces, documentMeta: parsed.documentMeta });
  };

  it('keeps a nonbreaking space between identically named children', () => {
    expect(save('<m:label><m:w>A</m:w>&#160;<m:w>B</m:w></m:label>')).toContain('</m:w>\u00a0<m:w>');
  });

  it('keeps preserved whitespace around a discarded child', () => {
    expect(save('<m:label xml:space="preserve"> <u:item/> </m:label>')).toContain('>  </m:label>');
  });

  it('keeps inherited space preservation when saved again', () => {
    const once = save('<m:label><m:w>A</m:w> <m:w>B</m:w></m:label>', 'xml:space="preserve"');
    const parsed = parseSvg(once, { namespaces });
    expect(serializeSvg(parsed.nodes, { namespaces, documentMeta: parsed.documentMeta })).toContain('</m:w> <m:w>');
  });

  it('keeps text on both sides of children past the nesting limit', () => {
    const wrap = '<m:level>'.repeat(NESTING_LIMIT - 1);
    const end = '</m:level>'.repeat(NESTING_LIMIT - 1);
    expect(save(`${wrap}<m:label>Before<m:cut/>between<m:cut/>after</m:label>${end}`)).toContain('<m:label>Beforebetweenafter</m:label>');
  });
});

it('keeps one attribute per expanded name when namespace aliases collide', () => {
  const namespaces = { a: 'urn:status', b: 'urn:status' };
  const warnings: string[] = [];
  const xml = serializeSvg([], {
    namespaces, onWarn: (message) => warnings.push(message),
    documentMeta: {
      a: { attrs: { status: 'first' }, elements: { label: [{ attrs: { 'b:status': 'preferred', 'a:status': 'first' } }] } },
      b: { attrs: { status: 'preferred' } },
    },
  });
  const parsed = parseSvg(xml, { namespaces });
  expect(parsed.warnings).toEqual([]);
  expect(parsed.documentMeta?.b?.attrs?.status).toBe('preferred');
  expect(parsed.documentMeta?.b?.elements?.label[0]?.attrs).toEqual({ 'b:status': 'preferred' });
  expect(warnings.some((message) => message.includes('status'))).toBe(true);
});
