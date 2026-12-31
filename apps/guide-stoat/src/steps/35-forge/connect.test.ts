import { expect, it, vi } from 'vitest';
import type { InvocationCtx, NodeId } from '@weasel-js/routing';
import { connectAction } from './connect';
import { ID, createFirstScene } from './document';

type StoatScene = ReturnType<typeof createFirstScene>;

/** Drags Start's handle to a point where `under` is drawn, topmost first, and answers what the new link joins. */
function connectOver(scene: StoatScene, under: readonly NodeId[]) {
  const before = new Set(scene.nodes.keys());
  const at = { x: 280, y: 80 };
  const ctx = {
    world: at,
    drag: { start: { x: 180, y: 80 }, current: at, affordance: { payload: { from: ID.start } } },
    deps: { scene, nodeAtPoint: (_at: unknown, exclude: readonly NodeId[]) => under.find((id) => !exclude.includes(id)) ?? null },
  } as unknown as InvocationCtx;
  const { invoker } = connectAction;
  if (invoker?.timing !== 'ongoing') throw new Error('Connect is a drag');
  invoker.start(ctx).onEnd?.(ctx, 'commit');
  return [...scene.nodes.values()].filter((node) => !before.has(node.id)).map((node) => node.dependsOn);
}

it('links the topmost box under the drop, through a picture and a link over it', () => {
  const scene = createFirstScene();
  connectOver(scene, [ID.done]);
  const link = scene.renderOrderNodes().find((node) => node.data?.role === 'link')!.id;
  const picture = scene.add({
    kind: 'mark', layer: 'boxes', parent: ID.page1, pose: { x: 270, y: 70, width: 20, height: 20 },
    data: { image: { src: 'data:,' } } as never,
  });
  expect(connectOver(scene, [picture, link, ID.work, ID.group])).toEqual([[ID.start, ID.work]]);
  expect(connectOver(scene, [picture, link, ID.group])).toEqual([]);
});

it.each<[string, number, boolean]>([
  ['whose center is inside the source', 60, false],
  ['overlapping the source', 130, false],
  ['just clear of the source', 161, true],
])('drops on a box %s: a link only when it has a line to draw', (_, left, links) => {
  const scene = createFirstScene();
  const { x: groupLeft } = scene.get(ID.group)!.pose;
  scene.untracked(() => scene.setPose(ID.work, { ...scene.get(ID.work)!.pose, x: left - groupLeft }));
  expect(connectOver(scene, [ID.work])).toEqual(links ? [[ID.start, ID.work]] : []);
  expect(scene.history.entries().undo.map((entry) => entry.label)).toEqual(links ? ['Connect'] : []);
});

it('links nothing at the point a missed release reports, where the pointer came back over a box', () => {
  const scene = createFirstScene();
  const before = scene.nodes.size;
  const over = { x: 280, y: 80 };
  const away = { x: 280, y: 400 };
  const ctxAt = (at: { x: number; y: number }, unseen = false) => ({
    world: at,
    drag: { start: { x: 180, y: 80 }, current: at, affordance: { payload: { from: ID.start } } },
    deps: { scene, nodeAtPoint: (p: { y: number }, exclude: readonly NodeId[]) => (p.y === over.y && !exclude.includes(ID.work) ? ID.work : null) },
    ...(unseen ? { unseenRelease: true } : {}),
  }) as unknown as InvocationCtx;
  const { invoker } = connectAction;
  if (invoker?.timing !== 'ongoing') throw new Error('Connect is a drag');
  const run = invoker.start(ctxAt(over));
  run.onMove?.(ctxAt(away));
  run.onEnd?.(ctxAt(over, true), 'commit');
  expect(scene.nodes.size).toBe(before);
});

it.each<[string, boolean | undefined, string[]]>([
  ['on', true, ['stoat.centers']],
  ['unpublished', undefined, ['stoat.centers']],
  ['off', false, []],
])("offers the box centers to the connection's snap while snapping to other boxes is %s", (_, toBoxes, sources) => {
  const scene = createFirstScene();
  const begin = vi.fn(() => ({ at: (p: unknown) => ({ point: p }), end: () => {} }));
  const ctx = {
    world: { x: 180, y: 80 },
    drag: { start: { x: 180, y: 80 }, current: { x: 180, y: 80 }, affordance: { payload: { from: ID.start } } },
    deps: { scene, nodeAtPoint: () => null, snap: { begin }, ...(toBoxes === undefined ? {} : { 'stoat.snapToBoxes': toBoxes }) },
  } as unknown as InvocationCtx;
  const { invoker } = connectAction;
  if (invoker?.timing !== 'ongoing') throw new Error('Connect is a drag');
  invoker.start(ctx);
  const asked = (begin.mock.calls[0] as unknown as [{ sources: { id: string }[] }])[0].sources;
  expect(asked.map((source) => source.id)).toEqual(sources);
});
