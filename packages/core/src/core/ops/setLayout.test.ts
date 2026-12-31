import { describe, expect, it } from 'vitest';
import { createScene } from 'core/scene/scene';
import { sceneMutators } from 'core/scene/store/sceneMutators';
import { asNodeId, type RectPose } from 'core/scene/types';
import type { LayoutStrategy } from '../../layout/types';
import { createHistory } from './createHistory';
import { defaultOpRegistry } from './registry';
import { createSetPoseOp } from './setPose';
import { writtenBy } from './writtenBy';
import { createSetLayoutOp } from './setLayout';

/** Children stacked top to bottom in child order, each 10 tall and as wide as the container; `free` places none. */
function strategy(free = false): LayoutStrategy<RectPose> {
  return {
    snap: { pickTarget: () => null },
    childPoses(container, children) {
      const out = new Map<string, RectPose>();
      if (free) return out;
      children.forEach((c, i) => {
        out.set(c.id, { x: container.bounds.x, y: container.bounds.y + i * 10, width: container.bounds.width, height: 10 });
      });
      return out;
    },
    getDropTargets: () => [],
    reflowPoses: () => new Map(),
    commitDrop: () => [],
  };
}

const LOOSE: RectPose = { x: 30, y: 40, width: 5, height: 5 };
const C = asNodeId('C');
const B = asNodeId('b');

function sceneWith(layout?: LayoutStrategy<RectPose>) {
  return createScene<null, 'l', RectPose>({
    systemLayers: [{ id: 'l' }],
    registry: { layout: { stack: strategy() } },
    initial: [
      { id: C, kind: 'group', layer: 'l', pose: { x: 0, y: 0, width: 50, height: 200 }, data: null, ...(layout ? { layout } : {}) },
      { id: B, kind: 'mark', layer: 'l', pose: LOOSE, data: null, parent: C },
    ],
  });
}

describe('createSetLayoutOp in a direct op history', () => {
  it('undoes to no layout with the arranged child back where it was', () => {
    const scene = sceneWith();
    const history = createHistory(sceneMutators(scene));
    history.apply(createSetLayoutOp({ id: C, from: null, to: 'stack' }));
    expect(scene.get(B)!.pose).not.toEqual(LOOSE);
    const arranged = scene.get(B)!.pose;
    history.undo();
    expect(scene.layoutOf(C)).toBeNull();
    expect(scene.get(B)!.pose).toEqual(LOOSE);
    history.redo();
    expect(scene.get(B)!.pose).toEqual(arranged);
  });

  it('undoes to another strategy with a child moved by hand back at its pose', () => {
    const free = strategy(true);
    const scene = sceneWith(free);
    const moved = { ...LOOSE, x: 12 };
    scene.setPose(B, moved);
    const history = createHistory(sceneMutators(scene));
    history.apply(createSetLayoutOp({ id: C, from: free, to: 'stack' }));
    history.undo();
    expect(scene.layoutOf(C)).toBe(free);
    expect(scene.get(B)!.pose).toEqual(moved);
  });

  it('restores the arranged poses from a rebuilt op', () => {
    const scene = sceneWith();
    const op = createSetLayoutOp({ id: C, from: null, to: 'stack' });
    op.apply(sceneMutators(scene));
    const rebuilt = defaultOpRegistry.rebuild(op.name!, JSON.parse(JSON.stringify(op.args)))!;
    rebuilt.invert().apply(sceneMutators(scene));
    expect(scene.get(B)!.pose).toEqual(LOOSE);
  });

  it('records nothing of the arrangement inside an open scene batch, where the scene records it', () => {
    const scene = sceneWith();
    scene.applyBatch([createSetLayoutOp({ id: C, from: null, to: 'stack' })], 'Lay out', sceneMutators(scene));
    scene.undo();
    expect(scene.get(B)!.pose).toEqual(LOOSE);
  });
});

it.each([false, true])('predicts the settled child pose with an existing layout: %s', (existing) => {
  const scene = sceneWith(existing ? strategy() : undefined);
  const ops = existing
    ? [createSetPoseOp({ id: B, from: LOOSE, to: { ...LOOSE, x: 80 } })]
    : [createSetLayoutOp({ id: C, from: null, to: 'stack' })];
  const predicted = writtenBy(scene as never, ops)?.get(B);
  expect(scene.get(B)?.pose).toEqual(LOOSE);
  scene.applyBatch(ops, 'Lay out', sceneMutators(scene));
  expect(scene.get(B)?.pose).not.toEqual(LOOSE);
  expect(predicted).toMatchObject({ pose: scene.get(B)?.pose, posed: true });
});

it('restores a layout’s arrangement when a later pose restore is refused', () => {
  const scene = sceneWith();
  const locked = scene.add({ kind: 'mark', layer: 'l', pose: LOOSE, data: null, locked: true });
  const op = createSetLayoutOp({ id: C, from: null, to: 'stack', restore: [{ id: locked, pose: { ...LOOSE, x: 1 } }] });
  expect(() => op.apply(sceneMutators(scene))).toThrow(/locked/i);
  expect(scene.layoutOf(C)).toBeNull();
  expect(scene.get(B)?.pose).toEqual(LOOSE);
});

it('restores a sibling displaced by the parent’s reflow when a nested layout is undone', () => {
  const parent = asNodeId('parent');
  const sibling = asNodeId('sibling');
  const parentLayout: LayoutStrategy<RectPose> = {
    ...strategy(true),
    childPoses: () => new Map([[sibling, { ...LOOSE, x: 100 }]]),
  };
  const grows: LayoutStrategy<RectPose> = {
    ...strategy(true),
    fit: (container) => ({ bounds: { ...container.bounds, width: 80 }, poses: new Map() }),
  };
  const scene = createScene<null, 'l', RectPose>({
    systemLayers: [{ id: 'l' }],
    initial: [
      { id: parent, kind: 'group', layer: 'l', pose: { x: 0, y: 0, width: 200, height: 200 }, data: null, layout: parentLayout },
      { id: C, kind: 'group', layer: 'l', parent, pose: { x: 0, y: 0, width: 50, height: 50 }, data: null },
      { id: sibling, kind: 'mark', layer: 'l', parent, pose: LOOSE, data: null },
    ],
  });
  const history = createHistory(sceneMutators(scene));
  history.apply(createSetLayoutOp({ id: C, from: null, to: grows }));
  const arranged = scene.get(sibling)?.pose;
  expect(arranged).not.toEqual(LOOSE);
  history.undo();
  expect(scene.get(sibling)?.pose).toEqual(LOOSE);
  history.redo();
  expect(scene.get(sibling)?.pose).toEqual(arranged);
});

it('keeps the layout the container already had when a pose restore is refused', () => {
  const scene = sceneWith();
  scene.setLayout(C, 'stack');
  const locked = scene.add({ kind: 'mark', layer: 'l', pose: LOOSE, data: null, locked: true });
  const op = createSetLayoutOp({ id: C, from: null, to: 'stack', restore: [{ id: locked, pose: { ...LOOSE, x: 1 } }] });
  expect(() => op.apply(sceneMutators(scene))).toThrow(/locked/i);
  expect(scene.layoutOf(C)).toBe(scene.registry.layout!.stack);
});

it('leaves a child that has since moved to another parent where it is, through undo and redo', () => {
  const scene = sceneWith();
  const stays = scene.add({ kind: 'mark', layer: 'l', pose: LOOSE, data: null, parent: C });
  const history = createHistory(sceneMutators(scene));
  history.apply(createSetLayoutOp({ id: C, from: null, to: 'stack' }));
  const arranged = scene.get(stays)!.pose;
  const moved = { ...LOOSE, x: 70 };
  scene.untracked(() => {
    scene.move(B, null);
    scene.setPose(B, moved);
  });
  history.undo();
  expect(scene.get(B)!.pose).toEqual(moved);
  expect(scene.get(stays)!.pose).toEqual(LOOSE);
  history.redo();
  expect(scene.get(B)!.pose).toEqual(moved);
  expect(scene.get(stays)!.pose).toEqual(arranged);
});
