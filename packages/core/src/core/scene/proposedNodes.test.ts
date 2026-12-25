import { describe, expect, it } from 'vitest';
import type { ProposedNode } from '@weasel-js/routing';
import { proposedTree } from './proposedNodes';
import { createScene } from './scene';
import { asNodeId, type RectPose } from './types';

const at = (x: number): RectPose => ({ x, y: 0, width: 10, height: 10 });
const add = (id: string, rest: Partial<ProposedNode> = {}): ProposedNode => ({ id, kind: 'mark', layer: 'main', pose: at(0), data: null, ...rest });

/** `g` holding `a` and `b`, beside `z`. */
function sceneOf() {
  return createScene<null, 'main', RectPose>({
    systemLayers: [{ id: 'main' }],
    initial: [
      { id: asNodeId('g'), kind: 'group', layer: 'main', pose: at(0), data: null },
      { id: asNodeId('a'), kind: 'mark', layer: 'main', pose: at(1), data: null, parent: asNodeId('g') },
      { id: asNodeId('b'), kind: 'mark', layer: 'main', pose: at(2), data: null, parent: asNodeId('g') },
      { id: asNodeId('z'), kind: 'mark', layer: 'main', pose: at(3), data: null },
    ],
  });
}

describe('proposedTree', () => {
  it('lays each node in at its index in turn, and above its siblings without one, as adding them would', () => {
    const scene = sceneOf();
    const proposed = [add('p', { parent: 'g', index: 1 }), add('q', { parent: 'g', index: 0 }), add('r', { parent: 'g' }), add('s', { index: 1 })];
    const tree = proposedTree(scene, proposed)!;
    const shown = { g: tree.childrenOf('g'), roots: tree.childrenOf(null) };
    expect(shown).toEqual({ g: ['q', 'a', 'p', 'b', 'r'], roots: ['g', 's', 'z'] });
    for (const p of proposed) scene.add({ ...p, id: asNodeId(p.id), parent: p.parent == null ? null : asNodeId(p.parent) } as never);
    expect({ g: scene.childrenOf(asNodeId('g')), roots: scene.roots }).toEqual(shown);
  });

  it('uses the committed slot rules for out-of-range indices', () => {
    const scene = sceneOf();
    const proposed = [add('p', { index: -1 }), add('q', { index: Infinity })];
    expect(proposedTree(scene, proposed)!.childrenOf(null)).toEqual(['p', 'g', 'z', 'q']);
  });

  it('takes a proposed parent, and says what holds a proposed node', () => {
    const tree = proposedTree(sceneOf(), [add('kid', { parent: 'box' }), add('box', { kind: 'group', parent: 'g' })])!;
    expect(tree.childrenOf('box')).toEqual(['kid']);
    expect(tree.childrenOf('g')).toEqual(['a', 'b', 'box']);
    expect(['g', 'box', 'a', 'z'].filter((id) => tree.holds(id))).toEqual(['g', 'box']);
  });

  it('leaves out a node whose id the scene holds, a second of one id, and one whose parent is nowhere', () => {
    const scene = sceneOf();
    expect(proposedTree(scene, [add('a'), add('lost', { parent: 'nowhere' })])).toBeNull();
    const tree = proposedTree(scene, [add('p', { data: 1 }), add('p', { data: 2, parent: 'g' })])!;
    expect(tree.get('p')?.data).toBe(1);
    expect(tree.childrenOf('g')).toEqual(['a', 'b']);
  });

  it('answers one node for a proposal while it is the same object', () => {
    const scene = sceneOf();
    const p = add('p');
    expect(proposedTree(scene, [p])!.get('p')).toBe(proposedTree(scene, [p])!.get('p'));
  });

  it('ends on proposals that are each other\'s parents, which nothing reaches', () => {
    const tree = proposedTree(sceneOf(), [add('p', { parent: 'q' }), add('q', { parent: 'p' })])!;
    expect(tree.childrenOf(null)).toEqual(['g', 'z']);
    expect(tree.holds('g')).toBe(false);
  });

  it.each([
    ['parent first', ['box', 'kid']],
    ['child first', ['kid', 'box']],
  ])('leaves out a proposal under one whose parent is gone, two levels down, %s', (_name, order) => {
    const by = { box: add('box', { kind: 'group', parent: 'gone' }), kid: add('kid', { parent: 'box' }) } as Record<string, ProposedNode>;
    expect(proposedTree(sceneOf(), order.map((id) => by[id]!))).toBeNull();
  });

  it('leaves out every level under a proposal whose parent is gone, and keeps a sibling chain that reaches the scene', () => {
    const tree = proposedTree(sceneOf(), [
      add('leaf', { parent: 'mid' }), add('mid', { kind: 'group', parent: 'top' }), add('top', { kind: 'group', parent: 'gone' }),
      add('kept', { parent: 'box' }), add('box', { kind: 'group', parent: 'g' }),
    ])!;
    expect([...tree.nodes()].map((n) => n.id)).toEqual(['kept', 'box']);
    expect(tree.childrenOf(null)).toEqual(['g', 'z']);
  });

  it('leaves out a cycle of proposals, which never reaches the scene or a root', () => {
    expect(proposedTree(sceneOf(), [add('p', { parent: 'q' }), add('q', { parent: 'p' }), add('self', { parent: 'self' })])).toBeNull();
  });
});
