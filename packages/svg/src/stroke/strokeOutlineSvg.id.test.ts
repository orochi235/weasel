import { describe, expect, it } from 'vitest';
import { pathFromD } from '@weasel-js/core';
import { parseSvg, serializeSvg } from '../index';
import type { SvgNode, SvgPathNode, SvgStroke } from '../types';

const red = { kind: 'solid', color: '#ff0000' } as const;
const blue = { kind: 'solid', color: '#0000ff' } as const;
const nib: SvgStroke = { paint: blue, width: 4, nib: { angle: 0.5, ratio: 0.25 } };
/** Each way a path's stroke is drawn by elements after it. */
const STROKES: [string, SvgStroke][] = [
  ['a nib', nib],
  ['a copy inside its edge', { paint: blue, width: { px: 3 }, align: 'inner' }],
  ['a copy outside its edge', { paint: blue, width: { px: 3 }, align: 'outer' }],
];
const node = (extra: Partial<SvgPathNode> = {}): SvgPathNode => ({
  kind: 'path', id: 'p', path: pathFromD('M0 0 L50 0 L50 50 Z'), fill: red, stroke: nib, ...extra,
});
const root = (nodes: SvgNode[]) => new DOMParser().parseFromString(serializeSvg(nodes), 'image/svg+xml');
/** What `name` computes to on `el`: its own attribute, else the nearest ancestor's. */
const inherited = (el: Element, name: string): string | null => el.closest(`[${name}]`)?.getAttribute(name) ?? null;

describe('a path with an id and a stroke drawn apart', () => {
  it.each(STROKES)('puts the id on a group of all it draws, with %s', (_, stroke) => {
    const doc = root([node({ stroke, hidden: true, opacity: 0.5 })]);
    const g = doc.getElementById('p')!;
    expect(g.tagName).toBe('g');
    expect([g.getAttribute('fill'), g.getAttribute('opacity'), g.getAttribute('display')]).toEqual(['#ff0000', '0.5', 'none']);
    expect([...doc.querySelectorAll('path')].filter((p) => !p.closest('defs')).every((p) => g.contains(p))).toBe(true);
    expect(doc.querySelectorAll('[display]')).toHaveLength(1);
  });

  it('puts it on a group of a cut shaft, its mid markers, and its end head over them', () => {
    const doc = root([node({ path: pathFromD('M0 0 L50 0 L100 0'), fill: { kind: 'none' }, stroke: { paint: blue, width: 2, markerMid: 'square', markerEnd: 'arrow' } })]);
    const g = doc.getElementById('p')!;
    expect(g.tagName).toBe('g');
    const drawn = [...g.querySelectorAll(':scope > path')].map((p) => ['marker-mid', 'marker-end'].map((n) => p.getAttribute(n)));
    expect(drawn).toEqual([[null, null], ['url(#square--tip)', null], [null, 'url(#arrow)']]);
    expect(doc.querySelectorAll('svg > path')).toHaveLength(0);
  });

  it.each(STROKES)('keeps the fill, its opacity, and its rule off what draws %s', (_, stroke) => {
    const path = pathFromD('M0 0 L50 0 L50 50 Z');
    const evenodd = { ...path, fillRule: 'evenodd' } as SvgPathNode['path'];
    const g = root([node({ stroke, path: evenodd, fill: { ...red, opacity: 0.5 } })]).getElementById('p')!;
    const [own, ...rest] = [...g.querySelectorAll('path, rect')].filter((e) => !e.closest('clipPath'));
    expect(['fill', 'fill-opacity', 'fill-rule'].map((n) => own!.getAttribute(n))).toEqual([null, null, null]);
    expect(['fill', 'fill-opacity', 'fill-rule'].map((n) => inherited(own!, n))).toEqual(['#ff0000', '0.5', 'evenodd']);
    const painted = rest.filter((e) => inherited(e, 'fill') !== 'none');
    expect(painted.map((e) => inherited(e, 'fill-opacity'))).toEqual(painted.map(() => '1'));
    expect(painted.every((e) => e.hasAttribute('fill-rule') && e.hasAttribute('fill'))).toBe(true);
  });

  it('keeps a mask opaque under a group whose fill is see-through', () => {
    const group: SvgNode = { kind: 'group', fill: { ...red, opacity: 0.5 }, children: [{ ...node({ stroke: STROKES[2]![1] }), id: undefined }] };
    const doc = root([group]);
    expect([...doc.querySelectorAll('mask *')].map((e) => inherited(e, 'fill-opacity'))).toEqual(['1', '1']);
  });

  it.each([
    ['a plain fill', {}],
    ['a see-through even-odd fill', { fill: { ...red, opacity: 0.5 }, path: { ...pathFromD('M0 0 L50 0 L50 50 Z'), fillRule: 'evenodd' } }],
    ['a gradient', { fill: { kind: 'gradient', paint: { kind: 'linear-gradient', from: { x: 0, y: 0 }, to: { x: 1, y: 1 }, units: 'bounds', stops: [{ offset: 0, color: '#ff0000' }, { offset: 1, color: '#0000ff' }] } } }],
    ['no fill', { fill: { kind: 'none' } }],
    ['a turn, an opacity, and metadata', { opacity: 0.5, meta: { attrs: { 'app:note': 'a' }, elements: ['<app:x/>'] } }],
    ['a frame', { frame: [2, 0, 0, 1, 0, 0] }],
  ] as [string, Partial<SvgPathNode>][])('reads back as the path it was without the id, given %s', (_, extra) => {
    const read = (id: string | undefined) => {
      const { id: _id, ...bare } = node(extra);
      const namespaces = { app: 'urn:app' };
      return parseSvg(serializeSvg([id === undefined ? bare : { ...bare, id }], { namespaces }), { namespaces }).nodes;
    };
    const [named, ...more] = read('p');
    expect(more).toEqual([]);
    expect(named).toMatchObject({ kind: 'path', id: 'p' });
    const { id: _named, ...rest } = named as SvgPathNode;
    // With no id, a frame over several elements reads back as a group around the path.
    const plain = read(undefined).flatMap((n) => (n.kind === 'group' ? n.children : [n]));
    expect([rest]).toEqual(plain);
  });

  it('comes back hidden, and inheriting its group\'s fill', () => {
    const [back] = parseSvg(serializeSvg([{ kind: 'group', fill: red, children: [node({ inherits: { fill: true }, hidden: true }), node({ id: 'q', fill: blue })] }]), { keepHidden: true }).nodes;
    expect(back).toMatchObject({
      kind: 'group', fill: red, children: [{ kind: 'path', id: 'p', hidden: true, fill: red, inherits: { fill: true } }, { kind: 'path', id: 'q', fill: blue }],
    });
  });
});
