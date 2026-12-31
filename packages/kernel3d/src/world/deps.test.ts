import { describe, it, expect } from 'vitest';
import {
  createAreaSelect3dDep,
  createNodeAtPoint3dDep,
  createPickNearest,
  createPoseDescriptor,
  screenBoxOf,
  type Viewport3d,
  type ViewportSource,
} from './deps';
import { createInsert3dDep, type Footprint } from './insert';
import { createCamera, cameraEye, cameraViewProjection } from '../orbit/camera';
import { add, dot, len, scale, sub, type Vec3 } from '@weasel-js/geom/3d';
import { pose3 } from '../projection/pose3';
import { projectAabbToScreen } from '../projection/screen';
import {
  boundsOfTestNode, createTestScene, type TestNode, type TestScene,
} from '../testScene';
import type { NodeId } from '@weasel-js/routing';

const WIDTH = 800;
const HEIGHT = 600;
const CENTER = { x: WIDTH / 2, y: HEIGHT / 2 };

/** Looking down -z from above, at the middle solid. */
function viewport(overrides: Partial<Viewport3d> = {}): Viewport3d {
  return {
    camera: createCamera({ distance: 12, pitch: 0.4, target: { x: 0, y: 0.5, z: 0 } }),
    width: WIDTH,
    height: HEIGHT,
    ...overrides,
  };
}

function idsOf(scene: TestScene): NodeId[] {
  return [...scene.renderOrder()];
}

function world(scene: TestScene, source: ViewportSource = () => viewport()) {
  return { scene, viewport: source, bounds: boundsOfTestNode };
}

/** Distance from the eye along the view axis — what the depth choice holds. */
function depthOf(vp: Viewport3d, p: Vec3): number {
  const eye = cameraEye(vp.camera);
  const axis = sub(vp.camera.target, eye);
  return dot(sub(p, eye), axis) / len(axis);
}

/** What the kernel refuses to decide: which node a footprint implies. */
function mintBox(scene: TestScene) {
  return ({ center, width, depth }: Footprint) => {
    const height = (width + depth) / 2;
    return scene.add({
      kind: 'mark',
      layer: 'solids',
      pose: pose3(
        { x: center.x, y: height / 2, z: center.z },
        { x: width, y: height, z: depth },
      ),
      data: {},
    });
  };
}

describe('createNodeAtPoint3dDep', () => {
  it('picks the solid under the middle of the screen', () => {
    const scene = createTestScene();
    const pick = createNodeAtPoint3dDep(world(scene));
    // The sphere is the one at the camera target.
    expect(pick(CENTER)).toBe(idsOf(scene)[1]);
  });

  it('picks nothing over empty sky', () => {
    const scene = createTestScene();
    const pick = createNodeAtPoint3dDep(world(scene));
    expect(pick({ x: 10, y: 10 })).toBeNull();
  });

  it('honors the exclude set', () => {
    const scene = createTestScene();
    const pick = createNodeAtPoint3dDep(world(scene));
    const first = pick(CENTER)!;
    expect(pick(CENTER, [first])).not.toBe(first);
  });

  it('prefers the nearer of two solids on the same ray', () => {
    const scene = createTestScene();
    const vp = viewport();
    const pick = createNodeAtPoint3dDep(world(scene, () => vp));
    const { target } = vp.camera;
    const sphere = idsOf(scene)[1];
    // Past the sphere on the center ray, and last in render order.
    const behind = scene.add({
      kind: 'mark',
      layer: 'solids',
      pose: pose3(add(target, scale(sub(target, cameraEye(vp.camera)), 2))),
      data: {},
    });
    expect(pick(CENTER)).toBe(sphere);
    expect(pick(CENTER, [sphere])).toBe(behind);
  });

  it('follows the camera: retargeting changes what is under the cursor', () => {
    const scene = createTestScene();
    let vp = viewport();
    const pick = createNodeAtPoint3dDep(world(scene, () => vp));
    expect(pick(CENTER)).toBe(idsOf(scene)[1]);
    vp = { ...vp, camera: createCamera({ distance: 12, pitch: 0.4, target: { x: -2.2, y: 0.5, z: 0 } }) };
    expect(pick(CENTER)).toBe(idsOf(scene)[0]);
  });

  it('picks only what the camera draws, between its near and far planes', () => {
    const scene = createTestScene();
    const vp = viewport();
    const pick = createNodeAtPoint3dDep(world(scene, () => vp));
    const eye = cameraEye(vp.camera);
    const forward = scale(sub(vp.camera.target, eye), 1 / vp.camera.distance);
    const sphere = idsOf(scene)[1];
    const clipped = scene.add({
      kind: 'mark', layer: 'solids', data: {},
      pose: pose3(add(eye, scale(forward, vp.camera.near / 2)), { x: 0.02, y: 0.02, z: 0.02 }),
    });
    const m = cameraViewProjection(vp.camera, WIDTH / HEIGHT);
    const rect = { x: 0, y: 0, width: WIDTH, height: HEIGHT };
    expect(projectAabbToScreen(boundsOfTestNode(scene.get(clipped)!)!, m, rect)).toBeNull();
    expect(pick(CENTER)).toBe(sphere);
    expect(pick(CENTER, [sphere])).toBeNull();
    scene.add({
      kind: 'mark', layer: 'solids', data: {},
      pose: pose3(add(eye, scale(forward, vp.camera.far * 2)), { x: 50, y: 50, z: 50 }),
    });
    expect(pick(CENTER, [sphere])).toBeNull();
  });

  it('picks nothing when the camera casts no ray', () => {
    const scene = createTestScene();
    // Sitting on its target, inside the middle solid: a fabricated ray would
    // start inside it and report a hit.
    const flat = viewport({ camera: createCamera({ distance: 0, target: { x: 0, y: 0.5, z: 0 } }) });
    const pick = createNodeAtPoint3dDep(world(scene, () => flat));
    expect(pick(CENTER)).toBeNull();
  });
});

describe('createPickNearest', () => {
  it('passes over a layer the asking view does not paint', () => {
    const scene = createTestScene();
    const pick = createPickNearest(world(scene));
    expect(pick(CENTER, { viewId: null })).toEqual([idsOf(scene)[1]]);
    expect(pick(CENTER, { viewId: null, layerIsPainted: (layer) => layer !== 'solids' })).toEqual([]);
  });

  it('answers every solid along the ray, nearest last, so the canvas can pass over a front one it gates', () => {
    const scene = createTestScene();
    const vp = viewport();
    const eye = cameraEye(vp.camera);
    const middle = idsOf(scene)[1]!;
    const front = scene.add({
      kind: 'mark', layer: 'solids', data: {}, pose: pose3(add(eye, scale(sub(vp.camera.target, eye), 0.5))),
    });
    expect(createPickNearest(world(scene))(CENTER)).toEqual([middle, front]);
  });
});

describe('createAreaSelect3dDep', () => {
  it('catches every solid under a rectangle spanning the viewport', () => {
    const scene = createTestScene();
    let held: readonly NodeId[] = [];
    const area = createAreaSelect3dDep(world(scene), {
      get: () => held,
      set: (ids) => {
        held = ids;
      },
    });
    const hits = area.hitTestArea({ x: 0, y: 0, width: WIDTH, height: HEIGHT });
    expect(hits).toHaveLength(3);
  });

  it('catches nothing past the far plane, as a pick does not', () => {
    const scene = createTestScene();
    const vp = viewport();
    const eye = cameraEye(vp.camera);
    const forward = scale(sub(vp.camera.target, eye), 1 / vp.camera.distance);
    const past = scene.add({
      kind: 'mark', layer: 'solids', data: {},
      pose: pose3(add(eye, scale(forward, vp.camera.far * 2)), { x: 50, y: 50, z: 50 }),
    });
    const area = createAreaSelect3dDep(world(scene, () => vp), { get: () => [], set: () => {} });
    expect(area.hitTestArea({ x: 0, y: 0, width: WIDTH, height: HEIGHT })).not.toContain(past);
    expect(screenBoxOf(world(scene, () => vp), past, vp)).toBeNull();
  });

  it('catches nothing in a corner the solids do not reach', () => {
    const scene = createTestScene();
    const area = createAreaSelect3dDep(world(scene), { get: () => [], set: () => {} });
    expect(area.hitTestArea({ x: 0, y: 0, width: 4, height: 4 })).toHaveLength(0);
  });

  it('catches a floor infinite across the ground, which a drag then moves', () => {
    const scene = createTestScene();
    const vp = viewport();
    const floor = scene.add({ kind: 'mark', layer: 'solids', data: {}, pose: pose3({ x: 0, y: 0, z: 0 }) });
    const w = {
      ...world(scene, () => vp),
      bounds: (n: TestNode) => (n.id !== floor ? boundsOfTestNode(n) : {
        min: { x: -Infinity, y: n.pose.position.y - 0.1, z: -Infinity }, max: { x: Infinity, y: n.pose.position.y, z: Infinity },
      }),
    };
    const area = createAreaSelect3dDep(w, { get: () => [], set: () => {} });
    expect(area.hitTestArea({ x: 0, y: HEIGHT - 4, width: 4, height: 4 })).toEqual([floor]);
    const node = scene.get(floor)!;
    const moved = createPoseDescriptor(w).forNode!(node).translate!(node.pose, 100, 0);
    expect(moved.position.x).toBeGreaterThan(0.5);
    expect(moved.position.x).toBeLessThan(5);
  });

  it('takes nothing on a layer the asking view does not paint', () => {
    const scene = createTestScene();
    const area = createAreaSelect3dDep(world(scene), { get: () => [], set: () => {} });
    const all = { x: 0, y: 0, width: WIDTH, height: HEIGHT };
    expect(area.hitTestArea(all, { layerIsPainted: (layer) => layer !== 'solids' })).toEqual([]);
    expect(area.hitTestArea(all, { layerIsPainted: () => true })).toHaveLength(3);
  });

  it('casts through the camera of the view the marquee was drawn in', () => {
    const scene = createTestScene();
    // 'side' looks away from the solids, so nothing is under any rect drawn in it.
    const away = viewport({ camera: createCamera({ distance: 12, pitch: 0.4, yaw: Math.PI, target: { x: 0, y: 0.5, z: 40 } }) });
    const source: ViewportSource = (id) => (id === 'side' ? away : viewport());
    const area = createAreaSelect3dDep(world(scene, source), { get: () => [], set: () => {} });
    const all = { x: 0, y: 0, width: WIDTH, height: HEIGHT };
    expect(area.hitTestArea(all, { viewId: null })).toHaveLength(3);
    expect(area.hitTestArea(all, { viewId: 'side' })).toEqual([]);
    const own = createAreaSelect3dDep(world(scene, source), { get: () => [], set: () => {} }, null);
    expect(own.hitTestArea(all, { viewId: 'side' })).toHaveLength(3);
  });

  it('reads and writes the selection it was handed', () => {
    const scene = createTestScene();
    let held: readonly NodeId[] = ['a' as NodeId];
    const area = createAreaSelect3dDep(world(scene), {
      get: () => held,
      set: (ids) => {
        held = ids;
      },
    });
    expect(area.getSelection()).toEqual(['a']);
    area.setSelection(['b', 'c'] as NodeId[]);
    expect(held).toEqual(['b', 'c']);
  });
});

describe('createInsert3dDep', () => {
  it('mints from the ground-plane footprint under the drag rectangle', () => {
    const vp = viewport();
    const seen: Footprint[] = [];
    const insert = createInsert3dDep({
      world: { viewport: () => vp },
      mint: (footprint) => {
        seen.push(footprint);
        return 'minted' as NodeId;
      },
    });
    const drag = { x: 480, y: 340, width: 120, height: 120 };

    expect(insert.commit(drag, { kind: 'rect' } as never)).toBe('minted');
    insert.commit({ ...drag, width: 240 }, { kind: 'rect' } as never);

    const [narrow, wide] = seen;
    expect(narrow!.center.y).toBe(0);
    const at = projectAabbToScreen(
      { min: narrow!.center, max: narrow!.center },
      cameraViewProjection(vp.camera, WIDTH / HEIGHT),
      { x: 0, y: 0, width: WIDTH, height: HEIGHT },
    )!;
    expect(at.x).toBeGreaterThan(drag.x);
    expect(at.x).toBeLessThan(drag.x + drag.width);
    expect(at.y).toBeGreaterThan(drag.y);
    expect(at.y).toBeLessThan(drag.y + drag.height);
    expect(wide!.width).toBeGreaterThan(narrow!.width);
  });

  it('returns null when the rectangle points at the sky', () => {
    const scene = createTestScene();
    // A shallow camera and a rectangle at the top of the pane: those rays leave
    // above the horizon, so they never reach y=0.
    const shallow = viewport({
      camera: createCamera({ distance: 12, pitch: 0.05, target: { x: 0, y: 0.5, z: 0 } }),
    });
    const insert = createInsert3dDep({ world: { viewport: () => shallow }, mint: mintBox(scene) });
    expect(
      insert.commit({ x: 0, y: 0, width: 10, height: 10 }, { kind: 'rect' } as never),
    ).toBeNull();
  });

  it('inserts nothing when the camera casts no ray', () => {
    const scene = createTestScene();
    const flat = viewport({ camera: createCamera({ distance: 0, target: { x: 0, y: 0.5, z: 0 } }) });
    const insert = createInsert3dDep({ world: { viewport: () => flat }, mint: mintBox(scene) });
    expect(
      insert.commit({ x: 300, y: 300, width: 120, height: 120 }, { kind: 'rect' } as never),
    ).toBeNull();
  });
});

describe('createPoseDescriptor', () => {
  const scene = createTestScene();

  it('reports a screen box that matches the projected solid', () => {
    const scene = createTestScene();
    const vp = viewport();
    const descriptor = createPoseDescriptor(world(scene, () => vp));
    const id = idsOf(scene)[0];
    const pose = scene.get(id)!.pose;

    const bounds = descriptor.getBounds(pose);
    const projected = screenBoxOf(world(scene, () => vp), id, vp)!;
    expect(bounds.x).toBeCloseTo(projected.x, 6);
    expect(bounds.width).toBeCloseTo(projected.width, 6);
  });

  it('reports a solid wholly behind the camera as on no part of the screen, as core reads a box that is not finite', () => {
    const descriptor = createPoseDescriptor(world(scene, () => viewport()));
    const behind = descriptor.getBounds(pose3({ x: 0, y: 0.5, z: 30 }));
    expect(Number.isFinite(behind.x + behind.y + behind.width + behind.height)).toBe(false);
  });

  it('draws a nearer solid bigger', () => {
    const vp = viewport();
    const descriptor = createPoseDescriptor(world(scene, () => vp));
    const near = descriptor.getBounds(pose3({ x: 0, y: 0.5, z: 4 }));
    const far = descriptor.getBounds(pose3({ x: 0, y: 0.5, z: -4 }));
    expect(near.width).toBeGreaterThan(far.width);
  });

  describe('remapBounds — the screen map at the pose’s own depth', () => {
    const vp = viewport();
    const descriptorAt = () => createPoseDescriptor(world(scene, () => vp));
    /** The screen box the descriptor itself reports, so src is the real one. */
    const boxOf = (pose: ReturnType<typeof pose3>) => descriptorAt().getBounds(pose);
    const grow = (b: ReturnType<typeof boxOf>, k: number) => ({
      x: b.x, y: b.y, width: b.width * k, height: b.height * k,
    });

    it('leaves a pose alone when the rectangle does not move', () => {
      const pose = pose3({ x: 0, y: 0.5, z: 0 });
      const same = descriptorAt().remapBounds(pose, boxOf(pose), boxOf(pose));
      expect(same.position.x).toBeCloseTo(pose.position.x, 6);
      expect(same.position.y).toBeCloseTo(pose.position.y, 6);
      expect(same.position.z).toBeCloseTo(pose.position.z, 6);
      expect(same.scale.x).toBeCloseTo(pose.scale.x, 6);
    });

    it('scales uniformly by the rectangle it is given', () => {
      const pose = pose3({ x: 0, y: 0.5, z: 0 }, { x: 1, y: 2, z: 3 });
      const src = boxOf(pose);
      const bigger = descriptorAt().remapBounds(pose, src, grow(src, 2));
      expect(bigger.scale.y / bigger.scale.x).toBeCloseTo(2, 9);
      expect(bigger.scale.z / bigger.scale.x).toBeCloseTo(3, 9);
      const drawn = boxOf(bigger);
      expect(Math.sqrt(drawn.width * drawn.height)).toBeCloseTo(2 * Math.sqrt(src.width * src.height), 3);
      expect(drawn.x + drawn.width / 2).toBeCloseTo(src.x + src.width, 3);
      expect(drawn.y + drawn.height / 2).toBeCloseTo(src.y + src.height, 3);
    });

    it('keeps the depth it was handed', () => {
      const pose = pose3({ x: 0, y: 0.5, z: 0 });
      const src = boxOf(pose);
      const moved = descriptorAt().remapBounds(pose, src, { ...src, x: src.x + 90 });

      expect(moved.position.x).not.toBeCloseTo(pose.position.x, 3);
      expect(depthOf(vp, moved.position)).toBeCloseTo(depthOf(vp, pose.position), 6);
    });

    it('moves the solid the way the rectangle moved', () => {
      const pose = pose3({ x: 0, y: 0.5, z: 0 });
      const src = boxOf(pose);
      const d = descriptorAt();
      const right = d.remapBounds(pose, src, { ...src, x: src.x + 120 });
      const left = d.remapBounds(pose, src, { ...src, x: src.x - 120 });
      expect(d.getBounds(right).x).toBeGreaterThan(src.x);
      expect(d.getBounds(left).x).toBeLessThan(src.x);
    });

    it('returns the pose untouched when the camera casts no ray', () => {
      const flat = viewport({ camera: createCamera({ distance: 0, target: { x: 0, y: 0.5, z: 0 } }) });
      const d = createPoseDescriptor(world(scene, () => flat));
      const pose = pose3({ x: 0, y: 0.5, z: 0 });
      const box = { x: 0, y: 0, width: 10, height: 10 };
      expect(d.remapBounds(pose, box, { ...box, width: 20 })).toBe(pose);
    });
  });

  describe('fromBounds — the box the rectangle covers at that depth', () => {
    const vp = viewport();
    const descriptorAt = () => createPoseDescriptor(world(scene, () => vp));

    it('draws as the rectangle it was read from', () => {
      const d = descriptorAt();
      const template = pose3({ x: 0, y: 0.5, z: 0 });
      const box = { x: 340, y: 260, width: 120, height: 90 };

      const back = d.getBounds(d.fromBounds(box, template));

      for (const side of ['x', 'y', 'width', 'height'] as const) expect(back[side]).toBeCloseTo(box[side], 3);
    });

    it('carries none of the template but its depth', () => {
      const d = descriptorAt();
      const template = pose3({ x: 0, y: 0.5, z: 0 }, { x: 4, y: 0.25, z: 4 });
      const built = d.fromBounds({ x: 350, y: 250, width: 100, height: 100 }, template);
      expect(built.scale).not.toEqual(template.scale);
      expect(built.rotation).toEqual([0, 0, 0, 1]);
    });

    it('gives a bigger rectangle a bigger box', () => {
      const d = descriptorAt();
      const template = pose3({ x: 0, y: 0.5, z: 0 });
      const small = d.fromBounds({ x: 380, y: 280, width: 40, height: 40 }, template);
      const large = d.fromBounds({ x: 300, y: 200, width: 200, height: 200 }, template);
      expect(large.scale.x).toBeGreaterThan(small.scale.x);
      expect(large.scale.y).toBeGreaterThan(small.scale.y);
      expect(large.scale.z).toBeGreaterThan(small.scale.z);
    });

    it('gives the unnamed third extent the mean of the two it has', () => {
      const d = descriptorAt();
      // Looking straight down the -z axis, screen width is world x and screen
      // height is world y, so the remaining extent is the one z takes.
      const overhead = createPoseDescriptor(world(scene, () => viewport({
        camera: createCamera({ distance: 12, pitch: 0, yaw: 0, target: { x: 0, y: 0.5, z: 0 } }),
      })));
      const built = overhead.fromBounds({ x: 300, y: 240, width: 200, height: 100 }, pose3({ x: 0, y: 0.5, z: 0 }));
      expect(built.scale.z).toBeCloseTo(Math.sqrt(built.scale.x * built.scale.y), 3);
      expect(d).toBeDefined();
    });

    it('returns the template when the camera casts no ray', () => {
      const flat = viewport({ camera: createCamera({ distance: 0, target: { x: 0, y: 0.5, z: 0 } }) });
      const d = createPoseDescriptor(world(scene, () => flat));
      const template = pose3({ x: 0, y: 0.5, z: 0 });
      expect(d.fromBounds({ x: 0, y: 0, width: 10, height: 10 }, template)).toBe(template);
    });
  });

  it('turns a screen delta into world movement across the ground plane', () => {
    const vp = viewport();
    const descriptor = createPoseDescriptor(world(scene, () => vp));
    const start = pose3({ x: 0, y: 0.5, z: 0 });

    const moved = descriptor.translate!(start, 120, 0);
    expect(moved.position.x).toBeGreaterThan(start.position.x);
    expect(moved.position.y).toBeCloseTo(start.position.y, 6);
  });

  it('keeps a dragged solid at its own height', () => {
    const vp = viewport();
    const descriptor = createPoseDescriptor(world(scene, () => vp));
    const start = pose3({ x: 0, y: 3, z: 0 });
    const moved = descriptor.translate!(start, 40, 40);
    expect(moved.position.y).toBeCloseTo(3, 6);
  });

  it('moves further for the same drag when the camera is further away', () => {
    const near = createPoseDescriptor(world(scene, () => viewport({
      camera: createCamera({ distance: 6, pitch: 0.4, target: { x: 0, y: 0.5, z: 0 } }),
    })));
    const far = createPoseDescriptor(world(scene, () => viewport({
      camera: createCamera({ distance: 30, pitch: 0.4, target: { x: 0, y: 0.5, z: 0 } }),
    })));
    const start = pose3({ x: 0, y: 0.5, z: 0 });
    const nearMoved = near.translate!(start, 100, 0).position.x;
    const farMoved = far.translate!(start, 100, 0).position.x;
    expect(Math.abs(farMoved)).toBeGreaterThan(Math.abs(nearMoved));
  });

  it('keeps one gesture moving through the last camera that cast a ray, its node descriptors included', () => {
    let vp = viewport();
    const descriptor = createPoseDescriptor(world(scene, () => vp));
    const gesture = descriptor.forGesture!();
    const node = scene.get(idsOf(scene)[0]!)!;
    const start = node.pose;
    const moved = gesture.translate!(start, 120, 0);
    expect(moved).not.toEqual(start);
    vp = viewport({ camera: createCamera({ distance: 0, target: { x: 0, y: 0.5, z: 0 } }) });
    expect(gesture.translate!(start, 120, 0)).toEqual(moved);
    expect(gesture.forNode!(node).translate!(start, 120, 0)).not.toBe(start);
    // Neither a one-shot edit nor a gesture that starts now inherits it.
    expect(descriptor.translate!(start, 120, 0)).toBe(start);
    expect(descriptor.forGesture!().translate!(start, 120, 0)).toBe(start);
  });

  it('gives a gesture the camera it was pressed under, before its first move', () => {
    let vp = viewport();
    const descriptor = createPoseDescriptor(world(scene, () => vp));
    const start = pose3({ x: 0, y: 0.5, z: 0 });
    const moved = descriptor.translate!(start, 120, 0);
    const gesture = descriptor.forGesture!();
    vp = viewport({ width: 0, height: 0 });
    expect(gesture.translate!(start, 120, 0)).toEqual(moved);
  });

  it('leaves a pose where it is when no camera has cast a ray yet', () => {
    const flat = viewport({ camera: createCamera({ distance: 0, target: { x: 0, y: 0.5, z: 0 } }) });
    const descriptor = createPoseDescriptor(world(scene, () => flat));
    const start = pose3({ x: 0, y: 0.5, z: 0 });
    expect(descriptor.translate!(start, 120, 0)).toBe(start);
  });

  it('says it cannot rotate', () => {
    const descriptor = createPoseDescriptor(world(scene));
    expect(descriptor.supportsRotation!(pose3({ x: 0, y: 0, z: 0 }))).toBe(false);
  });

  it('bounds a sphere as a sphere once it can see the node', () => {
    const scene = createTestScene();
    const vp = viewport();
    const descriptor = createPoseDescriptor(world(scene, () => vp));
    // Stretched along x: as a sphere it sweeps a cube of side 2, as a box a
    // slab a quarter as tall. Uniform scale would make the two agree.
    const id = scene.add({
      kind: 'mark',
      layer: 'solids',
      pose: pose3({ x: 0, y: 0.5, z: 0 }, { x: 2, y: 0.5, z: 0.5 }),
      data: { round: true },
    });
    const node = scene.get(id)!;

    const seen = descriptor.forNode!(node).getBounds(node.pose);
    expect(seen).toEqual(screenBoxOf(world(scene, () => vp), id, vp));
    expect(seen.height).toBeGreaterThan(descriptor.getBounds(node.pose).height);
  });

  it('leaves a box alone, specialized or not', () => {
    const scene = createTestScene();
    const vp = viewport();
    const descriptor = createPoseDescriptor(world(scene, () => vp));
    const id = idsOf(scene)[2];
    const node = scene.get(id)!;

    expect(descriptor.forNode!(node).getBounds(node.pose)).toEqual(descriptor.getBounds(node.pose));
    expect(descriptor.getBounds(node.pose)).toEqual(screenBoxOf(world(scene, () => vp), id, vp));
  });
});
