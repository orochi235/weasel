import { describe, expect, it } from 'vitest';
import { createScene } from '@weasel-js/core';
import type { NodeId } from '@weasel-js/routing';
import { siblingBounds, siblingIds, worldBoundsOf, worldUnionOf } from './sceneBounds';

type Pose = { x: number; y: number; width: number; height: number; rotation?: number };
const box = (x: number, y: number, width = 10, height = 10): Pose => ({ x, y, width, height });

function fixture() {
  const scene = createScene<object, 'main' | 'off', Pose>({
    systemLayers: [{ id: 'main', visible: true, locked: false }, { id: 'off', visible: false, locked: false }],
  });
  const a = scene.add({ kind: 'mark', layer: 'main', pose: box(0, 0), data: {} });
  const b = scene.add({ kind: 'mark', layer: 'main', pose: box(30, 0), data: {} });
  const hidden = scene.add({ kind: 'mark', layer: 'off', pose: box(60, 0), data: {} });
  const g = scene.add({ kind: 'group', layer: 'main', pose: box(100, 100, 50, 50), data: {} });
  // Stored in the group's frame: (110, 110) and (130, 110) in world.
  const inner = scene.add({ kind: 'mark', parent: g, layer: 'main', pose: box(10, 10), data: {} });
  const innerB = scene.add({ kind: 'mark', parent: g, layer: 'main', pose: box(30, 10), data: {} });
  return { scene, a, b, hidden, g, inner, innerB };
}

describe('siblingBounds', () => {
  it('reads the other nodes under the same parent, skipping hidden layers and the moving ids', () => {
    const { scene, a, b, g } = fixture();
    expect(siblingBounds(scene, [a])).toEqual([box(30, 0), box(100, 100, 50, 50)]);
    expect(siblingBounds(scene, [a, b, g])).toEqual([]);
  });

  it('skips a hidden sibling', () => {
    const { scene, a, b } = fixture();
    scene.setHidden(b, true);
    expect(siblingBounds(scene, [a])).toEqual([box(100, 100, 50, 50)]);
  });

  it('leaves out a container holding part of a selection that spans nesting levels', () => {
    const { scene, a, b, inner, innerB } = fixture();
    expect(siblingIds(scene, [inner, b])).toEqual([innerB, a]);
  });

  it('stays inside a group for a node inside it', () => {
    const { scene, inner } = fixture();
    expect(siblingBounds(scene, [inner])).toEqual([box(130, 110)]);
  });
});

describe('worldBoundsOf / worldUnionOf', () => {
  it('reads a turned node by its drawn extent, and unions several', () => {
    const { scene, a, b } = fixture();
    scene.setPose(a, { ...box(0, 0, 20, 10), rotation: Math.PI / 2 });
    const [turned] = worldBoundsOf(scene, [a]);
    expect(turned.x).toBeCloseTo(5);
    expect(turned.y).toBeCloseTo(-5);
    expect(turned.width).toBeCloseTo(10);
    expect(turned.height).toBeCloseTo(20);
    expect(worldUnionOf(scene, [b, 'gone' as NodeId])).toEqual(box(30, 0));
    expect(worldUnionOf(scene, [])).toBeNull();
  });
});

describe('planeOf', () => {
  it('carries a box on a parallax plane out to the camera\'s world, and leaves the rest', () => {
    const { scene, a, b } = fixture();
    const plane = { scale: { x: 2, y: 2 }, offset: { x: 5, y: 0 } };
    const planeOf = (id: NodeId) => (id === b ? plane : null);
    expect(siblingBounds(scene, [a], { planeOf })).toEqual([box(12.5, 0, 5, 5), box(100, 100, 50, 50)]);
    expect(worldBoundsOf(scene, [a, b], { planeOf })).toEqual([box(0, 0), box(12.5, 0, 5, 5)]);
  });
});

describe('drawn boxes', () => {
  const stroke = { paint: { kind: 'solid', color: '#f00' }, width: 10 };
  function stroked() {
    const scene = createScene<object, 'main', Pose>({ systemLayers: [{ id: 'main', visible: true, locked: false }] });
    const a = scene.add({ kind: 'mark', layer: 'main', pose: box(0, 0, 100, 100), data: { shape: 'rect', stroke } });
    const b = scene.add({ kind: 'mark', layer: 'main', pose: box(200, 0, 100, 100), data: { shape: 'rect', stroke } });
    return { scene, a, b };
  }

  it('measures a sibling with its stroke, as the snap sources do', () => {
    const { scene, a } = stroked();
    expect(siblingBounds(scene, [a])).toEqual([box(195, -5, 110, 110)]);
    expect(siblingBounds(scene, [a], { includeStroke: false })).toEqual([box(200, 0, 100, 100)]);
  });

  it('measures a screen-px stroke at the scale its plane is drawn at', () => {
    const scene = createScene<object, 'main', Pose>({ systemLayers: [{ id: 'main', visible: true, locked: false }] });
    const a = scene.add({
      kind: 'mark', layer: 'main', pose: box(0, 0, 100, 100),
      data: { shape: 'rect', stroke: { paint: { kind: 'solid', color: '#f00' }, width: { px: 4 } } },
    });
    // A plane that does not zoom, under a camera at 2: 100 units draw 100px wide, and the stroke 2px past each side.
    const planeOf = () => ({ scale: { x: 2, y: 2 }, offset: { x: 0, y: 0 } });
    expect(worldBoundsOf(scene, [a], { scale: 2, planeOf })).toEqual([box(-1, -1, 52, 52)]);
    expect(worldBoundsOf(scene, [a], { scale: 2 })).toEqual([box(-1, -1, 102, 102)]);
  });

  it('reads each node through its descriptor\'s forNode specialization', () => {
    const { scene, a, b } = fixture();
    const base = { getBounds: (p: Pose) => p, remapBounds: (p: Pose) => p, fromBounds: (r: Pose) => ({ ...r }) };
    const doubled = { ...base, getBounds: (p: Pose) => ({ ...p, width: p.width * 2 }) };
    const poseDescriptor = { ...base, forNode: (n: { id: string }) => (n.id === b ? doubled : base) };
    expect(worldBoundsOf(scene, [a, b], { poseDescriptor: poseDescriptor as never }))
      .toEqual([box(0, 0), box(30, 0, 20, 10)]);
  });
});

describe('siblingIds with a group and its child selected', () => {
  it('leaves out the nodes that move with the group', () => {
    const { scene, a, b, g, inner } = fixture();
    expect(siblingIds(scene, [g, inner]).sort()).toEqual([a, b].sort());
  });
});

describe('siblingIds with a moving group of very many children', () => {
  it('returns the siblings, where spreading the children into one call would pass the argument limit', () => {
    const { scene, a, b, g, inner, innerB } = fixture();
    // Children the scene does not hold are kept out of the walk below them, so stand-in ids cost nothing more.
    const many = [inner, innerB, ...Array.from({ length: 500_000 }, (_, i) => `cloud-${i}` as NodeId)];
    const wide = new Proxy(scene, {
      get(target, key) {
        if (key === 'childrenOf') return (id: NodeId) => (id === g ? many : target.childrenOf(id));
        const value: unknown = Reflect.get(target, key);
        return typeof value === 'function' ? value.bind(target) : value;
      },
    });
    expect(siblingIds(wide, [g])).toEqual([a, b]);
  });
});
