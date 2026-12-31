import { describe, expect, it } from 'vitest';
import { translate, type Affine, type Path } from '@weasel-js/geom';
import { INHERIT } from '@weasel-js/paint';
import { svgNodesFromKit, type SvgKitTree, type SvgKitTreeNode } from './fromKit';
import { serializeSvg } from '../write/serialize';
import type { SvgGroupNode, SvgNode } from '../types';
import type { Clip } from '@weasel-js/animator';
import { serializeCssAnimatedSvg } from '../animate/css';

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

describe('svgNodesFromKit: ids under copies', () => {
  /** `g` copies `h`, which copies its child `a`, every node stamped with its scene id. */
  function nested(): SvgNode[] {
    const nodes: Record<string, SvgKitTreeNode> = {
      g: { kind: 'group', data: {}, pose, copiesFromPose: () => [translate(40, 0)] },
      h: { kind: 'group', data: {}, pose, copiesFromPose: () => [translate(0, 40), translate(0, 80)] },
      a: { kind: 'path', data: { path: square }, pose },
    };
    const tree: SvgKitTree = { roots: ['g'], childrenOf: (id) => (id === 'g' ? ['h'] : id === 'h' ? ['a'] : []), get: (id) => nodes[id] };
    return svgNodesFromKit(tree, { stamp: (id, n) => ({ ...n, id }), group: (id, n) => ({ ...n, id }) });
  }
  const named = (nodes: readonly SvgNode[], out: SvgNode[] = []): SvgNode[] => {
    for (const n of nodes) {
      if (n.id !== undefined) out.push(n);
      if (n.kind === 'group') named(n.children, out);
    }
    return out;
  };

  it('repeats no id, copies inside copies included, and names the node each copy repeats', () => {
    const all = named(nested());
    const ids = all.map((n) => n.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(all.filter((n) => n.copyOf === undefined).map((n) => n.id).sort()).toEqual(['a', 'g', 'h']);
    expect(all.filter((n) => n.copyOf === 'a')).toHaveLength(5);
    expect(all.filter((n) => n.copyOf === 'h')).toHaveLength(1);
  });

  it('animates every copy of an animated child, and decorates each copy as its source', () => {
    const clip: Clip = { version: 1, duration: 1000, tracks: [{ kind: 'sampled', target: 'a.opacity', keys: [{ t: 0, value: 0 }, { t: 1000, value: 1 }] }] } as Clip;
    const out = serializeCssAnimatedSvg(nested(), clip, { decorate: { attrsOf: (id) => (id === 'a' ? { 'data-k': 'v' } : undefined) } });
    for (const id of named(nested()).filter((n) => n.id === 'a' || n.copyOf === 'a').map((n) => n.id!)) {
      expect(out).toContain(`#${id} {`);
      expect(out).toMatch(new RegExp(`id="${id}"[^>]*data-k="v"`));
    }
  });
});
