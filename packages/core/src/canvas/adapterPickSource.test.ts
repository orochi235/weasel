import { describe, expect, it } from 'vitest';
import { adapterPickSource } from './adapterPickSource';
import { passesPickGates } from './pickWalk';

type Pose = { x: number; y: number; width: number; height: number };
const POSE: Pose = { x: 0, y: 0, width: 10, height: 10 };

describe('adapterPickSource', () => {
  it('skips a child id the adapter has no node for, with its subtree, as painting does', () => {
    const nodes: Record<string, object> = { a: { layer: 'main' }, c: { layer: 'main' } };
    const src = adapterPickSource<Pose>({
      getNode: (id) => nodes[id],
      getPose: () => POSE,
      getChildren: (id) => (id === null ? ['a', 'ghost'] : id === 'ghost' ? ['c'] : []),
    });
    expect(src.order().map((n) => n.id)).toEqual(['a']);
  });

  it('does not pick a node on a layer the adapter reports hidden', () => {
    const nodes: Record<string, object> = { a: { layer: 'main' }, b: { layer: 'off' } };
    const src = adapterPickSource<Pose>({
      getLayers: () => [{ id: 'main', visible: true }, { id: 'off', visible: false }],
      getNode: (id) => nodes[id],
      getPose: () => POSE,
      getChildren: (id) => (id === null ? ['a', 'b'] : []),
    });
    expect(src.order().filter((n) => passesPickGates(src, n)).map((n) => n.id)).toEqual(['a']);
  });

  it('lets the asking view say which layers it paints', () => {
    const src = adapterPickSource<Pose>({
      getLayers: () => [{ id: 'off', visible: false }],
      getNode: () => ({ layer: 'off' }),
      getPose: () => POSE,
      getChildren: (id) => (id === null ? ['b'] : []),
    }, { layerIsPainted: () => true });
    expect(src.order().filter((n) => passesPickGates(src, n)).map((n) => n.id)).toEqual(['b']);
  });
});
