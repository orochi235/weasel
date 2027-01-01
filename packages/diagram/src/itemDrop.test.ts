import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import {
  createScene, scenePoseFrame, targetTransformOf, type CanDropIntoDep, type SnapMods, type RectPose,
} from '@weasel-js/core';
import { overlaysOf, type InvocationCtx, type OngoingHandle } from '@weasel-js/routing';
import { localToWorld } from '@weasel-js/core/engine';
import { clusterReorderSlots } from './clusterReorder';
import { withDiagramRegistry } from './edge';
import { diagramScene, type DiagramData, type DiagramSceneData } from './fromData';
import { createItemDropAction, DIAGRAM_ITEM_CARRY, type ItemDrop } from './itemDrop';
import { sceneParticipants } from './portLayer';
import { registerDiagramShape } from './shape';
import { CONTAINER_STENCILS } from './stencils/containers';
import { FLOWCHART_STENCILS } from './stencils/flowchart';
import { stencilDropAt, stencilDropParentAt } from './stencilTool';
import type { AnyScene } from '@weasel-js/core';

let unregister = () => {};
beforeAll(() => { unregister = registerDiagramShape(); });
afterAll(() => unregister());

const node = (id: string, x: number, y: number) => ({ id, lines: [id], width: 60, height: 40, at: { x, y }, pinned: true });

/** `row` reorders its three members along x; `bag` holds `b1` and does not reorder; `free` stands outside both. */
/** `stack` holds a tall member and a short one beside it, lower down; `grid` holds two rows of two. Neither reorders. */
const DATA: DiagramData = {
  nodes: [node('r1', 60, 140), node('r2', 160, 140), node('r3', 260, 140), node('b1', 460, 140), node('free', 60, 400), { ...node('dia', 60, 600), outline: 'diamond' },
    { ...node('tall', 1010, 40), height: 100 }, { ...node('short', 1110, 80), height: 20 },
    node('g1', 1410, 40), node('g2', 1510, 40), node('g3', 1410, 120), node('g4', 1510, 120)],
  edges: [],
  containers: [
    { id: 'row', role: 'container', label: 'Row', members: ['r1', 'r2', 'r3'], reorder: 'x', box: { x: 40, y: 100, width: 320, height: 100 }, pinned: true },
    { id: 'bag', role: 'container', label: 'Bag', members: ['b1'], box: { x: 440, y: 100, width: 200, height: 160 }, pinned: true },
    { id: 'stack', role: 'container', label: 'Stack', members: ['tall', 'short'], box: { x: 1000, y: 0, width: 300, height: 200 }, pinned: true },
    { id: 'grid', role: 'container', label: 'Grid', members: ['g1', 'g2', 'g3', 'g4'], box: { x: 1400, y: 0, width: 300, height: 200 }, pinned: true },
  ],
};

function setup(opts: Partial<Parameters<typeof createItemDropAction>[0]> = {}, canDropInto?: CanDropIntoDep) {
  const scene = createScene<DiagramSceneData, 'main', RectPose>({ systemLayers: [{ id: 'main' }], registry: withDiagramRegistry() });
  for (const spec of diagramScene(DATA, { layout: 'none' })) scene.add(spec as never);
  const report = vi.fn<(drop: ItemDrop, deps: unknown, mods: SnapMods) => void>();
  const action = createItemDropAction({ participants: sceneParticipants<RectPose>(scene as never), report, ...opts });
  const ctxAt = (x: number, y: number, ctrl = false) => ({
    world: { x, y }, screen: { x, y }, modifiers: { alt: false, shift: false, meta: false, ctrl },
    deps: { scene, canDropInto }, carry: { type: DIAGRAM_ITEM_CARRY, value: { kind: 'blur' } },
  }) as unknown as InvocationCtx;
  const invoker = action.invoker!;
  if (invoker.timing !== 'ongoing') throw new Error('expected an ongoing invoker');
  const carry = (x: number, y: number): OngoingHandle => invoker.start(ctxAt(x, y));
  return { scene, report, carry, ctxAt };
}

describe('the item drop', () => {
  it("outlines a target shape along its outline, and a container along its box", () => {
    const { carry, ctxAt } = setup();
    const targetRun = (x: number, y: number) => {
      const handle = carry(0, 0);
      handle.onMove!(ctxAt(x, y));
      const run = overlaysOf(handle).find((o) => o.kind === 'polyline' && o.role === 'target');
      return run?.kind === 'polyline' ? run.points : [];
    };
    // A box's run has a vertex on each corner of its bounds; a diamond's has none.
    const diamond = targetRun(90, 620);
    const xs = diamond.map((p) => p.x), ys = diamond.map((p) => p.y);
    const atCorner = (p: { x: number; y: number }) =>
      (p.x === Math.min(...xs) || p.x === Math.max(...xs)) && (p.y === Math.min(...ys) || p.y === Math.max(...ys));
    expect(diamond.length).toBeGreaterThan(3);
    expect(diamond.some(atCorner)).toBe(false);
    expect(diamond[0]).toEqual(diamond[diamond.length - 1]);
    expect(targetRun(600, 230)).toContainEqual({ x: 440, y: 100 });
  });

  it('reports a drop between two members of a reorderable container at their gap', () => {
    const { report, carry, ctxAt } = setup();
    const handle = carry(0, 0);
    handle.onMove!(ctxAt(240, 160));
    const bar = overlaysOf(handle).find((o) => o.kind === 'polyline' && o.role === 'insert');
    expect(bar).toBeDefined();
    handle.onEnd!(ctxAt(240, 160), 'commit');
    expect(report).toHaveBeenCalledWith({ item: { kind: 'blur' }, target: 'row', container: 'row', index: 2, at: { x: 240, y: 160 } }, expect.anything(), { suspend: false, constrain: false });
  });

  it('reports a drop on a member as that node, in its container, at the place the pointer is', () => {
    const { report, carry, ctxAt } = setup();
    const handle = carry(170, 160);
    handle.onEnd!(ctxAt(170, 160), 'commit');
    expect(report).toHaveBeenCalledWith({ item: { kind: 'blur' }, target: 'r2', container: 'row', index: 1, at: { x: 170, y: 160 } }, expect.anything(), { suspend: false, constrain: false });
  });

  it('places a drop in a container that does not reorder by where it is, and one on bare canvas at none', () => {
    const { report, carry, ctxAt } = setup();
    carry(0, 0).onEnd!(ctxAt(600, 230), 'commit');
    carry(0, 0).onEnd!(ctxAt(800, 600), 'commit');
    expect(report.mock.calls.map(([d]) => [d.target, d.container, d.index])).toEqual([['bag', 'bag', 1], [null, null, null]]);
  });

  it('places a drop in reading order after every member it is past, a tall one beside a short one included', () => {
    const { report, carry, ctxAt } = setup();
    // Beside the tall member's lower half, below the short one: past both in reading order.
    carry(0, 0).onEnd!(ctxAt(1020, 120), 'commit');
    // Between two members of one row, and at the end of the first of two rows.
    carry(0, 0).onEnd!(ctxAt(1490, 60), 'commit');
    carry(0, 0).onEnd!(ctxAt(1590, 60), 'commit');
    expect(report.mock.calls.map(([d]) => [d.container, d.index])).toEqual([['stack', 2], ['grid', 1], ['grid', 2]]);
  });

  it('reports a drop on a container\'s header as that container, held by the level around it', () => {
    const { report, carry, ctxAt } = setup();
    carry(0, 0).onEnd!(ctxAt(600, 103), 'commit');
    expect(report.mock.calls.map(([d]) => [d.target, d.container, d.index])).toEqual([['bag', null, null]]);
  });

  it('says why at the pointer when the host refuses a drop on bare canvas', () => {
    const canDrop = (_item: unknown, t: { target: string | null }) => (t.target === null ? { refuse: 'Drop inside a container' } : true);
    const { report, carry, ctxAt } = setup({ canDrop });
    const handle = carry(0, 0);
    handle.onMove!(ctxAt(800, 600));
    expect(overlaysOf(handle)).toEqual([{ kind: 'reason', at: { x: 800, y: 600 }, text: 'Drop inside a container' }]);
    handle.onEnd!(ctxAt(800, 600), 'commit');
    expect(report).not.toHaveBeenCalled();
  });

  it('draws a target the host refuses as refused with its reason, and reports nothing on release there', () => {
    const canDrop = vi.fn((_item: unknown, t: { container: string | null }) => (t.container === 'bag' ? { refuse: 'Bag is sealed' } : true));
    const { report, carry, ctxAt } = setup({ canDrop });
    const handle = carry(0, 0);
    handle.onMove!(ctxAt(600, 230));
    const overlays = overlaysOf(handle);
    expect(overlays).toContainEqual({ kind: 'reason', at: { x: 600, y: 230 }, text: 'Bag is sealed' });
    expect(overlays.some((o) => o.kind === 'polyline' && o.role === 'refused')).toBe(true);
    handle.onEnd!(ctxAt(600, 230), 'commit');
    expect(report).not.toHaveBeenCalled();
    expect(canDrop).toHaveBeenCalledWith({ kind: 'blur' }, expect.objectContaining({ target: 'bag', container: 'bag', index: 1 }));
  });

  it('asks again where the pointer moves within one place, so a refused point is refused', () => {
    const canDrop = vi.fn((_item: unknown, t: { at: { x: number } }) => (t.at.x < 600 ? true : { refuse: 'Not here' }));
    const { report, carry, ctxAt } = setup({ canDrop });
    const handle = carry(0, 0);
    handle.onMove!(ctxAt(590, 230));
    handle.onMove!(ctxAt(610, 230));
    expect(overlaysOf(handle)).toContainEqual({ kind: 'reason', at: { x: 610, y: 230 }, text: 'Not here' });
    handle.onEnd!(ctxAt(610, 230), 'commit');
    expect(report).not.toHaveBeenCalled();
  });

  it('asks for the deps named in requires, and hands report the ones the carry came over with', () => {
    const { report, ctxAt } = setup();
    const action = createItemDropAction({ participants: (() => []) as never, report, requires: ['insert', 'scene'] });
    expect(action.requires).toEqual(['scene', 'canDropInto', 'insert']);
    const invoker = action.invoker!;
    if (invoker.timing !== 'ongoing') throw new Error('expected an ongoing invoker');
    const start = ctxAt(0, 0);
    // The dispatcher hands onEnd an empty deps bag.
    invoker.start(start).onEnd!({ ...ctxAt(800, 600), deps: {} } as never, 'commit');
    expect(report.mock.calls[0]![1]).toBe(start.deps);
  });

  it.each([
    [true, true, true],
    [false, true, true],
    [true, true, false],
  ])('reads snapping modifiers on release (%s, %s, %s)', (press, move, release) => {
    const { report, ctxAt } = setup();
    const action = createItemDropAction({ participants: () => [], report });
    const invoker = action.invoker!;
    if (invoker.timing !== 'ongoing') throw new Error('expected an ongoing invoker');
    const handle = invoker.start(ctxAt(0, 0, press));
    handle.onMove!(ctxAt(700, 600, move));
    handle.onEnd!(ctxAt(800, 600, release), 'commit');
    expect(report.mock.calls[0]![2]).toEqual({ suspend: release, constrain: false });
  });

  it('reports nothing for a carry that leaves the canvas', () => {
    const { report, carry, ctxAt } = setup();
    carry(0, 0).onEnd!(ctxAt(240, 160), 'cancel');
    expect(report).not.toHaveBeenCalled();
  });
});

describe('the item drop over a container that refuses a new node with a reason', () => {
  const full: CanDropIntoDep = (parent) => (parent === 'bag' ? { refuse: 'Bag is full' } : true);
  const shape = FLOWCHART_STENCILS[0]!;

  it.each([
    ['placed by the diagram', {}],
    ['placed by the host', { landing: (_item: unknown, at: { x: number; y: number }, deps: { scene?: unknown }) => stencilDropAt(deps.scene as AnyScene, shape, at, full) }],
  ])('draws it refused and drops nothing, %s', (_name, opts) => {
    const { report, carry, ctxAt } = setup(opts, full);
    const handle = carry(0, 0);
    handle.onMove!(ctxAt(600, 230));
    const overlays = overlaysOf(handle);
    expect(overlays.some((o) => o.kind === 'polyline' && o.role === 'refused')).toBe(true);
    expect(overlays.find((o) => o.kind === 'reason')).toMatchObject({ text: 'Bag is full' });
    handle.onEnd!(ctxAt(600, 230), 'commit');
    expect(report).not.toHaveBeenCalled();
  });
});

describe('the item drop of an item the host places by its own rule', () => {
  const pool = CONTAINER_STENCILS.find((s) => s.role === 'pool')!;
  const shape = FLOWCHART_STENCILS[0]!;
  const landingOf = (stencil: typeof pool | typeof shape) =>
    (_item: unknown, at: { x: number; y: number }, deps: { scene?: unknown }) => stencilDropParentAt(deps.scene as AnyScene, stencil, at);
  const over = (stencil: typeof pool | typeof shape, x: number, y: number) => {
    const { report, carry, ctxAt } = setup({ landing: landingOf(stencil) });
    const handle = carry(0, 0);
    handle.onMove!(ctxAt(x, y));
    const overlays = overlaysOf(handle);
    handle.onEnd!(ctxAt(x, y), 'commit');
    const drop = report.mock.calls[0]![0];
    return { overlays, drop: [drop.target, drop.container, drop.index] };
  };

  it('outlines nothing for a pool over a container, which it lands beside at the top level', () => {
    const { overlays, drop } = over(pool, 600, 230);
    expect(overlays).toEqual([]);
    expect(drop).toEqual([null, null, null]);
  });

  it('outlines the container a shape over its body joins', () => {
    const { overlays, drop } = over(shape, 600, 230);
    expect(overlays.some((o) => o.kind === 'polyline' && o.role === 'target' && o.points.some((p) => p.x === 440 && p.y === 100))).toBe(true);
    expect(drop).toEqual(['bag', 'bag', null]);
  });

  it('outlines nothing for a shape over a shape at the top level, which it lands on and not in', () => {
    const { overlays, drop } = over(shape, 90, 420);
    expect(overlays).toEqual([]);
    expect(drop).toEqual([null, null, null]);
  });

  it('draws no insertion bar in a container that reorders, since the item lands at the pointer', () => {
    const { overlays, drop } = over(shape, 240, 160);
    expect(overlays.some((o) => o.kind === 'polyline' && o.role === 'insert')).toBe(false);
    expect(drop).toEqual(['row', 'row', null]);
  });
});

it('uses the view admission rule for both preview and release', () => {
  const { report, carry, ctxAt } = setup({}, (parent) => parent !== 'row');
  const handle = carry(240, 160);
  expect(overlaysOf(handle).some((o) => o.kind === 'polyline' && o.role === 'insert')).toBe(false);
  handle.onEnd!(ctxAt(240, 160), 'commit');
  expect(report.mock.calls[0]?.[0]).toMatchObject({ target: 'row', container: null, index: null });
});

it.each([
  ['locked', (scene: ReturnType<typeof setup>['scene']) => scene.setLocked('row' as never, true)],
  ['removed', (scene: ReturnType<typeof setup>['scene']) => scene.remove('row' as never)],
  ['moved', (scene: ReturnType<typeof setup>['scene']) => scene.setPose('row' as never, { x: 40, y: 900, width: 320, height: 100 })],
] as const)('refreshes a stationary preview when its container is %s', (_change, change) => {
  const canDrop = vi.fn((_item: unknown, drop: { container: string | null }) =>
    drop.container === null ? { refuse: 'No holder' } : true);
  const { scene, report, carry, ctxAt } = setup({ canDrop });
  const handle = carry(240, 160);
  expect(overlaysOf(handle).some((o) => o.kind === 'polyline' && o.role === 'insert')).toBe(true);
  overlaysOf(handle);
  expect(canDrop).toHaveBeenCalledTimes(1);
  change(scene);
  expect(overlaysOf(handle)).toContainEqual({ kind: 'reason', at: { x: 240, y: 160 }, text: 'No holder' });
  handle.onEnd!(ctxAt(240, 160), 'commit');
  expect(report).not.toHaveBeenCalled();
});

it('picks the visible extent of a sheared shape', () => {
  const { scene, report, carry, ctxAt } = setup();
  scene.setPose('free' as never, { x: 60, y: 400, width: 60, height: 40, transform: [1, 0, 2, 1] });
  carry(140, 435).onEnd!(ctxAt(140, 435), 'commit');
  expect(report.mock.calls[0]?.[0]).toMatchObject({ target: 'free', container: null });
});

it('reports a locked shape to the host', () => {
  const { scene, report, carry, ctxAt } = setup();
  scene.setLocked('free' as never, true);
  carry(90, 420).onEnd!(ctxAt(90, 420), 'commit');
  expect(report.mock.calls[0]?.[0]).toMatchObject({ target: 'free', container: null });
});

it('picks a lane header without proposing the lane as its holder', () => {
  const { scene, report, carry, ctxAt } = setup();
  const data: DiagramData = { nodes: [], edges: [], containers: [
    { id: 'pool', role: 'pool', axis: 'y', pinned: true, box: { x: 0, y: 0, width: 400, height: 250 }, lanes: [{ id: 'lane', label: 'Lane' }] },
  ] };
  for (const spec of diagramScene(data, { layout: 'none' })) scene.add(spec as never);
  const lane = scenePoseFrame(scene).world('lane' as never) as RectPose;
  const x = lane.x + 2, y = lane.y + 2;
  carry(x, y).onEnd!(ctxAt(x, y), 'commit');
  expect(report.mock.calls[0]?.[0]).toMatchObject({ target: 'lane', container: null });
});

it.each([
  { rotation: Math.PI / 2 },
  { rotation: Math.PI },
  { transform: [1, 0, 1, 1] as const },
])('places and outlines a drop in the container frame %#', (pose) => {
  const { scene, report, carry, ctxAt } = setup();
  scene.setPose('row' as never, { ...scene.get('row' as never)!.pose, ...pose });
  const box = scenePoseFrame(scene).world('row' as never) as RectPose;
  const xf = targetTransformOf(box);
  const at = localToWorld(xf, 52, 168);
  const deps = { scene, nodeAtPoint: () => 'r1' } as unknown as InvocationCtx['deps'];
  expect(clusterReorderSlots(deps, at)?.items.map((item) => item.id)).toEqual(['r1', 'r2', 'r3']);
  const handle = carry(at.x, at.y);
  const marks = overlaysOf(handle);
  const outline = marks.find((o) => o.kind === 'polyline' && o.role === 'target');
  expect(outline).toMatchObject({ points: expect.arrayContaining([localToWorld(xf, 40, 100)]) });
  const bar = marks.find((o) => o.kind === 'polyline' && o.role === 'insert');
  expect(bar?.kind).toBe('polyline');
  if (bar?.kind !== 'polyline') throw new Error('expected insertion bar');
  const expected = localToWorld(xf, 40, 140);
  expect(bar.points[0]?.x).toBeCloseTo(expected.x);
  expect(bar.points[0]?.y).toBeCloseTo(expected.y);
  handle.onEnd!(ctxAt(at.x, at.y), 'commit');
  expect(report.mock.calls[0]?.[0]).toMatchObject({ container: 'row', index: 0 });
});
