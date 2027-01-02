import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { DepRegistryProvider, useDepRegistry, useDepSource, type DepRegistry } from '@weasel-js/routing/react';
import { createScene } from '@weasel-js/core/engine';
import type { RectPose } from '@weasel-js/core/engine';
import type { Op } from '@weasel-js/history';
import { useInsertDepSource } from './insert';

function wire(into: () => string | null) {
  const scene = createScene<unknown, 'back' | 'front', RectPose>({ systemLayers: [{ id: 'back' }, { id: 'front' }] });
  const group = scene.add({ kind: 'group', layer: 'front', pose: { x: 0, y: 0, width: 0, height: 0 }, data: {} });
  const leaf = scene.add({ kind: 'mark', layer: 'back', pose: { x: 0, y: 0, width: 1, height: 1 }, data: {} });
  const applied: Op[][] = [];
  let reg!: DepRegistry;
  function Wire() {
    useDepSource('insertInto', () => ({ get: into }));
    useInsertDepSource(scene as never, { applyOps: (ops) => { applied.push(ops); } });
    reg = useDepRegistry();
    return null;
  }
  render(<DepRegistryProvider><Wire /></DepRegistryProvider>);
  const dep = (reg.get as (n: string) => { build: (b: unknown, e: unknown, ends?: unknown) => { ops: Op[] } | null })('insert');
  const nodeOf = (ends?: unknown) => {
    const built = dep.build({ x: 5, y: 5, width: 10, height: 10 }, { kind: 'rect' }, ends);
    return built && (built.ops[0].args as { node: { parent?: string | null; layer: string } }).node;
  };
  return { scene, group, leaf, nodeOf };
}

describe('useInsertDepSource: the insertInto dep', () => {
  it('puts the new node in the container it names, on that container\'s layer', () => {
    let target: string | null = null;
    const { group, nodeOf } = wire(() => target);
    expect(nodeOf()!.parent ?? null).toBeNull();
    target = group;
    const node = nodeOf()!;
    expect(node.parent).toBe(group);
    expect(node.layer).toBe('front');
  });

  it('inserts at the top of the tree when the id names no container', () => {
    let target: string | null = 'gone';
    const { leaf, nodeOf } = wire(() => target);
    expect(nodeOf()!.parent ?? null).toBeNull();
    target = leaf;
    expect(nodeOf()!.parent ?? null).toBeNull();
  });

  it('lands in the container the ends pin in place of the one insertInto names, and declines a gone one', () => {
    const { scene, group, nodeOf } = wire(() => null);
    const ends = { start: { x: 5, y: 5 }, end: { x: 15, y: 15 } };
    expect(nodeOf({ ...ends, parent: group })!.parent).toBe(group);
    scene.remove(group as never);
    expect(nodeOf({ ...ends, parent: group })).toBeNull();
  });
});

describe('useInsertDepSource: an insert drawn in one parallax plane, landing on a layer of another', () => {
  it('hands kit factories bounds and geometry in the same plane', () => {
    const scene = createScene<unknown, 'far' | 'main', RectPose>({
      systemLayers: [{ id: 'far', parallax: { pan: 1, zoom: 0 } }, { id: 'main' }],
    });
    const group = scene.add({ kind: 'group', layer: 'main', pose: { x: 0, y: 0, width: 0, height: 0 }, data: {} });
    let reg!: DepRegistry;
    function Wire() {
      useDepSource('view', () => ({ get: () => ({ x: 0, y: 0, scale: { x: 2, y: 2 } }) }) as never);
      useDepSource('insertInto', () => ({ get: () => group }));
      useInsertDepSource(scene as never, { applyOps: () => {} }, {
        line: (bounds, extras, across) => ({ data: { bounds, extras, across } }),
        polygon: (bounds, extras) => ({ data: { bounds, extras } }),
        pencil: (bounds, extras) => ({ data: { bounds, extras } }),
      });
      reg = useDepRegistry();
      return null;
    }
    render(<DepRegistryProvider><Wire /></DepRegistryProvider>);
    const insert = reg.get('insert')!;
    const bounds = { x: 40, y: 40, width: 40, height: 40 };
    const start = { x: 40, y: 40 }, end = { x: 80, y: 80 };
    const ends = { start, end, plane: { scale: { x: 2, y: 2 }, offset: { x: 0, y: 0 } } };
    const half = { x: 20, y: 20, width: 20, height: 20 };
    const line = { kind: 'line' as const, a: start, b: end };
    expect(insert.peek!(bounds, line, ends)?.data).toMatchObject({
      bounds: half, extras: { a: { x: 20, y: 20 }, b: { x: 40, y: 40 } }, across: { scale: { x: 0.5, y: 0.5 } },
    });
    expect(line.a).toEqual({ x: 40, y: 40 });
    expect(insert.peek!(bounds, {
      kind: 'polygon', center: { x: 60, y: 60 }, radius: 20, sides: 5, rotation: 0.5,
    }, ends)?.data).toMatchObject({
      bounds: half, extras: { center: { x: 30, y: 30 }, radius: 10, sides: 5, rotation: 0.5 },
    });
    expect(insert.peek!(bounds, {
      kind: 'pencil', samples: [{ ...start, pressure: 0.5 }, { ...end, pressure: 1 }],
    }, ends)?.data).toMatchObject({
      bounds: half, extras: { samples: [{ x: 20, y: 20, pressure: 0.5 }, { x: 40, y: 40, pressure: 1 }] },
    });
  });

  it('stores the shape in the plane of the layer it lands on', () => {
    const scene = createScene<unknown, 'far' | 'main', RectPose>({
      systemLayers: [{ id: 'far', parallax: { pan: 1, zoom: 0 } }, { id: 'main' }],
    });
    const group = scene.add({ kind: 'group', layer: 'main', pose: { x: 0, y: 0, width: 0, height: 0 }, data: {} });
    let reg!: DepRegistry;
    let cameraX = 0;
    const applied: Op[][] = [];
    function Wire() {
      // The camera at scale 2 sees the far plane, which does not zoom, at scale 1: its world is the camera's doubled.
      useDepSource('view', () => ({ get: () => ({ x: cameraX, y: 0, scale: { x: 2, y: 2 } }) }) as never);
      useDepSource('insertInto', () => ({ get: () => group }));
      useInsertDepSource(scene as never, { applyOps: (ops) => { applied.push(ops); } });
      reg = useDepRegistry();
      return null;
    }
    render(<DepRegistryProvider><Wire /></DepRegistryProvider>);
    const dep = (reg.get as (n: string) => { build: (b: unknown, e: unknown, ends?: unknown) => { ops: Op[] } | null })('insert');
    const plane = { scale: { x: 2, y: 2 }, offset: { x: 0, y: 0 } };
    const built = dep.build({ x: 40, y: 40, width: 40, height: 20 }, { kind: 'rect' }, { start: { x: 40, y: 40 }, end: { x: 80, y: 60 }, plane });
    const node = (built!.ops[0].args as { node: { parent?: string | null; pose: RectPose } }).node;
    expect(node.parent).toBe(group);
    expect(node.pose).toEqual({ x: 20, y: 20, width: 20, height: 10 });
    for (const extras of [{ kind: 'polygon', sides: 6, rotation: 0 }, { kind: 'star', points: 5, innerRadiusRatio: 0.4, rotation: 0 }] as const) {
      const bounds = { x: 40, y: 40, width: 40, height: 40 };
      const ends = { start: { x: 40, y: 40 }, end: { x: 80, y: 80 }, plane };
      const insert = reg.get('insert')!;
      const peeked = insert.peek!(bounds, extras, ends);
      expect(peeked?.data).toMatchObject({ path: expect.any(Object), generator: extras });
      expect(insert.build!(bounds, extras, ends)?.ops[0].args).toMatchObject({ node: peeked });
    }
    const insert = reg.get('insert')!;
    const bounds = { x: 40, y: 40, width: 40, height: 40 };
    const ends = { start: { x: 40, y: 40 }, end: { x: 80, y: 80 }, plane };
    let landing: unknown;
    insert.commit(bounds, { kind: 'polygon', sides: 4, rotation: 0 }, {
      ...ends, replayLanding: { kind: 'record', record: (value) => { landing = value; } },
    });
    cameraX = 100;
    insert.commit(bounds, { kind: 'polygon', sides: 8, rotation: 0 }, {
      ...ends, parent: group, plane: { ...plane, offset: { x: -100, y: 0 } }, replayLanding: { kind: 'pinned', value: landing },
    });
    const pose = (ops: Op[]) => (ops[0].args as { node: { pose: RectPose } }).node.pose;
    expect(landing).toBeDefined();
    expect(pose(applied[1]!)).toEqual(pose(applied[0]!));

  });
});

it('uses the covering insert layer for root landings and keeps a pinned parent’s layer', () => {
  const scene = createScene<unknown, 'back' | 'front' | 'locked', RectPose>({
    systemLayers: [{ id: 'back' }, { id: 'front' }, { id: 'locked', locked: true }],
  });
  const bounds = { x: 5, y: 5, width: 10, height: 10 };
  const parent = scene.add({ kind: 'group', layer: 'back', pose: bounds, data: {} });
  let layer = 'front';
  let registry!: DepRegistry;
  function Wire() {
    useInsertDepSource(scene as never, { applyOps: () => {} });
    registry = useDepRegistry();
    return null;
  }
  function Cover() {
    useDepSource('insert', (below) => ({
      layer: () => layer,
      commit: (...args) => below()!.commit(...args),
      peek: (...args) => below()!.peek!(...args),
    }));
    return null;
  }
  render(<DepRegistryProvider><Wire /><Cover /></DepRegistryProvider>);
  const peek = (ends?: { start: { x: number; y: number }; end: { x: number; y: number }; parent: string }) =>
    registry.get('insert')!.peek!(bounds, { kind: 'rect' }, ends);
  expect(peek()).toMatchObject({ parent: null, layer: 'front' });
  layer = 'locked';
  expect(peek()).toBeNull();
  layer = 'missing';
  expect(peek()).toBeNull();
  expect(peek({ start: { x: 5, y: 5 }, end: { x: 15, y: 15 }, parent })).toMatchObject({ parent, layer: 'back' });
});
