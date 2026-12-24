/**
 * A drag whose roots land in different ways at once — a layout exit, a page crossing, a reparent-on-drop, a node
 * following others — puts each where it would go alone, and writes each once.
 */
import { describe, expect, it } from 'vitest';
import type { BindingOptions, InvocationCtx } from '@weasel-js/routing';
import { asNodeId, type AddNodeSpec, type NodeId, type RectPose } from '@weasel-js/core';
import { PATH_GEOMETRY_PROJECTION, type DropVerdict, type LayoutStrategy } from '@weasel-js/core/engine';
import { PAGE_AForTests as PAGE_A, PAGE_BForTests as PAGE_B, ON_PAGEForTests as ON_PAGE, pagedSceneForTests as pagedScene } from '@weasel-js/core/test-seams';
import { boundsOfPath, rectPath, type Path } from '@weasel-js/geom';
import { moveAction } from './action';

const [G, L, N, P, Q, W, H, D] = ['g', 'l', 'n', 'p', 'q', 'w', 'h', 'd'].map(asNodeId) as [NodeId, NodeId, NodeId, NodeId, NodeId, NodeId, NodeId, NodeId];
const stack = { childPoses: () => new Map() } as unknown as LayoutStrategy<unknown>;

type Scene = ReturnType<typeof pagedScene>['scene'];
type Spec = AddNodeSpec<object, 'paper' | 'ink', RectPose>;
const rect = (id: NodeId, parent: NodeId | null, x: number, more: Partial<Spec> = {}): Spec => ({
  id, kind: 'mark', layer: 'ink', ...(parent ? { parent } : {}), pose: { x, y: 10, width: 20, height: 10 }, data: {}, ...more,
});
const group = (id: NodeId, parent: NodeId, x: number, width = 40): Spec =>
  rect(id, parent, x, { kind: 'group', pose: { x, y: 0, width, height: 40 } });
const wire = (id: NodeId, parent: NodeId, dependsOn: NodeId[], more: Partial<Spec> = {}): Spec =>
  rect(id, parent, 0, { dependsOn, derivePath: () => null, ...more });

/** Drag `ids` from `from` by `dx`: page `a` spans world x 0..100 and page `b` 110..210. `L` is the one layout container. */
function drag(scene: Scene, ids: NodeId[], from: { x: number; y: number }, dx: number, options: {
  hit?: NodeId; mode?: 'top' | 'above'; canDropInto?: (parent: string, ids: readonly string[]) => DropVerdict;
} = {}) {
  const base = {
    world: from, modifiers: { alt: false, ctrl: false, meta: false, shift: false },
    deps: {
      operands: { get: () => ids }, scene, nodeAtPoint: () => options.hit ?? null, geometryProjection: PATH_GEOMETRY_PROJECTION,
      layout: { getLayout: (id: string) => (id === L ? stack : null) },
      ...(options.canDropInto ? { canDropInto: options.canDropInto } : {}),
    },
  };
  const invoker = moveAction.invoker!;
  if (invoker.timing !== 'ongoing') throw new Error('expected ongoing');
  const handle = invoker.start(base as unknown as InvocationCtx, { params: { reparentOnDrop: options.mode ?? 'off' } } as BindingOptions);
  const to = { x: from.x + dx, y: from.y };
  const at = { ...base, world: to, drag: { start: from, current: to, delta: { x: dx, y: 0 } } } as unknown as InvocationCtx;
  handle.onMove!(at);
  const overlays = [handle.overlay?.() ?? []].flat();
  handle.onEnd!(at, 'commit');
  return overlays;
}
const sceneWith = (specs: Spec[], pasteboard = false): Scene => {
  const { scene } = pagedScene({ pasteboard });
  for (const spec of specs) scene.add(spec);
  return scene;
};

describe('moveAction — roots landing in different ways in one release', () => {
  it('reparents a mark nested in a group while a page child beside it crosses to the pointer\'s page', () => {
    const scene = sceneWith([group(H, PAGE_A, 0), rect(N, H, 5), rect(P, PAGE_A, 50), group(G, PAGE_B, 0, 90)]);
    drag(scene, [P, N], { x: 55, y: 15 }, 110, { hit: G, mode: 'top' });
    expect(scene.get(P)!.parent).toBe(G);
    expect(scene.get(N)!.parent).toBe(G);
    expect((scene.get(N)!.pose as RectPose).x).toBe(5);
  });

  it('lands a page\'s own child above the node hit, stacked with one arriving from another page', () => {
    const scene = sceneWith([rect(Q, PAGE_B, 0), rect(H, PAGE_B, 40), rect(D, PAGE_B, 80)]);
    drag(scene, [ON_PAGE, Q], { x: 95, y: 15 }, 60, { hit: H, mode: 'above' });
    expect(scene.childrenOf(PAGE_B)).toEqual([H, ON_PAGE, Q, D]);
  });

  it('counts a wire leaving the page when it lands a root above the node hit', () => {
    // `Q` leaves page a, so its wire goes to the run, from below `H`.
    const scene = sceneWith([rect(Q, PAGE_A, 80), wire(W, PAGE_A, [ON_PAGE, Q]), rect(H, PAGE_A, 20), rect(D, PAGE_A, 50), rect(P, null, -30)], true);
    drag(scene, [Q, P], { x: -20, y: 15 }, 35, { hit: H, mode: 'above' });
    expect(scene.get(W)!.parent).toBe(scene.get(PAGE_A)!.parent);
    expect(scene.childrenOf(PAGE_A)).toEqual([ON_PAGE, H, P, D]);
  });
});

describe('moveAction — a wire between dragged nodes', () => {
  it('lands on the page both ends reach, one out of a layout and one by the page rule', () => {
    const scene = sceneWith([group(L, PAGE_A, 0), rect(N, L, 5), rect(P, PAGE_A, 50), wire(W, PAGE_A, [N, P])]);
    drag(scene, [N, P], { x: 15, y: 15 }, 120);
    expect([N, P, W].map((id) => scene.get(id)!.parent)).toEqual([PAGE_B, PAGE_B, PAGE_B]);
  });

  it.each<[string, NodeId[]]>([
    ['with its ends', [N, P, W]],
    ['alone among what lands', [N, W]],
  ])('keeps the geometry it stores in place when it changes page, selected %s', (_name, ids) => {
    const data = { path: rectPath(30, 10, 5, 5) };
    const scene = sceneWith([group(L, PAGE_A, 0), rect(N, L, 5), rect(P, PAGE_A, 50), wire(W, PAGE_A, [N, P], { data })]);
    drag(scene, ids, { x: 15, y: 15 }, 120);
    const node = scene.get(W)!;
    const frame = node.parent === PAGE_B ? 110 : 0;
    expect(node.parent).toBe(ids.includes(P) ? PAGE_B : scene.get(PAGE_A)!.parent);
    expect(node.pose.x + frame).toBe(0);
    expect(boundsOfPath((node.data as { path: Path }).path).x + frame).toBe(30);
  });
});

describe('moveAction — a container the drag would not land in', () => {
  const refuses = (id: NodeId) => (parent: string): DropVerdict => (parent === id ? { refuse: 'full' } : true);
  // The pointer reaches page b; `P`, dragged by its far edge, stays wholly on page a.
  const near = () => sceneWith([rect(P, PAGE_A, 40), group(G, PAGE_B, 0)]);
  const from = { x: 85, y: 15 };

  it.each<[string, NodeId]>([['group', G], ['page', PAGE_B]])('does not refuse a root that stays on its own page, when the %s under the pointer would', (_name, id) => {
    const scene = near();
    expect(drag(scene, [P], from, 30, { hit: G, mode: 'top', canDropInto: refuses(id) })).toEqual([]);
    expect(scene.get(P)).toMatchObject({ parent: PAGE_A, pose: { x: 70 } });
  });

  it('does not take a root that stays on its own page into a group that would accept it', () => {
    const scene = near();
    drag(scene, [P], from, 30, { hit: G, mode: 'top' });
    expect(scene.get(P)!.parent).toBe(PAGE_A);
  });

  it('is asked about the roots that land in it alone', () => {
    const scene = near();
    drag(scene, [P, ON_PAGE], from, 30, { hit: G, mode: 'top', canDropInto: (_parent, ids) => ids.length === 1 });
    expect(scene.get(ON_PAGE)!.parent).toBe(G);
    expect(scene.get(P)!.parent).toBe(PAGE_A);
  });
});
