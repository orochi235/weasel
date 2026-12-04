import { describe, expect, it } from 'vitest';
import { pathFromD, type PolygonPath } from '@weasel-js/core';
import { parseSvg } from './parse';
import { serializeSvg } from './serialize';
import type { SvgNode, SvgPathNode } from './types';

const NS = 'xmlns="http://www.w3.org/2000/svg"';

function idsAndRefs(xml: string): { ids: string[]; refs: string[] } {
  const ids = [...xml.matchAll(/\sid="([^"]*)"/g)].map((m) => m[1]!);
  const refs = [...xml.matchAll(/url\(#([^)\s]+)\)/g)].map((m) => m[1]!);
  return { ids, refs };
}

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
