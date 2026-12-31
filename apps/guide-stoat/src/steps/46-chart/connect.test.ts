import { expect, it } from 'vitest';
import { createBareSnapSession } from '@weasel-js/core';
import type { InvocationCtx, NodeId } from '@weasel-js/routing';
import { connectAction } from '../36-large/connect';
import { linkPath, linkPose } from '../36-large/link';
import { ID, createBlankScene, createFirstScene } from './document';

type StoatScene = ReturnType<typeof createFirstScene>;
type At = { x: number; y: number };

/** Drags from `from`'s handle and lets go at `at`, where `under` is drawn, topmost first. Answers the new links. */
function connect(scene: StoatScene, from: NodeId, under: readonly NodeId[], at: At = { x: 280, y: 80 }) {
  const before = new Set(scene.nodes.keys());
  const ctx = {
    world: at, modifiers: { shift: false, alt: false, ctrl: false, meta: false },
    drag: { start: at, current: at, affordance: { payload: { from } } },
    deps: {
      scene, snap: { begin: createBareSnapSession },
      nodeAtPoint: (_at: At, exclude: readonly NodeId[] = []) => under.find((id) => !exclude.includes(id)) ?? null,
    },
  } as unknown as InvocationCtx;
  const { invoker } = connectAction;
  if (invoker?.timing !== 'ongoing') throw new Error('Connect is a drag');
  invoker.start(ctx).onEnd?.(ctx, 'commit');
  return [...scene.nodes.values()].filter((node) => !before.has(node.id));
}

it("writes a link whose functions this chapter's document saves and opens by key", () => {
  const scene = createFirstScene();
  const [link] = connect(scene, ID.start, [ID.later]);
  expect(link?.derivePath).toBe(linkPath);
  const reopened = createBlankScene();
  reopened.loadState(scene.toJSON());
  const back = reopened.get(link!.id)!;
  expect(back.derivePath).toBe(linkPath);
  expect(back.derivePose).toBe(linkPose);
});

it('links nothing, and does not throw, when the page run that would hold the link is locked', () => {
  const scene = createFirstScene();
  const box = (x: number) => scene.add({
    kind: 'mark', layer: 'boxes', pose: { x, y: -400, width: 120, height: 80 },
    data: { role: 'box', fill: { paint: { color: '#9ecae1' } }, stroke: { paint: { color: '#3182bd' }, width: 2 } },
  });
  const a = box(0);
  const b = box(300);
  const run = scene.get(ID.page1)!.parent!;
  scene.setLocked(run, true);
  expect(() => connect(scene, a, [b])).not.toThrow();
  expect(connect(scene, a, [b])).toEqual([]);
});
