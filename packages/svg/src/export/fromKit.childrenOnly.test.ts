/** What `svgNodesFromKit` writes of a container its `include` answers `'children'` for: what is under it, in its place. */
import { describe, expect, it } from 'vitest';
import { INHERIT } from '@weasel-js/core';
import { translate, type Affine, type Path } from '@weasel-js/geom';
import { solidFill } from '@weasel-js/paint';
import { svgNodesFromKit, type SvgKitTree, type SvgKitTreeNode } from './fromKit';
import type { SvgGroupNode, SvgNode, SvgPathNode } from '../types';

const square: Path = { kind: 'rect', x: 0, y: 0, width: 10, height: 10 };
const clip: Path = { kind: 'rect', x: 0, y: 0, width: 5, height: 5 };
const pose = { x: 0, y: 0, width: 10, height: 10 };

/** `top` holding `g`, which holds two squares: `a`, which inherits its fill, and `b`. */
function written(g: Partial<SvgKitTreeNode> & { copies?: readonly Affine[] }, leftOut: readonly string[] = []): SvgNode[] {
  const { copies, ...own } = g;
  const nodes: Record<string, SvgKitTreeNode> = {
    top: { kind: 'group', data: { fill: solidFill('#00ff00') }, pose },
    g: { kind: 'group', data: { fill: solidFill('#ff0000'), background: solidFill('#0000ff') }, pose, ...(copies ? { copiesFromPose: () => copies } : {}), ...own },
    a: { kind: 'mark', data: { path: square, fill: INHERIT }, pose },
    b: { kind: 'mark', data: { path: square, fill: solidFill('#ffffff') }, pose },
  };
  const tree: SvgKitTree = { roots: ['top'], childrenOf: (id) => ({ top: ['g'], g: ['a', 'b'] })[id] ?? [], get: (id) => nodes[id] };
  const [top] = svgNodesFromKit(tree, { include: (id) => (id === 'g' ? 'children' : !leftOut.includes(id)) }) as SvgGroupNode[];
  return top!.children;
}

describe('svgNodesFromKit: a container left out but for its children', () => {
  it('writes the children in its place, with no group around them and the paint they inherit from it', () => {
    const out = written({}) as SvgPathNode[];
    expect(out.map((n) => n.kind)).toEqual(['path', 'path']);
    expect(out[0]!.fill).toEqual({ kind: 'solid', color: '#ff0000' });
    // No group written here carries that fill, so the path says it itself.
    expect(out[0]!.inherits).toBeUndefined();
  });

  it('keeps its clip, and its copies, each holding the clip', () => {
    const [clipped, ...none] = written({ clipFromPose: () => clip }) as SvgGroupNode[];
    expect(none).toEqual([]);
    expect(clipped).toMatchObject({ kind: 'group', clip });
    expect(written({ copies: [translate(40, 0)] }).map((n) => n.kind)).toEqual(['path', 'path', 'group']);
    const [authored, copy] = written({ clipFromPose: () => clip, copies: [translate(40, 0)] }) as SvgGroupNode[];
    expect(authored).toMatchObject({ clip });
    expect(copy).toMatchObject({ transform: translate(40, 0), children: [{ clip }] });
  });

  it('writes nothing where no child is, and nothing of a node that consumes its children', () => {
    expect(written({ clipFromPose: () => clip, copies: [translate(40, 0)] }, ['a', 'b'])).toEqual([]);
    expect(written({ consumesChildren: true })).toEqual([]);
  });

  it('marks what is under a hidden one hidden, as the group it stands for would be', () => {
    expect(written({ hidden: true }).map((n) => (n as { hidden?: boolean }).hidden)).toEqual([true, true]);
  });
});
