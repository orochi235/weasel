import { describe, expect, it } from 'vitest';
import {
  asNodeId, composeWorldPose, createScene, findShapeSilhouette, RECT_POSE_COMPOSITION, scenePoseAdapter, loadScene,
  worldPoseOf, nodeAsShown, type RectPose, type RenderLayer,
} from '@weasel-js/core';
import { ANY_MODS } from '@weasel-js/gestures';
import type { NodeId } from '@weasel-js/routing';
import { transformPoint, boundsOfPath, rectPath } from '@weasel-js/geom';
import { createSymmetry } from './controller';
import { reachFrom } from './frames';
import { editSymmetries, isSymmetryGroup, symmetryCopies, symmetryGroupSpec, symmetryRegistry } from './group';
import { VERTICAL_AXIS } from './kinds';
import { MAX_WALLPAPER_COPIES } from './wallpaper';

function setup() {
  const scene = createScene<unknown, 'main', RectPose>({
    systemLayers: [{ id: 'main' }],
    registry: symmetryRegistry,
  });
  const sym = createSymmetry(scene as never);
  const group = sym.create({ center: { x: 100, y: 0 }, symmetry: { kind: 'mirror', angle: VERTICAL_AXIS } });
  const leaf = scene.add({
    kind: 'mark', layer: 'main', parent: group, id: asNodeId('sq'),
    // Stored in the group's frame, whose origin is its center: (120, 10) in the world.
    pose: { x: 20, y: 10, width: 10, height: 10 }, data: { path: rectPath(0, 0, 10, 10) },
  });
  return { scene, sym, group, leaf };
}

/** Where `id` draws, its stored pose folded through its containers' frames. */
const worldOf = (scene: { composition: { compose: unknown } }, id: NodeId): RectPose & { rotation?: number; transform?: unknown } =>
  composeWorldPose(scenePoseAdapter(scene as never), id, scene.composition.compose as never) as RectPose;

const copiesOf = (scene: ReturnType<typeof setup>['scene'], id: NodeId) => {
  const node = scene.get(id)!;
  return node.kind === 'group' ? node.copiesFromPose?.(node.pose, node as never) ?? [] : [];
};

describe('createSymmetry', () => {
  it('makes the new group the active one, and forgets it once it is gone', () => {
    const { scene, sym, group } = setup();
    expect(sym.active()).toBe(group);
    scene.remove(group);
    expect(sym.active()).toBeNull();
  });

  it('notifies nobody and records nothing for a write that changes nothing', () => {
    const { scene, sym, group, leaf } = setup();
    let calls = 0;
    sym.subscribe(() => { calls++; });
    const steps = scene.history.undoDepth;
    sym.setActive(group);
    sym.update(leaf, { spec: { kind: 'radial', count: 5 } });
    sym.preview(asNodeId('nope'), { center: { x: 5, y: 5 } });
    sym.update(group, { spec: { ...sym.read(group)!.spec } });
    sym.update(group, { center: { ...sym.read(group)!.center } });
    sym.bake(leaf);
    expect(calls).toBe(0);
    expect(scene.history.undoDepth).toBe(steps);
  });

  it('mirrors about the group\'s center', () => {
    const { scene, group } = setup();
    const [m] = copiesOf(scene, group);
    expect(m[0]).toBeCloseTo(-1);
    expect(m[4]).toBeCloseTo(200);
  });

  it('moves the center with one undo step, the children staying put', () => {
    const { scene, sym, group, leaf } = setup();
    sym.update(group, { center: { x: 150, y: 0 } });
    expect(copiesOf(scene, group)[0][4]).toBeCloseTo(300);
    expect(worldOf(scene, leaf).x).toBeCloseTo(120);
    scene.undo();
    expect(copiesOf(scene, group)[0][4]).toBeCloseTo(200);
  });

  it('changes the kind and count with one undo step', () => {
    const { scene, sym, group } = setup();
    sym.update(group, { spec: { kind: 'radial', count: 5 } });
    expect(copiesOf(scene, group)).toHaveLength(4);
    scene.undo();
    expect(copiesOf(scene, group)).toHaveLength(1);
  });

  it('records nothing for a preview', () => {
    const { scene, sym, group } = setup();
    const before = scene.historyEntries().length;
    sym.preview(group, { center: { x: 400, y: 0 } });
    expect(scene.historyEntries()).toHaveLength(before);
    expect(sym.read(group)?.center.x).toBe(400);
    sym.preview(group, null);
  });

  it('round-trips a group through JSON with its registry', () => {
    const { scene, group } = setup();
    const back = loadScene(scene.toJSON(), { registry: symmetryRegistry });
    const node = back.get(group)!;
    expect(node.kind === 'group' && node.copiesFromPose).toBe(symmetryCopies);
    expect(isSymmetryGroup(back as never, group)).toBe(true);
  });
});

describe('the contribution\'s deps', () => {
  it('draws into the active group, and the top of the tree with none', () => {
    const { sym, group } = setup();
    const into = sym.contribution.deps!.insertInto!(() => undefined)!;
    expect(into.get()).toBe(group);
    sym.setActive(null);
    expect(into.get()).toBeNull();
  });

  it('with no group active, draws where the source it displaced says', () => {
    const { sym } = setup();
    sym.setActive(null);
    const into = sym.contribution.deps!.insertInto!(() => ({ get: () => 'entered' }))!;
    expect(into.get()).toBe('entered');
  });

  it('with drawing into the group off, draws where the source it displaced says while the group stays active', () => {
    const { sym, group } = setup();
    expect(sym.drawsInto()).toBe(true);
    sym.setDrawsInto(false);
    expect(sym.active()).toBe(group);
    expect(sym.contribution.deps!.insertInto!(() => ({ get: () => 'entered' }))!.get()).toBe('entered');
    expect(sym.contribution.deps!.insertInto!(() => undefined)!.get()).toBeNull();
    sym.setDrawsInto(true);
    expect(sym.contribution.deps!.insertInto!(() => undefined)!.get()).toBe(group);
  });

  it('answers a path\'s group transforms for anchor edits, whichever group is active', () => {
    const { sym, leaf } = setup();
    sym.setActive(null);
    const dep = sym.contribution.deps!.pathSymmetry!(() => undefined)!;
    expect(dep.transforms(leaf)).toHaveLength(1);
    expect(dep.transforms('nowhere')).toEqual([]);
  });

  it('answers no transforms for a repeat, which no path is its own image under', () => {
    const { sym, group, leaf } = setup();
    sym.update(group, { spec: { kind: 'repeat', count: 4 } });
    expect(sym.contribution.deps!.pathSymmetry!(() => undefined)!.transforms(leaf)).toEqual([]);
  });

  it('answers a wallpaper\'s cell for anchor edits, not its lattice', () => {
    const { sym, group, leaf } = setup();
    sym.update(group, { spec: { kind: 'wallpaper', cell: 'both' } });
    expect(sym.contribution.deps!.pathSymmetry!(() => undefined)!.transforms(leaf)).toHaveLength(3);
  });
});

describe('bake', () => {
  it('replaces the group with a plain one holding the original and a real copy, as one undo step', () => {
    const { scene, sym, group, leaf } = setup();
    const before = scene.historyEntries().length;
    const out = sym.bake(group)!;
    expect(scene.get(group)).toBeUndefined();
    expect(isSymmetryGroup(scene as never, out.group)).toBe(false);
    const kids = scene.childrenOf(out.group);
    expect(kids).toHaveLength(2);
    expect(kids[0]).toBe(leaf);
    expect(worldOf(scene, kids[1]!)).toEqual({ x: 70, y: 10, width: 10, height: 10, transform: [-1, 0, 0, 1] });
    expect(scene.historyEntries()).toHaveLength(before + 1);
    scene.undo();
    expect(isSymmetryGroup(scene as never, group)).toBe(true);
    expect(scene.childrenOf(group)).toEqual([leaf]);
  });

  it('copies a text leaf, mirrored the way the live copy drew it', () => {
    const { scene, sym, group } = setup();
    scene.add({
      kind: 'mark', layer: 'main', parent: group, id: asNodeId('label'),
      pose: { x: -100, y: 0, width: 5, height: 5 }, data: { text: 'hi' },
    });
    const out = sym.bake(group)!;
    expect(out.skipped).toEqual([]);
    const copies = scene.childrenOf(out.group).map((id) => scene.get(id)!).filter((n) => (n.data as { text?: string }).text);
    expect(copies).toHaveLength(2);
    expect(worldOf(scene, copies[1]!.id)).toEqual({ x: 195, y: 0, width: 5, height: 5, transform: [-1, 0, 0, 1] });
  });

  it('mirrors a clipping group\'s clip with it, so the copy still shows its content', () => {
    const { scene, sym, group } = setup();
    const clipped = scene.add({
      kind: 'group', layer: 'main', parent: group, clip: 'outline',
      pose: { x: 10, y: 0, width: 20, height: 20 }, data: { path: rectPath(0, 0, 20, 20) },
    });
    scene.add({
      kind: 'mark', layer: 'main', parent: clipped,
      pose: { x: 5, y: 5, width: 10, height: 10 }, data: { path: rectPath(0, 0, 10, 10) },
    });
    const out = sym.bake(group)!;
    const copy = scene.childrenOf(out.group).map((id) => scene.get(id)!).find((n) => n.kind === 'group' && n.id !== clipped)!;
    expect(copy.clip).toBe('outline');
    const clip = boundsOfPath(findShapeSilhouette(copy as never, worldOf(scene, copy.id))!);
    expect(clip.x).toBeCloseTo(70);
    expect(clip.width).toBeCloseTo(20);
    const kid = worldOf(scene, scene.childrenOf(copy.id)[0]!);
    expect(kid.x).toBeCloseTo(75);
    expect(kid.x + kid.width).toBeLessThanOrEqual(clip.x + clip.width + 1e-9);
  });

  it('copies a mark with its children, and the flags and unit scope each node states', () => {
    const { scene, sym, group } = setup();
    const units = { system: { base: 'mm', units: { mm: 1 } }, scale: 1 };
    const box = scene.add({
      kind: 'mark', layer: 'main', parent: group, units,
      pose: { x: 10, y: 0, width: 20, height: 20 }, data: { path: rectPath(0, 0, 20, 20) },
    });
    scene.add({
      kind: 'mark', layer: 'main', parent: box, pickable: false, hidden: true,
      pose: { x: 5, y: 5, width: 10, height: 10 }, data: { text: 'row' },
    });
    const out = sym.bake(group)!;
    const copy = scene.childrenOf(out.group).map((id) => scene.get(id)!).find((n) => n.id !== box && scene.childrenOf(n.id).length > 0)!;
    expect(copy.units).toEqual(units);
    expect(worldOf(scene, copy.id).x).toBeCloseTo(70);
    const [row] = scene.childrenOf(copy.id).map((id) => scene.get(id)!);
    expect(row).toMatchObject({ pickable: false, hidden: true, data: { text: 'row' } });
    expect(worldOf(scene, row!.id).x).toBeCloseTo(75);
  });

  it('turns a copy through its pose, so a paint laid out in its box turns with it', () => {
    const { scene, sym, group, leaf } = setup();
    sym.update(group, { spec: { kind: 'point' } });
    const out = sym.bake(group)!;
    const copy = scene.get(scene.childrenOf(out.group).find((id) => id !== leaf)!)!;
    const pose = worldOf(scene, copy.id);
    expect(pose.x).toBeCloseTo(70);
    expect(pose.y).toBeCloseTo(-20);
    expect(pose.rotation).toBeCloseTo(Math.PI);
    expect(pose.transform).toBeUndefined();
    expect(copy.data).toBe(scene.get(leaf)!.data);
  });

  it('reports a leaf whose pose is not a box and keeps it', () => {
    const { scene, sym, group } = setup();
    const odd = scene.add({
      kind: 'mark', layer: 'main', parent: group, pose: { cx: 0 } as never, data: {},
    });
    const out = sym.bake(group)!;
    expect(out.skipped).toEqual([odd]);
    expect(scene.childrenOf(out.group)).toContain(odd);
  });
});

describe('in a scene that composes frames', () => {
  function composed() {
    const scene = createScene<unknown, 'main', RectPose>({
      systemLayers: [{ id: 'main' }],
      registry: symmetryRegistry,
      composition: RECT_POSE_COMPOSITION,
    });
    const sym = createSymmetry(scene as never);
    const group = sym.create({ center: { x: 100, y: 0 }, symmetry: { kind: 'mirror', angle: VERTICAL_AXIS } });
    // Stored in the group's frame: (20, 10) from its center is (120, 10) in the world.
    const leaf = scene.add({
      kind: 'mark', layer: 'main', parent: group, id: asNodeId('sq'),
      pose: { x: 20, y: 10, width: 10, height: 10 }, data: { path: rectPath(0, 0, 10, 10) },
    });
    return { scene, sym, group, leaf };
  }

  it('moves the center without moving the children, as one undo step', () => {
    const { scene, sym, group, leaf } = composed();
    sym.update(group, { center: { x: 150, y: 0 } });
    expect(scene.get(leaf)!.pose).toMatchObject({ x: -30, y: 10 });
    expect(copiesOf(scene as never, group)[0][4]).toBeCloseTo(300);
    scene.undo();
    expect(scene.get(leaf)!.pose).toMatchObject({ x: 20, y: 10 });
  });

  it('keeps the children put through a previewed drag of the center', () => {
    const { scene, sym, group, leaf } = composed();
    sym.preview(group, { center: { x: 110, y: 5 } });
    sym.preview(group, { center: { x: 130, y: 0 } });
    expect(worldPoseOf(scene, leaf)).toMatchObject({ x: 120, y: 10 });
    expect(scene.get(leaf)!.pose).toMatchObject({ x: 20, y: 10 });
    sym.preview(group, null);
  });

  it('bakes the original and its copy where they drew', () => {
    const { scene, sym, group, leaf } = composed();
    const out = sym.bake(group)!;
    const [kept, copy] = scene.childrenOf(out.group);
    expect(kept).toBe(leaf);
    expect(scene.get(kept)!.pose).toMatchObject({ x: 120, y: 10 });
    expect(scene.get(copy)!.pose).toMatchObject({ x: 70, y: 10 });
  });
});

describe('a group inside a frame', () => {
  function framed() {
    const scene = createScene<unknown, 'main', RectPose>({
      systemLayers: [{ id: 'main' }],
      registry: symmetryRegistry,
    });
    const frame = scene.add({ kind: 'group', layer: 'main', id: asNodeId('frame'), pose: { x: 200, y: 50, width: 0, height: 0 }, data: {} });
    const sym = createSymmetry(scene as never);
    // Stored in the frame: (260, 50) in the world.
    const group = scene.add(symmetryGroupSpec({
      layer: 'main', parent: frame, center: { x: 60, y: 0 }, symmetry: { kind: 'mirror', angle: VERTICAL_AXIS },
    }) as never) as NodeId;
    sym.setActive(group);
    return { scene, sym, group, frame };
  }

  it('takes and reads its center in the world, and stores it in the frame', () => {
    const { scene, sym, group, frame } = framed();
    expect(sym.read(group)!.center).toEqual({ x: 260, y: 50 });
    expect(scene.get(sym.create({ center: { x: 260, y: 50 }, parent: frame }))!.pose).toMatchObject({ x: 60, y: 0 });
    sym.update(group, { center: { x: 300, y: 50 } });
    expect(scene.get(group)!.pose).toMatchObject({ x: 100, y: 0 });
    expect(sym.read(group)!.center).toEqual({ x: 300, y: 50 });
  });

  it('reads its center where it is shown while a drag previews its frame elsewhere', () => {
    const { scene, sym, group, frame } = framed();
    scene.overrides.set(frame, { pose: { x: 300, y: 80, width: 0, height: 0 } });
    scene.overrides.commit();
    expect(sym.read(group)!.center).toEqual({ x: 360, y: 80 });
  });

  it('keeps an edited path symmetric about the center its copies turn about', () => {
    const { scene, group } = framed();
    const [m] = editSymmetries(scene as never, group);
    expect(transformPoint(m!, 270, 50)).toEqual([250, 50]);
  });

  it('draws its guide\'s center handle at the center', () => {
    const { sym, group } = framed();
    let layer: RenderLayer<unknown> | null = null;
    sym.contribution.attach!({ registerLayer: (l: RenderLayer<unknown>) => { layer = l; return () => {}; }, requestRedraw: () => {} } as never, undefined as never);
    const view = { x: 0, y: 0, scale: { x: 1, y: 1 } };
    expect((layer as RenderLayer<unknown> | null)!.hitTest!(260, 50, undefined, view, { width: 400, height: 400 })?.initialScratch)
      .toEqual({ handle: 'center', group });
  });
});

describe('the guide\'s angle knob', () => {
  const guideOf = (sym: ReturnType<typeof setup>['sym']) => {
    let layer: RenderLayer<unknown> | null = null;
    sym.contribution.attach!({ registerLayer: (l: RenderLayer<unknown>) => { layer = l; return () => {}; }, requestRedraw: () => {} } as never, undefined as never);
    return layer! as RenderLayer<unknown>;
  };
  const VIEW = { x: 0, y: 0, scale: { x: 1, y: 1 } };
  const DIMS = { width: 400, height: 400, dpr: 1 };

  it('sits past the farthest of the group\'s contents along the axis, clear of every shape', () => {
    const { scene, sym, group } = setup();
    scene.add({
      kind: 'mark', layer: 'main', parent: group, id: asNodeId('petal'),
      pose: { x: 0, y: 60, width: 10, height: 10 }, data: { path: rectPath(0, 0, 10, 10) },
    });
    const guide = guideOf(sym);
    // The petal's far corner is hypot(10, 70) from the center at (100, 0).
    const reach = Math.hypot(10, 70);
    expect(guide.hitTest!(100, 64, undefined, VIEW, DIMS)).toBeNull();
    expect(guide.hitTest!(100, reach + 18, undefined, VIEW, DIMS)?.initialScratch).toEqual({ handle: 'angle', group });
  });

  it('measures the contents only for a kind that shows the knob', () => {
    const { scene, sym, group } = setup();
    const walked: string[] = [];
    const childrenOf = scene.childrenOf.bind(scene);
    (scene as { childrenOf: typeof childrenOf }).childrenOf = (id) => { walked.push(id); return childrenOf(id); };
    const guide = guideOf(sym);
    for (const kind of ['repeat', 'wallpaper', 'radial', 'point'] as const) {
      sym.update(group, { spec: { kind } });
      guide.hitTest!(100, 0, undefined, VIEW, DIMS);
      guide.draw(undefined, VIEW, DIMS);
    }
    expect(walked).toEqual([]);
    sym.update(group, { spec: { kind: 'mirror' } });
    guide.hitTest!(100, 0, undefined, VIEW, DIMS);
    expect(walked).toContain(group);
  });

  it('keeps its set distance while the contents are nearer than that', () => {
    const { sym, group } = setup();
    expect(guideOf(sym).hitTest!(100, 64, undefined, VIEW, DIMS)?.initialScratch).toEqual({ handle: 'angle', group });
  });
});

describe('createSymmetry, its handle bindings', () => {
  it('take a press, a click and a drag on a handle under any modifier', () => {
    const { sym } = setup();
    const kinds = sym.contribution.bindings!.map((b) => (b.spec as { kind: string; mods?: unknown }));
    expect(kinds.map((s) => s.kind).sort()).toEqual(['click', 'drag', 'pointerDown']);
    for (const s of kinds) expect(s.mods).toEqual(ANY_MODS);
  });
});

describe('reachFrom', () => {
  it('reaches as far as the copies of a symmetry group nested inside', () => {
    const { scene, sym, group } = setup();
    const inner = sym.create({ center: { x: 100, y: 0 }, parent: group, symmetry: { kind: 'repeat', angle: 0, spacing: 200, count: 4 } });
    scene.add({ kind: 'mark', layer: 'main', parent: inner, pose: { x: 0, y: 0, width: 10, height: 10 }, data: { path: rectPath(0, 0, 10, 10) } });
    const far = Math.max(...copiesOf(scene, inner).map((m) => transformPoint(m, 110, 10)[0]));
    expect(far).toBeGreaterThan(600);
    expect(reachFrom(scene as never, group, { x: 100, y: 0 })).toBeCloseTo(Math.hypot(far - 100, 10));
  });

  it('bounds, without listing, the copies of groups nested past one group\'s worth', () => {
    const { scene, sym, group } = setup();
    const repeat = { kind: 'repeat', angle: 0, spacing: 1, count: MAX_WALLPAPER_COPIES + 1 } as const;
    const outer = sym.create({ center: { x: 100, y: 0 }, parent: group, symmetry: repeat });
    const inner = sym.create({ center: { x: 100, y: 0 }, parent: outer, symmetry: repeat });
    scene.add({ kind: 'mark', layer: 'main', parent: inner, pose: { x: 0, y: 0, width: 10, height: 10 }, data: { path: rectPath(0, 0, 10, 10) } });
    // Both lines of copies run along x, so the farthest corner is the mark's, carried both groups' whole length.
    const exact = Math.hypot(10 + 2 * MAX_WALLPAPER_COPIES, 10);
    const reach = reachFrom(scene as never, group, { x: 100, y: 0 });
    expect(reach).toBeGreaterThanOrEqual(exact);
    expect(reach - exact).toBeLessThan(0.1);
  });
});

describe('createSymmetry, subscribe', () => {
  it('hears an Undo of a change to the active group, and of its making', () => {
    const { scene, sym, group } = setup();
    let calls = 0;
    sym.subscribe(() => { calls++; });
    sym.update(group, { spec: { kind: 'both' } });
    const after = calls;
    expect(after).toBeGreaterThan(0);
    scene.undo();
    expect(calls).toBeGreaterThan(after);
    expect(sym.read(group)!.spec.kind).toBe('mirror');
    const before = calls;
    scene.remove(group);
    expect(calls).toBeGreaterThan(before);
    expect(sym.active()).toBeNull();
  });
});

describe('createSymmetry, under a scrolled container', () => {
  it('writes back the center it reads unchanged, and measures reach in the same reading', () => {
    const scene = createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }], registry: symmetryRegistry });
    const box = scene.add({ kind: 'group', layer: 'main', pose: { x: 0, y: 0, width: 100, height: 100 }, data: {} });
    const sym = createSymmetry(scene as never);
    const group = sym.create({ center: { x: 50, y: 50 }, parent: box });
    scene.scroll.set(box, { x: 0, y: 200 });
    const pose = scene.get(group)!.pose;
    const steps = scene.history.undoDepth;
    sym.update(group, { center: sym.read(group)!.center });
    expect(scene.get(group)!.pose).toEqual(pose);
    expect(scene.history.undoDepth).toBe(steps);
    sym.update(group, { center: { x: sym.read(group)!.center.x + 10, y: sym.read(group)!.center.y } });
    expect(scene.get(group)!.pose).toMatchObject({ x: pose.x + 10, y: pose.y });
    scene.add({ kind: 'mark', layer: 'main', parent: group, pose: { x: 10, y: 0, width: 0, height: 0 }, data: {} });
    expect(reachFrom(scene as never, group, sym.read(group)!.center)).toBeCloseTo(10);
  });
});

describe('createSymmetry, a stored spec', () => {
  it('keeps fields this version does not read through a write', () => {
    const { scene, sym, group } = setup();
    scene.update(group, { data: { symmetry: { ...(scene.get(group)!.data as { symmetry: object }).symmetry, future: 3 } } });
    sym.preview(group, { spec: { angle: 1 } });
    const shown = nodeAsShown(scene.overrides, scene.get(group)!);
    expect(shown.data).toMatchObject({ symmetry: { future: 3, angle: 1 } });
    sym.preview(group, null);
  });
});
