import { describe, expect, it } from 'vitest';
import { pathFromD, type PolygonPath } from '@weasel-js/geom';
import { parseSvg } from '../read/parse';
import { serializeSvg } from './serialize';
import type { SvgNode, SvgPathNode } from '../types';

const NS = 'xmlns="http://www.w3.org/2000/svg"';

function idsAndRefs(xml: string): { ids: string[]; refs: string[] } {
  const ids = [...xml.matchAll(/\s(?:xml:)?id="([^"]*)"/g)].map((m) => m[1]!);
  const refs = [...xml.matchAll(/url\(#([^)\s]+)\)/g)].map((m) => m[1]!);
  return { ids, refs };
}

/** Nodes whose ids collide with those minted for a gradient, a clip, a pattern, and a marker. */
function crowded(): SvgNode[] {
  const [shape] = parseSvg(
    `<svg ${NS}><linearGradient id="g"><stop offset="0" stop-color="#f00"/><stop offset="1" stop-color="#00f"/></linearGradient>`
    + '<rect width="10" height="10" fill="url(#g)"/></svg>',
  ).nodes as SvgPathNode[];
  return [
    { ...shape, id: 'grad0' },
    { kind: 'group', id: 'clip0', clip: { kind: 'rect', x: 0, y: 0, width: 5, height: 5 }, children: [{ ...shape, id: 'pat1' }] },
    {
      kind: 'path', id: 'arrow', path: pathFromD('M0 0L50 0') as PolygonPath, fill: { kind: 'none' },
      stroke: { paint: { kind: 'solid', color: '#000000' }, width: 1, markerEnd: 'arrow' },
    },
  ];
}

describe('serializeSvg idPrefix', () => {
  it('prefixes every id it writes, so two documents in one page share none, and reads back the same', () => {
    const [a, b] = ['one-', 'two-'].map((idPrefix) => serializeSvg(crowded(), { idPrefix }));
    const [ofA, ofB] = [a, b].map(idsAndRefs);
    expect(ofA.ids.every((id) => id.startsWith('one-')), a).toBe(true);
    expect(ofA.ids.filter((id) => ofB.ids.includes(id))).toEqual([]);
    for (const r of ofA.refs) expect(ofA.ids, `#${r} in ${a}`).toContain(r);
    expect(ofA.ids).toEqual(expect.arrayContaining(['one-grad0', 'one-clip0', 'one-pat1', 'one-arrow']));
    const back = parseSvg(a).nodes;
    expect((back[2] as SvgPathNode).stroke?.markerEnd).toBe('arrow');
  });

  it('asks the decoration by the node\'s own id', () => {
    const asked: string[] = [];
    serializeSvg(crowded(), { idPrefix: 'p-', decorate: { childrenOf: (id) => { asked.push(id); return undefined; } } });
    expect(asked.sort()).toEqual(['arrow', 'clip0', 'grad0', 'pat1']);
  });

  it('refuses a prefix an id or a url(#…) cannot hold as written', () => {
    for (const idPrefix of ['a b', '1a', 'a"', 'a)']) expect(() => serializeSvg(crowded(), { idPrefix }), idPrefix).toThrow(RangeError);
  });
});

describe('the ids serializeSvg mints for its defs', () => {
  it('steer clear of the ids the nodes carry', () => {
    const [shape] = parseSvg(
      `<svg ${NS}><linearGradient id="g"><stop offset="0" stop-color="#f00"/><stop offset="1" stop-color="#00f"/></linearGradient>`
      + '<rect width="10" height="10" fill="url(#g)"/></svg>',
    ).nodes as SvgPathNode[];
    const nodes: SvgNode[] = [
      { ...shape, id: 'grad0' },
      { kind: 'group', id: 'clip0', clip: { kind: 'rect', x: 0, y: 0, width: 5, height: 5 }, children: [{ ...shape, id: 'pat1' }] },
      {
        kind: 'path', id: 'arrow', path: pathFromD('M0 0L50 0') as PolygonPath, fill: { kind: 'none' },
        stroke: { paint: { kind: 'solid', color: '#000000' }, width: 1, markerEnd: 'arrow' },
      },
    ];
    const xml = serializeSvg(nodes);
    const { ids, refs } = idsAndRefs(xml);
    expect(new Set(ids).size, xml).toBe(ids.length);
    for (const r of refs) expect(ids, `#${r} in ${xml}`).toContain(r);
    expect(refs.length).toBeGreaterThanOrEqual(3);
    const back = parseSvg(xml).nodes;
    expect((back[2] as SvgPathNode).stroke?.markerEnd).toBe('arrow');
  });
});

describe('the ids serializeSvg mints beside metadata', () => {
  const ns = { app: 'urn:app' };
  const record = (id: string, attr = 'id') => ({ app: { elements: { record: [{ attrs: { [attr]: id } }] } } });
  const gradient = (): SvgPathNode => {
    const [shape] = parseSvg(
      `<svg ${NS}><linearGradient id="g"><stop offset="0" stop-color="#f00"/><stop offset="1" stop-color="#00f"/></linearGradient>`
      + '<rect width="10" height="10" fill="url(#g)"/></svg>',
    ).nodes as SvgPathNode[];
    return shape;
  };
  const arrow = (): SvgPathNode => ({
    kind: 'path', path: pathFromD('M0 0L50 0') as PolygonPath, fill: { kind: 'none' },
    stroke: { paint: { kind: 'solid', color: '#000000' }, width: 1, markerEnd: 'arrow' },
  });
  const unique = (xml: string): void => {
    const { ids, refs } = idsAndRefs(xml);
    expect(new Set(ids).size, xml).toBe(ids.length);
    for (const r of refs) expect(ids, `#${r} in ${xml}`).toContain(r);
  };

  it('step aside from an id a node\'s metadata element carries', () => {
    const xml = serializeSvg([{ ...gradient(), meta: record('grad0') }], { namespaces: ns });
    expect(xml).toContain('<app:record id="grad0">');
    unique(xml);
  });

  it('step aside from one nested in documentMeta, and from an xml:id', () => {
    const documentMeta = { app: { elements: { list: [{ attrs: {}, children: { record: [{ attrs: { 'xml:id': 'grad0' } }] } }] } } };
    unique(serializeSvg([gradient()], { namespaces: ns, documentMeta }));
  });

  it.each(['root', 'nested node', 'decoration'])('reserve an xml:id on the %s', (owner) => {
    const namespaces = { xml: 'http://www.w3.org/XML/1998/namespace' };
    const documentMeta = { xml: { attrs: { id: 'grad0' } } };
    const nodes: SvgNode[] = [{
      kind: 'group', clip: { kind: 'rect', x: 0, y: 0, width: 5, height: 5 },
      children: [
        { ...gradient(), id: 'shape', copyOf: 'source', ...(owner === 'nested node' ? { meta: { xml: { attrs: { id: 'clip0' } } } } : {}) },
      ],
    }];
    const xml = serializeSvg(nodes, {
      namespaces,
      ...(owner === 'root' ? { documentMeta } : {}),
      ...(owner === 'decoration' ? { decorate: { attrsOf: (id: string) => id === 'source' ? { 'xml:id': 'grad0' } : undefined } } : {}),
    });
    expect(xml).toContain(`xml:id="${owner === 'nested node' ? 'clip0' : 'grad0'}"`);
    unique(xml);
  });

  it('step aside from one equal to a marker key', () => {
    unique(serializeSvg([{ ...arrow(), meta: record('arrow') }], { namespaces: ns }));
  });

  it('step aside from one equal to a scoped id under idPrefix', () => {
    const xml = serializeSvg([gradient()], { namespaces: ns, idPrefix: 'p-', documentMeta: record('p-grad0') });
    expect(xml).toContain('<app:record id="p-grad0">');
    unique(xml);
  });
});
