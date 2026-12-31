import { describe, it, expect } from 'vitest';
import { sceneNodeClientRect } from './sceneNodeClientRect';
import type { FramedRect as Bounds } from '@weasel-js/geom';

const fakeCanvas = (left: number, top: number): Element =>
  ({ getBoundingClientRect: () => ({ left, top }) }) as unknown as Element;

describe('sceneNodeClientRect', () => {
  const worldBounds = new Map<string, Bounds>([
    ['a', { x: 30, y: 40, width: 5, height: 6 }],
  ]);
  const getWorldBounds = (id: string) => worldBounds.get(id) ?? null;

  it('projects a world AABB through the view and canvas offset', () => {
    const rect = sceneNodeClientRect({
      id: 'a',
      getWorldBounds,
      view: { x: 10, y: 20, scale: { x: 2, y: 2 } },
      canvas: fakeCanvas(100, 50),
    });
    // screen = (world - view.origin) * scale → (20*2, 20*2) = (40, 40)
    expect(rect).toEqual({ x: 140, y: 90, width: 10, height: 12 });
  });

  it('respects per-axis scale', () => {
    const rect = sceneNodeClientRect({
      id: 'a',
      getWorldBounds,
      view: { x: 0, y: 0, scale: { x: 1, y: 3 } },
      canvas: fakeCanvas(0, 0),
    });
    expect(rect).toEqual({ x: 30, y: 120, width: 5, height: 18 });
  });

  it('gives a positive rect at the box\'s screen top-left under a flipped (y-up) view', () => {
    const rect = sceneNodeClientRect({
      id: 'a',
      getWorldBounds,
      view: { x: 0, y: 100, scale: { x: 1, y: -2 } },
      canvas: fakeCanvas(0, 0),
    });
    // world y 46 (the box's top edge in y-up) lands at (46 - 100) * -2 = 108; y 40 at 120.
    expect(rect).toEqual({ x: 30, y: 108, width: 5, height: 12 });
  });

  it('returns null for an unknown id', () => {
    const rect = sceneNodeClientRect({
      id: 'nope',
      getWorldBounds,
      view: { x: 0, y: 0, scale: { x: 1, y: 1 } },
      canvas: fakeCanvas(0, 0),
    });
    expect(rect).toBeNull();
  });

  it('stays exact for a node far from the origin, subtracting the view before scaling', () => {
    const far = 1e15;
    const rect = sceneNodeClientRect({
      id: 'far',
      getWorldBounds: () => ({ x: far + 10.125, y: far + 10.125, width: 2, height: 2 }),
      view: { x: far, y: far, scale: { x: 3, y: 3 } },
      canvas: fakeCanvas(0, 0),
    });
    expect(rect!.x).toBeCloseTo(30.375, 6);
    expect(rect!.y).toBeCloseTo(30.375, 6);
  });
});

describe('sceneNodeClientRect — framed bounds and far-out boxes', () => {
  const canvas = fakeCanvas(0, 0);
  const view = { x: 0, y: 0, scale: { x: 1, y: 1 } };

  it('projects a rotated rect pose by the box it is drawn in', () => {
    const rect = sceneNodeClientRect({
      id: 'r',
      getWorldBounds: () => ({ x: 0, y: 45, width: 100, height: 10, rotation: Math.PI / 2 }),
      view,
      canvas,
    })!;
    expect(rect.x).toBeCloseTo(45);
    expect(rect.y).toBeCloseTo(0);
    expect(rect.width).toBeCloseTo(10);
    expect(rect.height).toBeCloseTo(100);
  });

  it('keeps a box\'s width far from the world origin', () => {
    const rect = sceneNodeClientRect({
      id: 'far',
      getWorldBounds: () => ({ x: 1e17, y: 1e17, width: 4, height: 2 }),
      view: { x: 1e17, y: 1e17, scale: { x: 3, y: 3 } },
      canvas,
    });
    expect(rect).toEqual({ x: 0, y: 0, width: 12, height: 6 });
  });
});
