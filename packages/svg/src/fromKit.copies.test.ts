import { describe, expect, it } from 'vitest';
import { translate, type Affine, type Path } from '@weasel-js/geom';
import { INHERIT } from '@weasel-js/core';
import { svgNodesFromKit, type SvgKitTree, type SvgKitTreeNode } from './fromKit';
import { serializeSvg } from './serialize';
import type { SvgGroupNode } from './types';

const square: Path = { kind: 'rect', x: 0, y: 0, width: 10, height: 10 };
const pose = { x: 0, y: 0, width: 10, height: 10 };

function treeWith(copies: readonly Affine[], clip?: Path): SvgKitTree {
  const nodes: Record<string, SvgKitTreeNode> = {
    g: { kind: 'group', data: clip ? { path: clip } : {}, ...(clip ? { clip: 'outline' as const } : {}), pose, copiesFromPose: () => copies },
    a: { kind: 'path', data: { path: square }, pose },
  };
  return { roots: ['g'], childrenOf: (id) => (id === 'g' ? ['a'] : []), get: (id) => nodes[id] };
}

describe('svgNodesFromKit: a container drawing copies', () => {
  it('writes each copy as a transformed group after the original', () => {
    const shift = translate(40, 0);
    const [g] = svgNodesFromKit(treeWith([shift])) as SvgGroupNode[];
    expect(g.children).toHaveLength(2);
    const [original, copy] = g.children as SvgGroupNode[];
    expect(original.kind).toBe('group');
    expect(original.transform).toBeUndefined();
    expect(copy.transform).toEqual(shift);
    expect(copy.children).toHaveLength(1);
    expect(serializeSvg([g])).toMatch(/<g transform="[^"]*40/);
  });

  it('clips the content inside each copy, so the clip travels with it', () => {
    const clip: Path = { kind: 'rect', x: 0, y: 0, width: 5, height: 5 };
    const [g] = svgNodesFromKit(treeWith([translate(40, 0)], clip)) as SvgGroupNode[];
    expect(g.clip).toBeUndefined();
    const [original, copy] = g.children as SvgGroupNode[];
    expect(original.clip).toBeDefined();
    expect((copy.children[0] as SvgGroupNode).clip).toBeDefined();
  });

  it('writes a plain group when the container draws no copies', () => {
    const [g] = svgNodesFromKit(treeWith([])) as SvgGroupNode[];
    expect(g.children.map((c) => c.kind)).toEqual(['path']);
  });

  it('gives every copy the paint its children inherit from the container', () => {
    const nodes: Record<string, SvgKitTreeNode> = {
      g: { kind: 'group', data: { fill: { paint: { color: '#ff0000' } } }, pose, copiesFromPose: () => [translate(40, 0)] },
      a: { kind: 'path', data: { path: square, fill: INHERIT }, pose },
    };
    const tree: SvgKitTree = { roots: ['g'], childrenOf: (id) => (id === 'g' ? ['a'] : []), get: (id) => nodes[id] };
    const [g] = svgNodesFromKit(tree) as SvgGroupNode[];
    expect(g.fill).toBeDefined();
    const [original, copy] = g.children as SvgGroupNode[];
    expect(original.fill).toBeUndefined();
    expect(copy.transform).toBeDefined();
    const svg = serializeSvg([g]);
    // The paint sits on the one group around the original and its copy, and neither path writes a fill of its own.
    expect(svg.match(/fill="#ff0000"/g)).toHaveLength(1);
    expect(svg.indexOf('fill="#ff0000"')).toBeLessThan(svg.indexOf('transform='));
  });
});
