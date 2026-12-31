import { expect, it } from 'vitest';
import {
  createBareSnapSession, createScene, type SnapBegin, type SnapSession, type SurfaceContribution,
} from '@weasel-js/core';
import { ANY_MODS } from '@weasel-js/gestures';
import type { InvocationCtx, NodeId } from '@weasel-js/routing';
import { connectAction, connectPreset } from './connect';
import { ID, STOAT_SCENE } from './document';
import type { StoatData, StoatLayer } from './model';

type At = { x: number; y: number };
type StoatScene = ReturnType<typeof createScene<StoatData, StoatLayer>>;

/** Work's rect in the world: its group's corner at (210, 30) on the first page, plus its own at (10, 10). */
const overWork = (at: At) => (at.x >= 220 && at.x <= 340 && at.y >= 40 && at.y <= 120 ? [ID.work, ID.group] : []);
/** A snap session that puts every point at `to`, as a guide or a center would. */
const snapsTo = (to: At) => () => ({ at: () => ({ point: to, held: true, marks: [] }), end: () => {} }) as unknown as SnapSession;

/** Drags from Start's handle and lets go at `at`, `shift` held or not, and answers what the new links join. */
function release(at: At, { under = overWork, snap = createBareSnapSession, shift = false }: {
  under?: (at: At) => readonly NodeId[]; snap?: (req: SnapBegin) => SnapSession; shift?: boolean;
} = {}, scene: StoatScene = createScene<StoatData, StoatLayer>(STOAT_SCENE)) {
  const before = new Set(scene.nodes.keys());
  const deps = {
    scene,
    nodeAtPoint: (p: At, exclude: readonly NodeId[] = []) => under(p).find((id) => !exclude.includes(id)) ?? null,
    snap: { begin: snap },
  };
  const ctxAt = (p: At) => ({
    deps, world: p, modifiers: { shift, alt: false, ctrl: false, meta: false },
    drag: { start: { x: 100, y: 80 }, current: p, affordance: { payload: { from: ID.start } } },
  }) as unknown as InvocationCtx;
  const { invoker } = connectAction;
  if (invoker?.timing !== 'ongoing') throw new Error('Connect is a drag');
  invoker.start(ctxAt({ x: 100, y: 80 })).onEnd?.(ctxAt(at), 'commit');
  return [...scene.nodes.values()].filter((node) => !before.has(node.id)).map((node) => node.dependsOn);
}

it('links the topmost box under the drop, through a lane and a link drawn over it', () => {
  const scene = createScene<StoatData, StoatLayer>(STOAT_SCENE);
  release({ x: 260, y: 60 }, {}, scene);
  const link = scene.renderOrderNodes().find((node) => node.data?.role === 'link')!.id;
  expect(release({ x: 260, y: 60 }, { under: () => [ID.lane, link, ID.work, ID.group] }, scene)).toEqual([[ID.start, ID.work]]);
  expect(release({ x: 260, y: 60 }, { under: () => [ID.lane, link, ID.group] }, scene)).toEqual([]);
});

it('links the box under the pointer when a guide pulls the end just off it', () => {
  expect(release({ x: 225, y: 60 }, { snap: snapsTo({ x: 218, y: 60 }) })).toEqual([[ID.start, ID.work]]);
});

it('links nothing over empty space, or where Shift holds the end off the box under the pointer', () => {
  expect(release({ x: 200, y: 60 }, { snap: snapsTo({ x: 198, y: 60 }) })).toEqual([]);
  expect(release({ x: 225, y: 60 }, { snap: snapsTo({ x: 218, y: 60 }), shift: true })).toEqual([]);
});

it('takes a press on a handle with any modifiers held, as a click or a drag', () => {
  type BuildContext = Parameters<NonNullable<typeof connectPreset.build>>[0];
  const build = connectPreset.build!({ scene: () => createScene<StoatData, StoatLayer>(STOAT_SCENE) } as unknown as BuildContext);
  const [entry] = (build as { contributions: SurfaceContribution[] }).contributions;
  expect(entry.bindings!.map((binding) => [binding.actionId, binding.spec.mods])).toEqual([
    ['stoat.connect', ANY_MODS],
    ['stoat.connect.grab', ANY_MODS],
  ]);
});

it('adds no link, and no history entry, when dropped on a box touching the one it starts from', () => {
  const scene = createScene<StoatData, StoatLayer>(STOAT_SCENE);
  // Start moved so that it overlaps Work: the link between them would have no line to draw.
  scene.setPose(ID.start, { ...scene.get(ID.start)!.pose, x: 200, y: 40 });
  const entries = scene.historyEntries().length;
  expect(release({ x: 260, y: 60 }, {}, scene)).toEqual([]);
  expect(scene.historyEntries()).toHaveLength(entries);
});
