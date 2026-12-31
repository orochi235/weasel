import { describe, expect, it } from 'vitest';
import type { Stroke } from '@weasel-js/paint';
import { DEG_TO_RAD, transformPoint, type Affine, type PolygonPath } from '@weasel-js/geom';
import { markerHeads } from '@weasel-js/stroke';
import { framedContentOf } from '../geometry/framedPath';
import { parseSvg } from '../read/parse';
import { serializeSvg } from '../write/serialize';
import type { SvgGroupNode, SvgNode, SvgPathNode } from '../types';

// Two unequal arms, so a turn and a mirror both show.
const TIP = [[0, 0], [-6, 1], [-4, -3]] as const;
const doc = (orient: string, body: string) => `<svg xmlns="http://www.w3.org/2000/svg"><defs><marker id="m" orient="${orient}" overflow="visible"`
  + ` markerUnits="userSpaceOnUse"><path d="M${TIP.map((p) => p.join(' ')).join('L')}Z" fill="#f00"/></marker></defs>${body}</svg>`;
const LINE = 'd="M0 0L30 0" fill="none" stroke="#000" stroke-width="2" marker-end="url(#m)"';

const leafOf = (node: SvgNode): SvgPathNode => (node.kind === 'group' ? leafOf(node.children[0]!) : node as SvgPathNode);
const headOf = (node: SvgPathNode): number[] =>
  markerHeads(node.path, node.stroke as unknown as Stroke, 2, undefined).flatMap((h) => Array.from((h.path as PolygonPath).coords));
const expectNear = (got: readonly number[], want: readonly number[]) => {
  expect(got).toHaveLength(want.length);
  got.forEach((v, i) => expect(v).toBeCloseTo(want[i]!, 3));
};

const TRANSFORMS: [string, Affine][] = [
  ['rotate(90)', [0, 1, -1, 0, 0, 0]],
  ['scale(-1 1)', [-1, 0, 0, 1, 0, 0]],
  ['scale(1 -1)', [1, 0, 0, -1, 0, 0]],
  ['matrix(0 2 2 0 5 7)', [0, 2, 2, 0, 5, 7]],
  ['matrix(1.2 1.6 -1.6 1.2 3 4)', [1.2, 1.6, -1.6, 1.2, 3, 4]],
];

describe('a marker on a line whose transform is baked in', () => {
  it.each(TRANSFORMS.flatMap(([t, m]) => ['0', '30', 'auto'].map((orient) => [t, orient, m] as const)))(
    'is drawn inside %s, at orient %s', (transform, orient, m) => {
      const { nodes } = parseSvg(doc(orient, `<g transform="${transform}"><path ${LINE}/></g>`));
      const angle = orient === 'auto' ? 0 : Number(orient) * DEG_TO_RAD;
      const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
      const want = TIP.flatMap(([x, y]) => transformPoint(m, 30 + x * cos - y * sin, x * sin + y * cos));
      expectNear(headOf(leafOf(nodes[0]!)), want);
      expectNear(headOf(leafOf(parseSvg(serializeSvg(nodes)).nodes[0]!)), want);
    },
  );

  it('is its own where a leaf turns inside the group that sets it, and the group\'s where it does not', () => {
    const group = parseSvg(doc('0', `<g stroke="#000" stroke-width="2" fill="none" marker-end="url(#m)"><path d="M0 0L30 0"/>`
      + '<g transform="rotate(90)"><path d="M0 0L30 0"/></g></g>')).nodes[0] as SvgGroupNode;
    const [still, turned] = group.children as [SvgPathNode, SvgGroupNode];
    expect(still.inherits?.stroke).toBe(true);
    expect((still.stroke!.markerEnd as { drawing: object }).drawing).toMatchObject({ orient: 0 });
    const inner = turned.children[0] as SvgPathNode;
    expect(turned.inherits?.stroke).toBeUndefined();
    expect((inner.stroke!.markerEnd as { drawing: { orient: number } }).drawing.orient).toBeCloseTo(Math.PI / 2, 9);
    const again = parseSvg(serializeSvg([group])).nodes[0] as SvgGroupNode;
    expectNear(headOf(leafOf(again.children[1]!)), headOf(inner));
  });

  it('comes back as the marker wrote it inside a frame the path keeps', () => {
    const { nodes } = parseSvg(doc('30', `<path transform="matrix(2 0 1 1 0 0)" ${LINE}/>`));
    const node = nodes[0] as SvgPathNode;
    expect(node.frame).toBeDefined();
    expectNear(headOf(framedContentOf(node) as unknown as SvgPathNode), TIP.flatMap(([x, y]) => {
      const [cos, sin] = [Math.cos(Math.PI / 6), Math.sin(Math.PI / 6)];
      return [30 + x * cos - y * sin, x * sin + y * cos];
    }));
  });
});
