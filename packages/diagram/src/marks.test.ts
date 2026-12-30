import { describe, expect, it } from 'vitest';
import { createScene, findNodeShape, loadScene, RECT_POSE_DESCRIPTOR, RIGID_POSE_COMPOSITION, worldPoses, worldPosesOf, type RectPose } from '@weasel-js/core';
import { withDiagramRegistry } from './edge';
import { dragTo, pagedScene } from './offPage/pagedFixture';
import { diagramScene, type DiagramData } from './fromData';
import { dataKeyReader } from './trait';
import { diagramMarkOf, markShape, registerMarkShape } from './marks';

const DATA: DiagramData = {
  nodes: [{
    id: 'a', lines: [], width: 40, height: 80, at: { x: 100, y: 200 },
    marks: [
      { d: 'M0 0.5 H1', stroke: '#fff' },
      { text: '0.5', at: { u: 0, v: 0.5 }, self: { u: 1, v: 0.5 }, offset: { x: -6, y: 0 } },
    ],
  }],
  edges: [],
};
const specs = diagramScene(DATA, { layout: 'none', font: { fontFamily: 'sans-serif', fontSize: 10 } });
const drawn = specs.find((s) => s.id === ('a/mark:0' as never))!;
const drawnAt = worldPosesOf(specs, RIGID_POSE_COMPOSITION).get('a/mark:0')!;
const text = specs.find((s) => s.id === ('a/mark:1' as never))!;

describe('marks', () => {
  it('makes a drawn mark a child of its node, over the node\'s whole box', () => {
    expect(drawn.parent).toBe('a');
    expect(drawn.pickable).toBe(false);
    expect(drawn.pose).toEqual({ x: 0, y: 0, width: 40, height: 80 });
    expect(drawnAt).toEqual({ x: 100, y: 200, width: 40, height: 80 });
    expect(diagramMarkOf(drawn)).toEqual({ d: 'M0 0.5 H1' });
  });

  it('does not read a mark as a diagram participant', () => {
    expect(dataKeyReader({ id: 'a/mark:0', kind: 'mark', data: drawn.data })).toBeNull();
  });

  it('stretches the unit path over the box it is painted in', () => {
    const [cmd] = markShape().paint(drawn as never, drawnAt as never);
    const path = (cmd as { path: { coords: Float32Array } }).path;
    expect([...path.coords]).toEqual([100, 240, 140, 240]);
  });

  it('paints an \'inherit\' fill and stroke in what it inherits', () => {
    const node = { ...drawn, data: { ...drawn.data, fill: 'inherit', stroke: 'inherit' } };
    const inherited = { fill: { paint: { color: '#0f0' } }, stroke: { paint: { color: '#00f' }, width: 2 } };
    const [cmd] = markShape().paint(node as never, drawnAt as never, { inherited } as never);
    expect(cmd).toMatchObject({ fill: { paint: { color: '#0f0' } }, stroke: { paint: { color: '#00f' }, width: 2 } });
  });

  it('pins a text mark to a point on the node, by a point of its own', () => {
    expect(text.dependsOn).toEqual(['a']);
    expect(text.data?.text).toBe('0.5');
    // Right edge 6 left of the node's left edge, centered on its middle.
    const pose = worldPosesOf(specs, RIGID_POSE_COMPOSITION).get(text.id!)!;
    expect(pose.x + pose.width).toBeCloseTo(94, 6);
    expect(pose.y + pose.height / 2).toBeCloseTo(240, 6);
  });

  it('rejects path data that does not parse where the diagram is built, naming the node and mark', () => {
    const bad = (d: string): DiagramData => ({
      nodes: [{ id: 'gain', lines: [], width: 40, height: 40, marks: [{ text: 'x', at: { u: 0, v: 0 } }, { d }] }],
      edges: [],
    });
    const build = (d: string) => () => diagramScene(bad(d), { layout: 'none', font: { fontFamily: 'sans-serif', fontSize: 10 } });
    expect(build('M0 0 L1 x')).toThrow(/node "gain".*mark 1/);
    expect(build('L1 1')).toThrow(/node "gain".*mark 1/);
    expect(build('M0 0 L1')).toThrow(/node "gain".*mark 1/);
    expect(build('')).toThrow(/node "gain".*mark 1/);
    expect(build('M0 0 L1 1')).not.toThrow();
  });
});

describe('a drawn mark in a scene', () => {
  type Sc = ReturnType<typeof createScene<unknown, 'main', RectPose>>;
  const load = (): Sc => {
    const scene = createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }], registry: withDiagramRegistry() });
    scene.untracked(() => { for (const spec of specs) scene.add(spec as never); });
    return scene;
  };
  const world = (scene: Sc, id: string) => worldPoses(scene)(id as never);
  const resize = (scene: Sc, width: number) => scene.setPose('a' as never, { ...scene.get('a' as never)!.pose, width });

  it('stretches over its node when the node is resized', () => {
    const scene = load();
    resize(scene, 90);
    expect(world(scene, 'a/mark:0')).toEqual(world(scene, 'a'));
    expect(scene.get('a/mark:0' as never)!.parent).toBe('a');
  });

  it('follows a live override, and undo', () => {
    const scene = load();
    scene.overrides.set('a' as never, { pose: { x: 100, y: 200, width: 70, height: 50 } });
    expect(world(scene, 'a/mark:0')).toEqual({ x: 100, y: 200, width: 70, height: 50 });
    scene.overrides.clear('a' as never);
    resize(scene, 90);
    scene.undo();
    expect(world(scene, 'a/mark:0')).toEqual({ x: 100, y: 200, width: 40, height: 80 });
  });

  it('takes its node\'s rotation, at the node\'s box', () => {
    const scene = load();
    scene.setPose('a' as never, { ...scene.get('a' as never)!.pose, width: 90, rotation: 0.5 } as never);
    expect(world(scene, 'a/mark:0')).toEqual(world(scene, 'a'));
  });

  it('stays its node\'s child when the node moves to another page', () => {
    const paged = diagramScene({ nodes: [{ ...DATA.nodes[0]!, at: { x: 20, y: 10 } }], edges: [] }, { layout: 'none', font: { fontFamily: 'sans-serif', fontSize: 10 } });
    const scene = pagedScene(paged);
    dragTo(scene, 'a', 300, 10);
    expect(scene.get('a' as never)!.parent).toBe('p2');
    expect(scene.get('a/mark:0' as never)!.parent).toBe('a');
    expect(worldPoses(scene)('a/mark:0' as never)).toEqual(worldPoses(scene)('a' as never));
  });

  it('keeps following after a save and load', () => {
    const scene = loadScene<unknown, 'main', RectPose>(load().toJSON(), { registry: withDiagramRegistry() });
    resize(scene as Sc, 90);
    expect(world(scene as Sc, 'a/mark:0')).toEqual(world(scene as Sc, 'a'));
  });
});

describe('registerMarkShape', () => {
  const poseDescriptor = { ...RECT_POSE_DESCRIPTOR };

  it('registers one painter for two calls with the same geometry, each disposed on its own', () => {
    const a = registerMarkShape({ poseDescriptor });
    const b = registerMarkShape({ poseDescriptor });
    a();
    expect(findNodeShape(drawn as never)?.id).toBe('diagram:mark');
    b();
  });

  it('registers a painter of its own geometry beside the default one under its own id', () => {
    const base = registerMarkShape();
    const own = registerMarkShape({ id: 'test:mark', poseDescriptor });
    own();
    base();
  });
});

it('turns text marks with their node and inherits its visibility', () => {
  const scene = createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }], registry: withDiagramRegistry() });
  for (const spec of specs) scene.add(spec as never);
  const mark = 'a/mark:1' as never;
  const id = 'a' as never;
  const world = worldPoses(scene);
  const before = world(mark);
  scene.setPose(id, { ...scene.get(id)!.pose, rotation: Math.PI });
  const after = world(mark);
  expect(after.x + after.width / 2).toBeCloseTo(240 - before.x - before.width / 2);
  expect(Math.abs(after.rotation ?? 0)).toBeCloseTo(Math.PI);
  scene.setHidden(id, true);
  expect(scene.isHidden(mark)).toBe(true);
  scene.setHidden(id, false);
  expect(scene.isHidden(mark)).toBe(false);
  scene.setPose(id, { ...scene.get(id)!.pose, width: 90 });
  expect(world(mark).x).toBeCloseTo(after.x + 50);
  const loaded = loadScene<unknown, 'main', RectPose>(scene.toJSON(), { registry: withDiagramRegistry() });
  expect(loaded.get(mark)!.parent).toBe(id);
  expect(worldPoses(loaded)(mark)).toEqual(world(mark));
});
