import { describe, it, expect } from 'vitest';
import { pathFromD } from '@weasel-js/core';
import { serializeSvg } from './serialize';
import type { SvgNode } from '../types';

const path = (extra: Record<string, unknown> = {}): SvgNode => ({
  kind: 'path' as const,
  path: pathFromD('M0 0 L50 0'),
  fill: { kind: 'none' as const },
  stroke: { paint: { kind: 'solid' as const, color: '#000' }, width: 2 },
  ...extra,
} as SvgNode);

describe('serializeSvg decorate', () => {
  it('adds attributes to the element carrying the id', () => {
    const out = serializeSvg([path({ id: 'a' })], { decorate: { attrsOf: () => ({ pathLength: '1' }) } });
    expect(out).toMatch(/<path id="a" [^>]*pathLength="1"/);
  });

  it('writes children inside the element, making it non-empty', () => {
    const out = serializeSvg([path({ id: 'a' })], {
      decorate: { childrenOf: () => '<animate attributeName="opacity"/>' },
    });
    expect(out).toMatch(/<path id="a" [^>]*><animate attributeName="opacity"\/><\/path>/);
  });

  it('writes children after existing children of a group', () => {
    const group = { kind: 'group' as const, id: 'g', children: [path({ id: 'a' })] } as SvgNode;
    const out = serializeSvg([group], { decorate: { childrenOf: (id) => `<x data-for="${id}"/>` } });
    expect(out).toMatch(/<x data-for="g"\/><\/g>/);
  });

  it('puts style in a <style> right after the title, escaped as text', () => {
    const out = serializeSvg([path()], { title: 'T', decorate: { style: 'a>b{x:1}c<d&e' } });
    expect(out).toContain('<title>T</title><style>a&gt;b{x:1}c&lt;d&amp;e</style>');
  });

  it('writes a character XML cannot hold in the style as U+FFFD, warning', () => {
    const warnings: string[] = [];
    const out = serializeSvg([path()], { decorate: { style: '#a{content:"\u0001"}' }, onWarn: (m) => warnings.push(m) });
    expect(out).toContain('<style>#a{content:"\uFFFD"}</style>');
    expect(warnings.filter((m) => m.includes('U+FFFD'))).toHaveLength(1);
    expect(new DOMParser().parseFromString(out, 'image/svg+xml').querySelector('parsererror')).toBeNull();
  });

  it('escapes a CDATA terminator in the style, so the document parses', () => {
    const out = serializeSvg([path()], { decorate: { style: '[data-x="]]>"]{fill:red}' } });
    expect(new DOMParser().parseFromString(out, 'image/svg+xml').querySelector('parsererror')).toBeNull();
    expect(out).toContain('<style>[data-x="]]&gt;"]{fill:red}</style>');
  });

  it('replaces an attribute the element already has, rather than writing it twice', () => {
    const out = serializeSvg([path({ id: 'a' })], { decorate: { attrsOf: () => ({ 'stroke-width': '5' }) } });
    expect(out.match(/stroke-width=/g)).toHaveLength(1);
    expect(out).toMatch(/<path id="a" [^>]*stroke-width="5"/);
    expect(new DOMParser().parseFromString(out, 'image/svg+xml').querySelector('parsererror')).toBeNull();
  });

  it('escapes attribute values', () => {
    const out = serializeSvg([path({ id: 'a' })], { decorate: { attrsOf: () => ({ 'data-x': 'a"b<c&d' }) } });
    expect(out).toContain('data-x="a&quot;b&lt;c&amp;d"');
  });

  it('never asks about a node with no id', () => {
    const asked: string[] = [];
    const out = serializeSvg([path()], {
      decorate: { attrsOf: (id) => { asked.push(id); return { pathLength: '1' }; }, childrenOf: (id) => { asked.push(id); return '<a/>'; } },
    });
    expect(asked).toEqual([]);
    expect(out).not.toContain('pathLength');
  });

  it('decorates the group an outlined stroke and its path are written in, saying nothing', () => {
    const warnings: string[] = [];
    const outlined = path({ id: 'o', path: pathFromD('M0 0 L50 0 L50 50 Z'), stroke: { paint: { kind: 'solid', color: '#000' }, width: 2, align: 'inner' } });
    const out = serializeSvg([outlined], { decorate: { attrsOf: () => ({ 'data-d': '1' }), childrenOf: () => '<animate/>' }, onWarn: (m) => warnings.push(m) });
    expect(out.match(/data-d="1"/g)).toHaveLength(1);
    expect(out).toMatch(/<g id="o" [^>]*data-d="1"><path [^>]*\/><path [^>]*\/><animate\/><\/g><\/svg>$/);
    expect(warnings.filter((m) => m.includes('decoration'))).toEqual([]);
  });

  it('does not warn for a plain path', () => {
    const warnings: string[] = [];
    serializeSvg([path({ id: 'a' })], { decorate: { attrsOf: () => ({ 'data-d': '1' }) }, onWarn: (m) => warnings.push(m) });
    expect(warnings.filter((m) => m.includes('decoration'))).toEqual([]);
  });
});

describe('serializeSvg decorate on a hidden node', () => {
  it('writes one display, the decoration\'s, so the document parses', () => {
    const out = serializeSvg([path({ id: 'a', hidden: true })], { decorate: { attrsOf: () => ({ display: 'none' }) } });
    expect(out.match(/display=/g)).toHaveLength(1);
    expect(new DOMParser().parseFromString(out, 'image/svg+xml').querySelector('parsererror')).toBeNull();
  });

  it('still hides a hidden node a decoration gives other attributes', () => {
    const out = serializeSvg([path({ id: 'a', hidden: true })], { decorate: { attrsOf: () => ({ 'data-d': '1' }) } });
    expect(out).toMatch(/<path [^>]*display="none"[^>]*data-d="1"/);
  });
});

describe('serializeSvg decorate and the node id', () => {
  it('keeps the node\'s id, warning, when a decoration names another', () => {
    const warnings: string[] = [];
    const out = serializeSvg([path({ id: 'shape' })], { decorate: { attrsOf: () => ({ id: 'other', 'data-d': '1' }) }, onWarn: (m) => warnings.push(m) });
    expect(out).toMatch(/<path id="shape" [^>]*data-d="1"/);
    expect(out).not.toContain('other');
    expect(warnings.filter((m) => m.includes('"shape"') && m.includes('"other"'))).toHaveLength(1);
  });

  it('says nothing when a decoration restates the id', () => {
    const warnings: string[] = [];
    const out = serializeSvg([path({ id: 'shape' })], { decorate: { attrsOf: () => ({ id: 'shape' }) }, onWarn: (m) => warnings.push(m) });
    expect(out.match(/id="shape"/g)).toHaveLength(1);
    expect(warnings).toEqual([]);
  });
});

describe('serializeSvg decorate on groups, images, and text', () => {
  const tagged = (id: string) => `<x data-for="${id}"/>`;
  const parses = (out: string) => new DOMParser().parseFromString(out, 'image/svg+xml').querySelector('parsererror') === null;
  const image = (extra: Record<string, unknown> = {}): SvgNode => ({
    kind: 'image', id: 'i', href: 'data:image/png;base64,AA==', x: 0, y: 0, width: 10, height: 10, ...extra,
  } as SvgNode);
  const text = (extra: Record<string, unknown> = {}): SvgNode => ({
    kind: 'text', id: 't', x: 0, y: 10, width: 40, height: 12, text: 'Hi', fill: { paint: { kind: 'solid', color: '#000' } }, ...extra,
  } as SvgNode);

  it('closes each nested group around its own children', () => {
    const inner = { kind: 'group', id: 'inner', children: [path({ id: 'a' })] } as SvgNode;
    const outer = { kind: 'group', id: 'outer', children: [inner, { kind: 'group', children: [path()] }] } as SvgNode;
    const out = serializeSvg([outer], { decorate: { childrenOf: tagged } });
    expect(out).toMatch(/<g id="outer"><g id="inner"><path id="a" [^>]*><x data-for="a"\/><\/path><x data-for="inner"\/><\/g><g><path [^>]*\/><\/g><x data-for="outer"\/><\/g>/);
    expect(parses(out)).toBe(true);
  });

  it('decorates an image, and the group a cropped image is written as', () => {
    for (const node of [image(), image({ source: { x: 0, y: 0, width: 0.5, height: 0.5 } })]) {
      const out = serializeSvg([node], { decorate: { attrsOf: () => ({ 'data-d': '1' }), childrenOf: tagged } });
      expect(out).toMatch(/<(image|g) id="i" [^>]*data-d="1"[^>]*>.*<x data-for="i"\/><\/\1><\/svg>$/);
      expect(out.match(/data-d=/g)).toHaveLength(1);
      expect(parses(out)).toBe(true);
    }
  });

  it('decorates text after its content', () => {
    const out = serializeSvg([text()], { decorate: { attrsOf: () => ({ 'data-d': '1' }), childrenOf: tagged } });
    expect(out).toMatch(/<text id="t" [^>]*data-d="1"[^>]*>.*Hi.*<x data-for="t"\/><\/text>/);
    expect(parses(out)).toBe(true);
  });

  it('writes one display on a hidden image or text a decoration sets one on', () => {
    for (const node of [image({ hidden: true }), image({ hidden: true, flipX: true }), text({ hidden: true })]) {
      const out = serializeSvg([node], { decorate: { attrsOf: () => ({ display: 'inline' }) } });
      expect(out.match(/display=/g)).toEqual(['display=']);
      expect(out).toContain('display="inline"');
      expect(parses(out)).toBe(true);
    }
  });
});

describe('decoration XML boundaries', () => {
  it('replaces metadata attributes with valid XML names', () => {
    const out = serializeSvg([path({ id: 'a', meta: { app: { attrs: { 'export.version': '1', 'é': '1' } } } })], {
      namespaces: { app: 'urn:app' },
      decorate: { attrsOf: () => ({ 'app:export.version': '2', 'app:é': '2' }) },
    });
    expect(out).toContain('app:export.version="2" app:é="2"');
    expect(new DOMParser().parseFromString(out, 'image/svg+xml').querySelector('parsererror')).toBeNull();
  });

  it.each(['<!-- <g> -->', '<![CDATA[<g>]]>', '<g-other a=\'>\'></g-other>'])('skips unrelated markup %s', (markup) => {
    const out = serializeSvg([{ kind: 'group', id: 'outer', children: [{ kind: 'group', id: 'inner', children: [] }] }], {
      decorate: { childrenOf: (id) => id === 'inner' ? markup : '<animate/>' },
    });
    expect(out).toContain(`${markup}</g><animate/></g>`);
  });
});

it('resets paint on a copied group’s children for inherited animation markup', () => {
  const out = serializeSvg([{
    kind: 'group', id: 'copy', copyOf: 'original', children: [path({ fill: { kind: 'solid', color: '#123456' } })],
  }], {
    decorate: {
      childrenOf: (id) => id === 'original' ? '<animate attributeName="fill-opacity"/>' : undefined,
      paintedOf: (id) => id === 'original' ? ['fill-opacity'] : undefined,
    },
  });
  expect(out).toContain('fill-opacity="1"');
  expect(out).toContain('<animate attributeName="fill-opacity"/>');
});

it('keeps custom metadata and a private marker extension in separate namespaces', () => {
  const out = serializeSvg([path({
    meta: { wzl: { attrs: { field: 'custom' } } },
    stroke: { paint: { kind: 'solid', color: '#000' }, width: 2, markerEnd: 'dot' },
  })], { namespaces: { wzl: 'urn:app', wzl1: 'urn:other' } });
  const doc = new DOMParser().parseFromString(out, 'image/svg+xml');
  expect(doc.documentElement.lookupNamespaceURI('wzl')).toBe('urn:weasel-js:svg');
  expect([...doc.querySelectorAll('path')].find((el) => el.hasAttributeNS('urn:app', 'field'))?.getAttributeNS('urn:app', 'field')).toBe('custom');
});

it('keeps the source decoration when a copied path is split by trim', () => {
  const out = serializeSvg([path({
    id: 'copy', copyOf: 'original', fill: { kind: 'solid', color: '#123456' },
    stroke: { paint: { kind: 'solid', color: '#000' }, width: 2, trim: { start: 0, end: 0.5 } },
  })], { decorate: { attrsOf: (id) => id === 'original' ? { 'data-source': id } : undefined } });
  expect(out).toMatch(/<g id="copy" data-source="original">/);
});

it('applies source decoration to a trimmed copy with fill', () => {
  const xml = serializeSvg([path({
    id: 'copy', copyOf: 'source', path: pathFromD('M0 0L50 0L50 50Z'),
    fill: { kind: 'solid', color: '#f00' },
    stroke: { paint: { kind: 'solid', color: '#000' }, width: 2, trim: { end: 0.5 } },
  })], { decorate: {
    attrsOf: (id) => id === 'source' ? { 'data-source': 'yes' } : undefined,
    childrenOf: (id) => id === 'source' ? '<animate/>' : undefined,
  } });
  expect(xml).toMatch(/<g id="copy"[^>]*data-source="yes">.*<animate\/><\/g>/);
});
