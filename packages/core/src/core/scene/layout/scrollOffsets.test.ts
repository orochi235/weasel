/**
 * A container's scroll offset is view state: the view-side fold moves its
 * children by it, and the document fold never sees it.
 */
import { describe, expect, it, vi } from 'vitest';
import { createScene } from '../scene';
import { sceneToAdapter } from '../../../canvas/sceneAdapter/sceneAdapter';
import { buildSceneTree } from '../../../canvas/sceneSlot/buildSceneTree';
import { adapterPickSource } from '../../../canvas/picking/adapterPickSource';
import {
  RECT_POSE_COMPOSITION,
  RIGID_POSE_COMPOSITION,
  composeChildFrame,
  composeWorldPose,
  rebaseLocalPose,
  scrollRigidPose,
  translateRectPose,
} from '../posing/composePose';
import { expectSamePose } from '../posing/frameFixture';
import { scenePoseAdapter, sceneViewPoseAdapter } from '../store/scenePoseAdapter';
import type { PoseAdapter } from '../posing/composeFrame';
import { createScrollOffsets, scrolledFrames, viewPoseAdapter } from './scrollOffsets';
import { documentOf } from '../saving/documentOf';
import type { NodeId, RectPose } from '../types';

/** The scene's view-side and document folds, at its pose type. */
const viewOf = (scene: unknown) => sceneViewPoseAdapter(scene as never) as PoseAdapter<RectPose>;
const docOf = (scene: unknown) => scenePoseAdapter(scene as never) as PoseAdapter<RectPose>;

const box = (x: number, y: number, w = 10, h = 10, rotation?: number): RectPose =>
  rotation === undefined ? { x, y, width: w, height: h } : { x, y, width: w, height: h, rotation };

function sceneWith(composition = RIGID_POSE_COMPOSITION) {
  const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }], composition });
  const c = scene.add({ kind: 'group', layer: 'main', data: {}, pose: box(100, 100, 50, 50) });
  const s = scene.add({ kind: 'mark', parent: c, layer: 'main', data: {}, pose: box(10, 60) });
  return { scene, c, s };
}

describe('createScrollOffsets', () => {
  it('stores, clears on zero or null, and notifies only on a change', () => {
    const store = createScrollOffsets();
    const heard = vi.fn();
    store.subscribe(heard);
    const id = 'c' as NodeId;
    store.set(id, { x: 0, y: 40 });
    store.set(id, { x: 0, y: 40 });
    expect(store.get(id)).toEqual({ x: 0, y: 40 });
    expect(heard).toHaveBeenCalledTimes(1);
    store.set(id, { x: 0, y: 0 });
    expect(store.get(id)).toBeUndefined();
    store.set(id, null);
    expect(heard).toHaveBeenCalledTimes(2);
    expect(store.getGeneration()).toBe(2);
  });
});

it.each([0, Math.PI / 2])('draws and picks a fixed child in its unscrolled frame at rotation %s', (rotation) => {
  const { scene } = sceneWith();
  const parent = scene.add({ kind: 'mark', layer: 'main', pose: box(20, 30, 100, 80, rotation), data: {} });
  const fixed = scene.add({ kind: 'mark', layer: 'main', parent, pose: box(10, 5), data: {}, scrollWithParent: false });
  const moving = scene.add({ kind: 'mark', layer: 'main', parent, pose: box(20, 30), data: {} });
  const adapter = sceneToAdapter(scene);
  const before = adapter.getWorldPose(fixed);
  const beforeMoving = adapter.getWorldPose(moving);
  scene.scroll.set(parent, { x: 7, y: 13 });
  expectSamePose(adapter.getWorldPose(fixed), before);
  expect(adapter.getWorldPose(moving)).not.toEqual(beforeMoving);

  const drawn = new Map<string, RectPose>();
  buildSceneTree(adapter, (node, pose) => {
    drawn.set(node.id, pose);
    return [];
  }, { x: 0, y: 0, scale: { x: 1, y: 1 } });
  expectSamePose(drawn.get(fixed)!, before);

  const pick = adapterPickSource({ ...adapter, getWorldPose: undefined });
  const candidate = pick.order().find((node) => node.id === fixed)!;
  expectSamePose(pick.poseOf(candidate)!, before);
});

describe('scrollRigidPose', () => {
  it('composes a child where the unscrolled frame puts it moved by minus the offset in the frame axes', () => {
    const frames: RectPose[] = [
      box(20, 30, 80, 40),
      box(20, 30, 80, 40, Math.PI / 3),
      { ...box(20, 30, 80, 40, 0.4), transform: [1.5, 0.2, -0.1, 0.8] },
    ];
    const child = box(5, 7, 12, 9, 0.25);
    const offset = { x: 13, y: -21 };
    for (const f of frames) {
      expectSamePose(
        RIGID_POSE_COMPOSITION.compose(scrollRigidPose(f, offset), child),
        RIGID_POSE_COMPOSITION.compose(f, translateRectPose(child, -offset.x, -offset.y)),
      );
    }
  });
});

describe('the view-side fold', () => {
  it('moves a scrolled container\'s children and leaves the container and the document fold alone', () => {
    const { scene, c, s } = sceneWith();
    scene.scroll.set(c, { x: 0, y: 40 });
    const view = viewOf(scene);
    const doc = docOf(scene);
    const { compose } = scene.composition;
    expectSamePose(composeWorldPose(view, s, compose), box(110, 120, 10, 10, 0));
    expectSamePose(composeWorldPose(doc, s, compose), box(110, 160, 10, 10, 0));
    expect(composeWorldPose(view, c, compose)).toEqual(composeWorldPose(doc, c, compose));
    expectSamePose(composeChildFrame(view, c, compose), box(100, 60, 50, 50, 0));
  });

  it('writes back through the same fold, so a shown pose stores the content position', () => {
    const { scene, c, s } = sceneWith();
    scene.scroll.set(c, { x: 0, y: 40 });
    const view = viewOf(scene);
    const pc = scene.composition;
    const shown = composeWorldPose(view, s, pc.compose);
    expectSamePose(rebaseLocalPose(view, shown, c, pc.compose, pc.decompose), box(10, 60, 10, 10, 0));
  });

  it('scrolls along a turned container\'s axes', () => {
    const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }], composition: RIGID_POSE_COMPOSITION });
    const c = scene.add({ kind: 'group', layer: 'main', data: {}, pose: box(0, 0, 100, 100, Math.PI / 2) });
    const s = scene.add({ kind: 'mark', parent: c, layer: 'main', data: {}, pose: box(45, 45) });
    scene.scroll.set(c, { x: 0, y: 20 });
    // The content moves up its own axis, which a quarter turn points at +x world.
    expectSamePose(composeWorldPose(viewOf(scene), s, scene.composition.compose) as RectPose,
      box(65, 45, 10, 10, Math.PI / 2));
  });

  it('works under a translation-only composition', () => {
    const { scene, c, s } = sceneWith(RECT_POSE_COMPOSITION);
    scene.scroll.set(c, { x: 5, y: 40 });
    expectSamePose(composeWorldPose(viewOf(scene), s, scene.composition.compose) as RectPose,
      box(105, 120));
  });

  it('moves the children with a preview pose edited in place once the edit is committed', () => {
    const { scene, c, s } = sceneWith();
    scene.scroll.set(c, { x: 0, y: 40 });
    const preview = box(100, 100, 50, 50);
    scene.overrides.set(c, { pose: preview });
    const inner = docOf(scene);
    const shown = viewPoseAdapter(scene as never, { ...inner, getPose: (id: string) => (id === c ? preview : inner.getPose(id)) });
    const { compose } = scene.composition;
    expectSamePose(composeWorldPose(shown, s, compose), box(110, 120, 10, 10, 0));
    (preview as { x: number }).x = 130;
    scene.overrides.commit();
    expectSamePose(composeWorldPose(shown, s, compose), box(140, 120, 10, 10, 0));
  });

  it('keeps an adapter\'s prototype methods, and a point class\'s getter coordinates', () => {
    const { scene, c, s } = sceneWith();
    class Point { get x() { return 0; } get y() { return 40; } }
    scene.scroll.set(c, new Point());
    expect(scene.scroll.get(c)).toEqual({ x: 0, y: 40 });
    const inner = docOf(scene);
    class Adapter {
      getPose(id: string) { return inner.getPose(id); }
      getParent(id: string) { return inner.getParent(id); }
    }
    const view = viewPoseAdapter(scene as never, new Adapter() as PoseAdapter<RectPose>);
    expectSamePose(composeWorldPose(view, s, scene.composition.compose), box(110, 120, 10, 10, 0));
  });

  it('calls a class composition\'s scroll on its instance, and keeps each instance\'s frames apart', () => {
    class Scaled {
      readonly factor: number;
      constructor(factor: number) { this.factor = factor; }
      readonly compose = RIGID_POSE_COMPOSITION.compose;
      readonly decompose = RIGID_POSE_COMPOSITION.decompose;
      scaled(offset: { x: number; y: number }) { return { x: offset.x * this.factor, y: offset.y * this.factor }; }
      scroll(frame: RectPose, offset: { x: number; y: number }): RectPose {
        return scrollRigidPose(frame, this.scaled(offset));
      }
    }
    const offset = { x: 0, y: 10 };
    const frame = box(0, 0, 50, 50);
    // One frame and one offset object, read through two instances: a memo kept per method would hand the second the
    // first's frame.
    const read = (factor: number) =>
      scrolledFrames<RectPose>({ scroll: { get: () => offset } as never, composition: new Scaled(factor) as never })!('c', frame);
    const one = read(1);
    const two = read(2);
    expectSamePose(one, scrollRigidPose(frame, { x: 0, y: 10 }));
    expectSamePose(two, scrollRigidPose(frame, { x: 0, y: 20 }));
  });

  it('is absent for a documentOf view, which reads as the document holds it', () => {
    const { scene, c } = sceneWith();
    scene.scroll.set(c, { x: 0, y: 40 });
    expect(scrolledFrames(scene)).toBeDefined();
    expect(scrolledFrames(documentOf(scene))).toBeUndefined();
  });

  it('is never undone, never serialized, and cleared by loadState', () => {
    const { scene, c } = sceneWith();
    const version = scene.getVersion();
    scene.scroll.set(c, { x: 0, y: 40 });
    expect(scene.getVersion()).toBe(version);
    expect(scene.canUndo()).toBe(true); // the adds, not the scroll
    expect(JSON.stringify(scene.toJSON())).not.toContain('scroll');
    scene.loadState(scene.toJSON());
    expect([...scene.scroll.ids()]).toEqual([]);
  });
});

describe('a scrolled container leaving the scene', () => {
  it('takes its offset with it, so a node later added under its id starts unscrolled', () => {
    const { scene, c } = sceneWith();
    scene.scroll.set(c, { x: 0, y: 40 });
    const node = scene.get(c)!;
    scene.remove(c);
    expect([...scene.scroll.ids()]).toEqual([]);
    scene.add({ id: c, kind: node.kind, layer: node.layer, pose: node.pose, data: node.data });
    expect(scene.scroll.get(c)).toBeUndefined();
  });

  it('takes it too when an undo takes the container back out', () => {
    const scene = createScene<Record<string, never>, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const c = scene.add({ kind: 'group', layer: 'main', pose: box(0, 0, 100, 100), data: {} });
    scene.scroll.set(c, { x: 0, y: 40 });
    scene.undo();
    expect([...scene.scroll.ids()]).toEqual([]);
  });
});

it('applies scrolling within the adapter’s child frame', () => {
  const { scene, c } = sceneWith();
  const adapter = {
    ...(scenePoseAdapter(scene) as PoseAdapter<RectPose>),
    childFrame: (_id: string, world: RectPose) => ({ ...world, y: world.y + 5 }),
  };
  const view = viewPoseAdapter(scene, adapter);
  const world = box(100, 150, 10, 10, 0);
  expect(view.childFrame!(c, world).y).toBe(155);
  scene.scroll.set(c, { x: 0, y: 40 });
  expect(view.childFrame!(c, world).y).toBe(115);
});
