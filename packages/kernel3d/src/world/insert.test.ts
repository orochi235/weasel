import { createScene, type NodeId } from '@weasel-js/core';
import { insertAction } from '@weasel-js/editing';
import type { InvocationCtx } from '@weasel-js/routing';
import type { Vec3 } from '@weasel-js/geom/3d';
import { describe, expect, it } from 'vitest';
import { aimSpace3d } from '../orbit/aim';
import { createCamera, MAX_PITCH } from '../orbit/camera';
import { createInsert3dDep, type Footprint } from './insert';
import type { Viewport3d } from '../projection/project';
import { POSE3_COMPOSITION } from '../projection/composePose3';
import { pose3, type Pose3 } from '../projection/pose3';

const VP: Viewport3d = { camera: createCamera({}), width: 200, height: 100 };
const DRAG = { x: 50, y: 25, width: 100, height: 50 };
/** A camera a hair short of looking straight down its world's up, where `lookAt` would degenerate. */
const TOP: Viewport3d = { ...VP, camera: createCamera({ pitch: Math.PI / 2 - 1e-6 }) };

function footprintOf(vp: Viewport3d, up: Vec3 | undefined): Footprint | null {
  let seen: Footprint | null = null;
  createInsert3dDep({ world: { viewport: () => vp, up }, mint: (f) => ((seen = f), 'n' as NodeId) })
    .commit(DRAG, { kind: 'rect' } as never);
  return seen;
}

describe('createInsert3dDep', () => {
  it('replays the insert through its original viewport after the camera moves', () => {
    const footprints: Footprint[] = [];
    const vp = { ...TOP, camera: createCamera({ pitch: Math.PI / 2 - 1e-6 }) };
    const insert = createInsert3dDep({
      world: { viewport: () => vp },
      mint: (footprint) => { footprints.push(footprint); return 'n' as NodeId; },
    });
    const at = (x: number, y: number): InvocationCtx => ({
      world: { x, y }, screen: { x, y }, modifiers: { alt: false, meta: false, ctrl: false, shift: false }, deps: { insert },
    });
    if (insertAction.invoker?.timing !== 'ongoing') throw new Error('expected an ongoing invoker');
    const handle = insertAction.invoker.start(at(50, 25), { params: { kind: 'polygon', sides: 4 } });
    handle.onMove?.(at(150, 75));
    handle.onEnd?.(at(150, 75), 'commit');
    vp.camera.target = { ...vp.camera.target, x: vp.camera.target.x + 20 };
    handle.replay?.({ kind: 'polygon', sides: 8 });
    expect(footprints).toHaveLength(2);
    expect(footprints[1]).toEqual(footprints[0]);
  });

  it('casts through the camera of the view it was built for, as the other dep factories do', () => {
    const right: Viewport3d = { ...TOP, camera: { ...TOP.camera, target: { x: 5, y: 0, z: 0 } } };
    const asked: (string | null | undefined)[] = [];
    let seen: Footprint | null = null;
    createInsert3dDep({
      world: { viewport: (viewId) => { asked.push(viewId); return viewId === 'right' ? right : VP; }, up: { x: 0, y: 0, z: 1 } },
      viewId: 'right',
      mint: (f) => ((seen = f), 'n' as NodeId),
    }).commit(DRAG, { kind: 'rect' } as never);
    expect(asked).toEqual(['right']);
    expect(seen!.center.x).toBeCloseTo(5, 6);
  });

  it('takes its viewport and up from a world, so it casts where the world\'s snap and camera do', () => {
    const up = { x: 0, y: 0, z: 1 };
    let seen: Footprint | null = null;
    createInsert3dDep({ world: { viewport: () => TOP, up }, mint: (f) => ((seen = f), 'n' as NodeId) })
      .commit(DRAG, { kind: 'rect' } as never);
    expect(seen).toEqual(footprintOf(TOP, up));
  });

  it('lays its footprint on the ground of the world\'s current up, after a host turns it', () => {
    const world: { viewport: () => Viewport3d; up: Vec3 } = { viewport: () => TOP, up: { x: 0, y: 1, z: 0 } };
    let seen: Footprint | null = null;
    const dep = createInsert3dDep({ world, mint: (f) => ((seen = f), 'n' as NodeId) });
    world.up = { x: 0, y: 0, z: 1 };
    dep.commit(DRAG, { kind: 'rect' } as never);
    expect(seen).toEqual(footprintOf(TOP, world.up));
  });

  it('lays a footprint on the plane at right angles to `up`, across the two axes it is not', () => {
    const f = footprintOf(TOP, { x: 0, y: 0, z: 1 })!;
    expect(f.center.x).toBeCloseTo(0, 6);
    expect(f.center.y).toBeCloseTo(0, 6);
    expect(f.center.z).toBe(0);
    expect(f.width).toBeCloseTo(8.2843, 3);
    expect(f.depth).toBeCloseTo(4.1421, 3);
  });

  it('reads an `up` off an axis by rounding as that axis', () => {
    // Rotating +y a quarter turn about +x leaves cos(π/2) in y.
    const noisy = footprintOf(TOP, { x: 0, y: Math.cos(Math.PI / 2), z: 1 })!;
    expect(noisy.center.z).toBe(0);
    expect(noisy.width).toBeCloseTo(8.2843, 3);
    expect(noisy.depth).toBeCloseTo(4.1421, 3);
  });

  it('centers its footprint on a tilted ground, and measures it along that ground', () => {
    const tilted = { x: 0, y: 1, z: 1 };
    const down: Viewport3d = { ...VP, camera: createCamera({ pitch: 1, target: { x: 0.5, y: -1, z: 1 } }) };
    const f = footprintOf(down, tilted)!;
    expect(f.center.y + f.center.z).toBeCloseTo(0, 9);
    expect(f.center.y).not.toBeCloseTo(0, 3);
  });

  it('lands on the ground aimSpace3d unprojects onto, x and z carrying the 2D x and y', () => {
    const down: Viewport3d = { ...VP, camera: createCamera({ pitch: MAX_PITCH, target: { x: 1, y: 0, z: 2 } }) };
    const f = footprintOf(down, undefined)!;
    const space = aimSpace3d(down, null);
    const corners = [
      { x: DRAG.x, y: DRAG.y },
      { x: DRAG.x + DRAG.width, y: DRAG.y },
      { x: DRAG.x, y: DRAG.y + DRAG.height },
      { x: DRAG.x + DRAG.width, y: DRAG.y + DRAG.height },
    ].map((c) => space.unproject(c)!);
    const xs = corners.map((c) => c.x), ys = corners.map((c) => c.y);
    expect(f.center.y).toBe(0);
    expect(f.center.x).toBeCloseTo((Math.min(...xs) + Math.max(...xs)) / 2, 9);
    expect(f.center.z).toBeCloseTo((Math.min(...ys) + Math.max(...ys)) / 2, 9);
    expect(f.width).toBeCloseTo(Math.max(...xs) - Math.min(...xs), 9);
    expect(f.depth).toBeCloseTo(Math.max(...ys) - Math.min(...ys), 9);
  });

  it('declines a rectangle reaching over the horizon, with its ends or without', () => {
    const shallow: Viewport3d = {
      camera: createCamera({ distance: 12, pitch: 0.05, target: { x: 0, y: 0.5, z: 0 } }),
      width: 800,
      height: 600,
    };
    const minted: Footprint[] = [];
    const insert = createInsert3dDep({ world: { viewport: () => shallow }, mint: (f) => (minted.push(f), 'n' as NodeId) });
    // The top two corners leave above the horizon; the bottom two reach the ground.
    const across = { x: 300, y: 0, width: 200, height: 599 };
    const ends = { start: { x: 300, y: 0 }, end: { x: 500, y: 599 } };
    expect(insert.commit(across, { kind: 'rect' } as never, ends)).toBeNull();
    expect(insert.commit(across, { kind: 'rect' } as never)).toBeNull();
    expect(minted).toEqual([]);
  });
});

describe('createInsert3dDep with a node factory', () => {
  const up = { x: 0, y: 0, z: 1 };
  const scene = () => createScene<{ tag: string }, 'solids', Pose3>({
    composition: POSE3_COMPOSITION, systemLayers: [{ id: 'solids' }],
  });
  const boxOn = (f: Footprint) => ({ data: { tag: 'box' }, pose: pose3({ ...f.center, z: 0.5 }, { x: f.width, y: f.depth, z: 1 }) });

  it('commits the node with the selection change as one undo step', () => {
    const sc = scene();
    const insert = createInsert3dDep({ world: { scene: sc, viewport: () => TOP, up }, node: boxOn });
    const id = insert.commit(DRAG, { kind: 'rect' }, undefined, { from: [], selectNode: true })!;
    expect(sc.get(id)).toMatchObject({ layer: 'solids', parent: null, data: { tag: 'box' } });
    expect(sc.get(id)!.pose.position.z).toBe(0.5);
    expect(sc.getSelection()).toEqual([id]);
    sc.history.undo();
    expect(sc.get(id)).toBeUndefined();
    expect(sc.getSelection()).toEqual([]);
    sc.history.redo();
    expect(sc.getSelection()).toEqual([id]);
  });

  it('builds the ops without applying them, and declines where the factory does', () => {
    const sc = scene();
    const insert = createInsert3dDep({ world: { scene: sc, viewport: () => TOP, up }, node: (f) => (f.width > 100 ? boxOn(f) : null) });
    expect(insert.build!(DRAG, { kind: 'rect' })).toBeNull();
    expect(insert.commit(DRAG, { kind: 'rect' })).toBeNull();
    const wide = createInsert3dDep({ world: { scene: sc, viewport: () => TOP, up }, node: boxOn });
    const built = wide.build!(DRAG, { kind: 'rect' })!;
    expect(built.ops).toHaveLength(1);
    expect(sc.get(built.id)).toBeUndefined();
  });

  it('calls its options and its world as methods, so they keep their receivers', () => {
    const sc = scene();
    const world = { scene: sc, pane: TOP, up, viewport() { return this.pane; } };
    const opts = { world, tag: 'own', node(this: { tag: string }, f: Footprint) { return { ...boxOn(f), data: { tag: this.tag } }; } };
    const id = createInsert3dDep(opts).commit(DRAG, { kind: 'rect' })!;
    expect(sc.get(id)!.data).toEqual({ tag: 'own' });
  });

  it('puts a node under a parent on a higher layer on that parent\'s layer, when the factory names none', () => {
    const sc = createScene<{ tag: string }, 'solids' | 'top', Pose3>({
      composition: POSE3_COMPOSITION, systemLayers: [{ id: 'solids' }, { id: 'top' }],
    });
    const parent = sc.add({ kind: 'group', layer: 'top', pose: pose3({ x: 0, y: 0, z: 0 }), data: { tag: 'g' } });
    const insert = createInsert3dDep({ world: { scene: sc, viewport: () => TOP, up }, node: (f) => ({ ...boxOn(f), parent }) });
    const id = insert.commit(DRAG, { kind: 'rect' })!;
    expect(sc.get(id)).toMatchObject({ layer: 'top', parent });
  });

  it('says what it needs when the world carries no scene', () => {
    // @ts-expect-error A `node` factory's world has to carry the scene its node goes into.
    expect(() => createInsert3dDep({ world: { viewport: () => TOP }, node: boxOn })).toThrow(/needs `world.scene`/);
  });
});

describe('createInsert3dDep with a node factory and a selection of its own', () => {
  it('commits the selection change to that selection, and undo puts it back there', () => {
    const sc = createScene<{ tag: string }, 'solids', Pose3>({ composition: POSE3_COMPOSITION, systemLayers: [{ id: 'solids' }] });
    let held: readonly NodeId[] = ['before' as NodeId];
    const selection = { get: () => held, set: (ids: NodeId[]) => { held = ids; } };
    const insert = createInsert3dDep({
      world: { scene: sc, viewport: () => TOP, up: { x: 0, y: 0, z: 1 } },
      selection,
      node: (f) => ({ data: { tag: 'box' }, pose: pose3(f.center) }),
    });
    const id = insert.commit(DRAG, { kind: 'rect' }, undefined, { from: held, selectNode: true })!;
    expect(held).toEqual([id]);
    expect(sc.getSelection()).toEqual([]);
    sc.history.undo();
    expect(held).toEqual(['before']);
  });
});
