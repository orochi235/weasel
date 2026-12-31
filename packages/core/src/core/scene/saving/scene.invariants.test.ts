import { runInNewContext } from 'node:vm';
import { expect, it, vi } from 'vitest';
import { createScene, loadScene } from '../scene';
import { savedNodeKind } from './serialization';
import { assertSnapshotShape } from './snapshotShape';
import { createEditingSession } from '../sessions/editingSession';
import { scrolledFrames } from '../layout/scrollOffsets';
import { reconcileSpecs } from '../hierarchy/reconcileSpecs';
import { asNodeId, type RectPose } from '../types';

const pose: RectPose = { x: 0, y: 0, width: 10, height: 10 };
const layer = 'main' as const;
const spec = { kind: 'group' as const, pose, layer, data: {} };
const make = () => createScene({ systemLayers: [{ id: layer }] });

it('keeps the last user layer in a loaded scene', () => {
  const scene = loadScene({ version: 3, systemLayers: [{ id: layer, kind: 'user' }], nodes: [] });
  expect(() => scene.removeLayer(layer)).toThrow(/last layer/);
});
it('refuses an empty layer stack when loading a new or existing scene', () => {
  const scene = make();
  const empty = { ...scene.toJSON(), systemLayers: [] };
  expect(() => loadScene(empty)).toThrow(/at least one layer/);
  expect(() => scene.loadState(empty)).toThrow(/at least one layer/);
  expect(scene.toJSON().systemLayers).toEqual([{ id: layer }]);
});

it.each(['batch', 'redo'] as const)('clears removed view state before a subscriber reuses an id during %s', (mode) => {
  const scene = make();
  const id = scene.add(spec);
  if (mode === 'redo') {
    scene.remove(id);
    scene.undo();
  }
  scene.scroll.set(id, { x: 1, y: 0 });
  const heard: unknown[] = [];
  scene.subscribe(() => {
    if (scene.get(id)) return;
    scene.add({ ...spec, id });
    heard.push(scene.scroll.get(id));
    scene.scroll.set(id, { x: 2, y: 0 });
  });
  if (mode === 'batch') scene.batch('remove', () => scene.remove(id));
  else scene.redo();
  expect(heard).toEqual([undefined]);
  expect(scene.scroll.get(id)).toEqual({ x: 2, y: 0 });
});

it('refuses to scroll a group that derives its frame from its children', () => {
  const scene = make();
  const id = scene.add({ ...spec, derivePose: () => pose });
  scene.scroll.set(id, { x: 1, y: 0 });
  scene.setDependsOn(id, 'children');
  expect(() => scene.scroll.set(id, { x: 2, y: 0 })).toThrow(/does not define a frame/);
  expect(scene.scroll.get(id)).toBeUndefined();
  expect([...scene.scroll.ids()]).toEqual([]);
  scene.undo();
  expect(scene.scroll.get(id)).toEqual({ x: 1, y: 0 });
});
it('coalesces repeated scroll, preview, and session selection notices', () => {
  const scene = make();
  const id = scene.add(spec);
  const session = createEditingSession(scene);
  const notices = [vi.fn(), vi.fn(), vi.fn()] as const;
  scene.scroll.subscribe(notices[0]);
  scene.overrides.subscribe(notices[1]);
  session.subscribe(notices[2]);
  scene.batch('view changes', () => {
    scene.scroll.set(id, { x: 1, y: 0 });
    scene.scroll.set(id, { x: 2, y: 0 });
    scene.overrides.set(id, { alpha: 0.5 });
    scene.overrides.set(id, { alpha: 0.7 });
    session.setSelection([id]);
    session.setSelection([]);
  });
  for (const heard of notices) expect(heard).toHaveBeenCalledTimes(1);
});
it.each([0, 0.25])('drops tilt introduced by localizing a legacy page saved at %s radians', (rotation) => {
  const nodes = [
    { ...spec, id: 'outer', pose: { ...pose, rotation: 0.5 } },
    { ...spec, id: 'page', parent: 'outer', page: {}, pose: { ...pose, rotation } },
    { ...spec, id: 'child', parent: 'page', pose: { ...pose, x: 2 } },
  ];
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  try {
    const scene = loadScene({ version: 2, systemLayers: [{ id: layer }], nodes });
    expect(scene.get(asNodeId('page'))?.pose.rotation ?? 0).toBe(0);
    expect(scene.get(asNodeId('child'))?.pose.x).toBe(2);
    expect(warn).toHaveBeenCalledTimes(1);
  } finally {
    warn.mockRestore();
  }
});
it('reads the kind of a node from a current snapshot', () => {
  const scene = make();
  scene.add({ ...spec, kind: 'mark' });
  const { version, nodes } = scene.toJSON();
  expect(savedNodeKind(version, nodes[0]!)).toBe('mark');
});
it('invalidates a removed container’s child list', () => {
  const scene = make();
  const id = scene.add(spec);
  scene.add({ ...spec, parent: id });
  const before = scene.childrenVersion(id);
  scene.remove(id);
  expect(scene.childrenVersion(id)).not.toBe(before);
});
it('memoizes multiple offsets for one shared frame', () => {
  const scene = make();
  const left = scene.add(spec);
  const right = scene.add(spec);
  scene.scroll.set(left, { x: 1, y: 0 });
  scene.scroll.set(right, { x: 2, y: 0 });
  const frame = scrolledFrames(scene)!;
  const first = frame(left, pose);
  frame(right, pose);
  expect(frame(left, pose)).toBe(first);
});
it('detaches node data from a foreign realm', () => {
  const saved = { version: 3 as const, systemLayers: [{ id: layer }], nodes: [{ ...spec, id: 'group', data: { x: 1 } }] };
  const foreign = runInNewContext('JSON.parse(json)', { json: JSON.stringify(saved) }) as typeof saved;
  const scene = loadScene(foreign);
  foreign.nodes[0]!.data.x = 2;
  expect(scene.toJSON().nodes[0]!.data.x).toBe(1);
});
it('rejects a saved name on an implicit system layer', () => {
  expect(() => assertSnapshotShape({ version: 3, systemLayers: [{ id: layer, name: 'Main' }], nodes: [] })).toThrow();
});
it('reconciles pickability declared with a getter', () => {
  class Spec {
    readonly id = asNodeId('group');
    readonly kind = spec.kind;
    readonly layer = layer;
    readonly pose = pose;
    readonly data = {};
    constructor(private readonly picks: boolean) {}
    get pickable() { return this.picks; }
  }
  const scene = make();
  const before = new Spec(true);
  scene.add(before);
  reconcileSpecs(scene, [before], [new Spec(false)]);
  expect(scene.get(before.id)!.pickable).toBe(false);
});

it('clears view state when a node is replaced in the same batch', () => {
  const scene = make();
  const id = scene.add(spec);
  const session = createEditingSession(scene);
  session.scroll.set(id, { x: 1, y: 0 });
  session.overrides.set(id, { alpha: 0.5 });
  scene.batch('replace', () => {
    scene.remove(id);
    scene.add({ ...spec, id });
  });
  expect(session.scroll.get(id)).toBeUndefined();
  expect(session.overrides.read(id)).toBeUndefined();
});

it('preserves view state when a removal rolls back', () => {
  const scene = make();
  const id = scene.add(spec);
  scene.scroll.set(id, { x: 1, y: 0 });
  expect(() => scene.batch('refused', () => {
    scene.remove(id);
    throw new Error('refused');
  })).toThrow('refused');
  expect(scene.get(id)).toBeDefined();
  expect(scene.scroll.get(id)).toEqual({ x: 1, y: 0 });
});

it('does not apply stale pose writes on retry after a failed redo', () => {
  const scene = make();
  let fail = false;
  scene.registerOp('app:refuse', {
    apply: () => { if (fail) throw new Error('refused'); },
    revert: () => {},
  });
  const id = scene.add(spec);
  scene.batch('pose and custom edit', () => {
    scene.setPose(id, { ...pose, x: 5 });
    scene.recordOp({ kind: 'app:refuse', payload: null });
  });
  scene.untracked(() => scene.remove(id));
  scene.undo();
  scene.untracked(() => scene.add({ ...spec, id }));
  fail = true;
  expect(() => scene.redo()).toThrow('refused');
  fail = false;
  scene.redo();
  expect(scene.get(id)?.pose.x).toBe(0);
});

it('skips a page redo that would give a rotated node page metadata', () => {
  const scene = make();
  const id = scene.add(spec);
  scene.setPage(id, {});
  scene.undo();
  scene.untracked(() => scene.setPose(id, { ...pose, rotation: 0.5 }));
  scene.redo();
  expect(scene.get(id)?.page).toBeUndefined();
});

it('skips a pose undo that would rotate a page run', () => {
  const scene = make();
  const id = scene.add({ ...spec, pose: { ...pose, rotation: 0.5 } });
  scene.setPose(id, pose);
  scene.untracked(() => scene.setPageRun(id, {}));
  scene.undo();
  expect(scene.get(id)?.pose).toEqual(pose);
});

it('refuses a peer move from a divergent source parent', () => {
  const scene = make();
  const fromParent = scene.add(spec);
  const toParent = scene.add(spec);
  const liveParent = scene.add(spec);
  const id = scene.add({ ...spec, parent: liveParent });
  expect(() => scene.replay([
    { name: 'kit:move', args: { id, fromParent, toParent, fromIndex: 0, toIndex: 0 } },
  ])).toThrow(/no longer under/);
  expect(scene.get(id)?.parent).toBe(liveParent);
});

it('does not apply stale pose writes on retry after a failed undo', () => {
  const scene = make();
  let fail = false;
  scene.registerOp('app:refuse', {
    apply: () => {},
    revert: () => { if (fail) throw new Error('refused'); },
  });
  const id = scene.add(spec);
  scene.batch('custom edit and pose', () => {
    scene.recordOp({ kind: 'app:refuse', payload: null });
    scene.setPose(id, { ...pose, x: 5 });
  });
  scene.undo();
  scene.untracked(() => scene.remove(id));
  scene.redo();
  scene.untracked(() => scene.add({ ...spec, id, pose: { ...pose, x: 10 } }));
  fail = true;
  expect(() => scene.undo()).toThrow('refused');
  fail = false;
  scene.undo();
  expect(scene.get(id)?.pose.x).toBe(10);
});

it.each(['kit:setPose', 'kit:setPage', 'kit:setPageRun'] as const)(
  'refuses peer replay of %s in whichever direction would tilt page structure',
  (name) => {
    const tilted = { ...pose, rotation: 0.5 };
    for (const forward of [true, false]) {
      const scene = make();
      const id = name === 'kit:setPose'
        ? scene.add({ ...spec, page: {} })
        : scene.add({ ...spec, pose: tilted });
      const value = name === 'kit:setPose' ? tilted : {};
      const previous = name === 'kit:setPose' ? pose : undefined;
      const before = scene.toJSON();
      expect(() => scene.replay([{
        name: forward ? name : `revert:${name}`,
        args: { id, from: forward ? previous : value, to: forward ? value : previous },
      }])).toThrow(/upright/);
      expect(scene.toJSON()).toEqual(before);
    }
  },
);
