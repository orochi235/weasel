import { describe, expect, it } from 'vitest';
import { translate } from '@weasel-js/geom';
import type { InvocationCtx } from '@weasel-js/routing';
import { createScene } from '@weasel-js/core/engine';
import type { RectPose } from '@weasel-js/core/engine';
import type { NodeId } from '@weasel-js/core';
import { insertAction } from './action';

function draw(into: string | null, nested?: { levels: number; copies: number }) {
  const scene = createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  const outer = scene.add({
    kind: 'group', layer: 'main', pose: { x: 0, y: 0, width: 0, height: 0 }, data: {},
    copiesFromPose: (pose) => (pose.y === 0 ? [] : [translate(0, pose.y)]),
  });
  const group = scene.add({
    kind: 'group', layer: 'main', parent: outer, pose: { x: 100, y: 0, width: 0, height: 0 }, data: {},
    copiesFromPose: (pose) => [translate(pose.x, 0)],
  });
  let destination = into === 'group' ? group : into;
  if (nested !== undefined) {
    for (let level = 0; level < nested.levels; level++) {
      destination = scene.add({
        kind: 'group', layer: 'main', parent: destination as NodeId | null,
        pose: { x: 0, y: 0, width: 0, height: 0 }, data: {},
        copiesFromPose: () => Array.from({ length: nested.copies }, (_, i) => translate(i + 1, 0)),
      });
    }
  }
  const ctx: InvocationCtx = {
    world: { x: 5, y: 10 },
    screen: { x: 5, y: 10 },
    modifiers: { alt: false, ctrl: false, meta: false, shift: false },
    deps: {
      insert: { commit: () => 'n' as NodeId },
      scene,
      insertInto: { get: () => destination },
    } as never,
    drag: { start: { x: 5, y: 10 }, current: { x: 5, y: 10 }, delta: { x: 0, y: 0 } },
  };
  const invoker = insertAction.invoker;
  if (invoker?.timing !== 'ongoing') throw new Error('expected an ongoing invoker');
  const handle = invoker.start(ctx, { params: { kind: 'rect' } });
  handle.onMove!({ ...ctx, world: { x: 40, y: 30 } });
  return { scene, outer, group, preview: () => handle.overlay!() as { copyLevels?: unknown[][] } | null };
}

describe('insertAction preview under a container that draws copies', () => {
  it('carries the copies the shape will be drawn in', () => {
    expect(draw('group').preview()?.copyLevels).toEqual([[translate(100, 0)]]);
  });

  it('keeps nested copy levels separate in the insert overlay', () => {
    const { preview } = draw(null, { levels: 5, copies: 99 });
    expect(preview()?.copyLevels?.map((level) => level.length)).toEqual([99, 99, 99, 99, 99]);
  });

  it('carries none at the top of the tree', () => {
    expect(draw(null).preview()?.copyLevels).toBeUndefined();
  });

  it('follows the container, and one above it, as their painted poses change', () => {
    const { scene, outer, group, preview } = draw('group');
    preview();
    const hold = scene.overrides.hold();
    hold.set([[group, { x: 60, y: 0, width: 0, height: 0 }]]);
    expect(preview()?.copyLevels).toEqual([[translate(60, 0)]]);
    hold.set([[outer, { x: 0, y: 30, width: 0, height: 0 }]]);
    expect(preview()?.copyLevels).toEqual([[translate(0, 30)], [translate(100, 0)]]);
    hold.drop();
  });

  it("carries a copy made in an ancestor's own plane into the insert's", () => {
    const scene = createScene<unknown, 'far' | 'main', RectPose>({ systemLayers: [{ id: 'far' }, { id: 'main' }] });
    const outer = scene.add({
      kind: 'group', layer: 'far', pose: { x: 0, y: 30, width: 0, height: 0 }, data: {},
      copiesFromPose: (pose) => [translate(0, pose.y)],
    });
    const group = scene.add({ kind: 'group', layer: 'main', parent: outer, pose: { x: 0, y: 0, width: 0, height: 0 }, data: {} });
    // The far plane's world is the insert's scaled by 2, so its 30-unit copy moves the insert's world by 15.
    const view = { get: () => ({ x: 0, y: 0, scale: { x: 1, y: 1 } }), planeOf: (layer: string) => (layer === 'far' ? { scale: { x: 2, y: 2 }, offset: { x: 0, y: 0 } } : null) };
    const ctx: InvocationCtx = {
      world: { x: 5, y: 10 }, screen: { x: 5, y: 10 }, modifiers: { alt: false, ctrl: false, meta: false, shift: false },
      deps: { insert: { commit: () => 'n' as NodeId }, scene, view, insertInto: { get: () => group } } as never,
      drag: { start: { x: 5, y: 10 }, current: { x: 5, y: 10 }, delta: { x: 0, y: 0 } },
    };
    const invoker = insertAction.invoker;
    if (invoker?.timing !== 'ongoing') throw new Error('expected an ongoing invoker');
    const handle = invoker.start(ctx, { params: { kind: 'rect' } });
    handle.onMove!({ ...ctx, world: { x: 40, y: 30 } });
    expect((handle.overlay!() as { copyLevels?: unknown[][] }).copyLevels).toEqual([[translate(0, 15)]]);
  });
});
