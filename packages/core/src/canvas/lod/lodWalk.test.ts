import { describe, expect, it } from 'vitest';
import type { View } from 'core/viewport/view';
import { createNodeShapes } from '../shapeTrait/nodeShapeRegistry';
import type { NodeShapeEntry } from '../shapeTrait/nodeShapeTypes';
import { rungIndexAt, type Ladder } from './ladder';
import { createLodState, readingLodState, viewKeyOf } from './lodState';
import { createLodWalk, type LadderNode } from './lodWalk';

const view = (scale: number): View => ({ x: 0, y: 0, scale: { x: scale, y: scale } });
const pose = (size: number) => ({ x: 0, y: 0, width: size, height: size });

describe('createLodWalk', () => {
  it('reads the ladder of the painter that draws a group', () => {
    const shapes = createNodeShapes();
    const ladder: Ladder = { rungs: [{ id: 'dot', fromPx: 0 }, { id: 'full', fromPx: 50 }] };
    shapes.register({ id: 'test:group', matches: (n) => n.kind === 'group', paint: () => [], ladder } as NodeShapeEntry);
    const walk = createLodWalk<LadderNode, unknown>({ shapes, dpr: 1, options: { collapseBelowPx: 20 } });
    const group: LadderNode = { id: 'g', kind: 'group' };
    expect(walk.pick(group, pose(10), view(1))?.rung).toBe('dot');
    expect(walk.pick(group, pose(100), view(1))?.rung).toBe('full');
  });

  it('holds a rung named twice in a node lod through its hysteresis band', () => {
    const state = createLodState();
    const node: LadderNode = {
      id: 'n',
      lod: [{ as: 'box', fromPx: 0 }, { as: 'full', fromPx: 10 }, { as: 'box', fromPx: 100 }],
    };
    const frame = (size: number) => {
      const walk = createLodWalk<LadderNode, unknown>({ dpr: 1, state });
      const pick = walk.pick(node, pose(size), view(1));
      walk.end();
      return pick;
    };
    expect(frame(200)?.rung).toBe('box');
    // 90 px is within the band below the top rung's 100, so it stays on the top `box`.
    expect(frame(90)?.rung).toBe('box');
  });

  it('applies a node lod of one rung other than full at every size', () => {
    const walk = createLodWalk<LadderNode, unknown>({ dpr: 1 });
    const node: LadderNode = { id: 'g', kind: 'group', lod: [{ as: 'box', fromPx: 0 }] };
    expect(walk.pick(node, pose(500), view(1))?.rung).toBe('box');
    expect(walk.pick({ id: 'n', lod: [{ as: 'full', fromPx: 0 }] }, pose(500), view(1))).toBeNull();
  });

  it('keeps the finest rung for a ladder sized Infinity under a zero-scale view', () => {
    const lod = [{ as: 'none', fromPx: 0 }, { as: 'full', fromPx: 10 }] as const;
    const walk = createLodWalk<LadderNode, unknown>({ dpr: 1 });
    expect(walk.pick({ id: 'n', lod: [...lod] }, {}, view(0))?.rung ?? 'full').toBe('full');
  });

  it('finishes the visible fade before starting a third rung and still reverses', () => {
    const state = createLodState();
    const node: LadderNode = {
      id: 'n', lod: [{ as: 'none', fromPx: 0 }, { as: 'box', fromPx: 10 }, { as: 'full', fromPx: 100 }],
    };
    const frame = (size: number, now: number, fadeMs = 100) => {
      const walk = createLodWalk<LadderNode, unknown>({
        dpr: 1, state, options: { fadeMs }, clock: { now, reducedMotion: () => false },
      });
      const pick = walk.pick(node, pose(size), view(1));
      walk.end();
      return pick;
    };
    expect(frame(5, 0)?.rung).toBe('none');
    expect(frame(50, 10)).toMatchObject({ rung: 'box', fade: { from: { rung: 'none' }, t: 0 } });
    expect(frame(200, 35)).toMatchObject({ rung: 'box', fade: { from: { rung: 'none' }, t: 0.25 } });
    expect(frame(5, 35)).toMatchObject({ rung: 'none', fade: { from: { rung: 'box' }, t: 0.75 } });
    expect(frame(200, 59)?.rung).toBe('none');
    expect(state.fading?.()).toBe(true);
    expect(frame(200, 60)).toMatchObject({ rung: 'full', fade: { from: { rung: 'none' }, t: 0 } });
    expect(frame(50, 61, 0)).toMatchObject({ rung: 'box' });
    expect(state.fading?.()).toBe(false);
  });

  it('fades to the finest rung at infinite size and replays the recorded picture', () => {
    const state = createLodState();
    const node: LadderNode = { id: 'n', lod: [{ as: 'box', fromPx: 0 }, { as: 'full', fromPx: 10 }] };
    const frame = (size: number, now: number, record = state) => {
      const walk = createLodWalk<LadderNode, unknown>({
        dpr: 1, state: record, sizeOf: () => size, options: { fadeMs: 100 }, clock: { now, reducedMotion: () => false },
      });
      const pick = walk.pick(node, {}, view(1));
      walk.end();
      return pick;
    };
    expect(frame(5, 0)?.rung).toBe('box');
    expect(frame(Infinity, 10, readingLodState(state))?.rung).toBe('box');
    expect(frame(Infinity, 10)).toMatchObject({ rung: 'full', fade: { from: { rung: 'box' }, t: 0 } });
    const midway = frame(Infinity, 60);
    expect(midway?.fade?.t).toBe(0.5);
    expect(frame(Infinity, 90, readingLodState(state))).toEqual(midway);
  });

  it("skips a painter's box rung's children as the built-in box does, even one that says to walk them", () => {
    const shapes = createNodeShapes();
    const ladder: Ladder = { rungs: [{ id: 'box', fromPx: 0 }, { id: 'full', fromPx: 50 }] };
    shapes.register({ id: 'test:boxed', matches: (n) => n.kind === 'group', paint: () => [], ladder } as NodeShapeEntry);
    const walk = createLodWalk<LadderNode, unknown>({ shapes, dpr: 1 });
    expect(walk.pick({ id: 'g', kind: 'group' }, pose(10), view(1))).toMatchObject({ rung: 'box', skip: true });
    const walking = createNodeShapes();
    walking.register({
      id: 'test:walking-box', matches: (n) => n.kind === 'group', paint: () => [],
      ladder: { rungs: [{ id: 'box', fromPx: 0, children: 'walk' }, { id: 'full', fromPx: 50 }] },
    } as NodeShapeEntry);
    const again = createLodWalk<LadderNode, unknown>({ shapes: walking, dpr: 1 });
    expect(again.pick({ id: 'g', kind: 'group' }, pose(10), view(1))).toMatchObject({ rung: 'box', skip: true });
  });

  it('draws a single full rung that skips in place of the children at every size, keeping what it keeps', () => {
    const shapes = createNodeShapes();
    const keeps = () => ['a'];
    shapes.register({
      id: 'test:summary', matches: (n) => n.kind === 'group', paint: () => [],
      ladder: { rungs: [{ id: 'full', fromPx: 0, children: 'skip', keeps }] },
    } as NodeShapeEntry);
    const walk = createLodWalk<LadderNode, unknown>({ shapes, dpr: 1 });
    expect(walk.pick({ id: 'g', kind: 'group' }, pose(500), view(1))).toEqual({ rung: 'full', skip: true, keeps });
  });
});

it('settles at a fixed size across overlapping hysteresis margins', () => {
  for (const threshold of [10, 100, 170]) {
    for (const up of [0.5, 0.8, 1.5]) {
      for (const down of [0.4, 0.9, 1.8]) {
        const from = [0, threshold, 2 * threshold];
        for (const size of [0, threshold * up, threshold, 2 * threshold]) {
          for (const previous of [0, 1, 2]) {
            const result = rungIndexAt(from, size, previous, { up, down });
            expect(rungIndexAt(from, size, result, { up, down })).toBe(result);
          }
        }
      }
    }
  }
});

it('replays an inset without pruning or replacing its live record', () => {
  const state = createLodState();
  const inset = state.within!('inset');
  const record = inset.begin('scene');
  record.record('node', { rung: 'box', skip: true });
  record.end();
  const replay = readingLodState(state);
  const generation = inset.generation?.();
  replay.keep([]);
  replay.keepWithin?.([]);
  const copy = replay.within!('inset');
  copy.keep([]);
  expect(viewKeyOf(copy)).toBe(inset);
  expect(copy.rungOf('node')).toBe('box');
  expect(inset.generation?.()).toBe(generation);
});

it('retains a full pick measured at infinity and replays it at a different size', () => {
  const state = createLodState();
  const node: LadderNode = { id: 'n', lod: [{ as: 'box', fromPx: 0 }, { as: 'full', fromPx: 100 }] };
  const walk = createLodWalk<LadderNode, unknown>({ dpr: 1, state });
  expect(walk.pick(node, {}, view(1))?.rung).toBe('full');
  walk.end();
  const replay = createLodWalk<LadderNode, unknown>({ dpr: 1, state: readingLodState(state) });
  expect(replay.pick(node, pose(1), view(1))?.rung).toBe('full');
  const next = createLodWalk<LadderNode, unknown>({ dpr: 1, state });
  expect(next.pick(node, pose(80), view(1))?.rung).toBe('full');
});

it('measures each projected pose edge on its own view axes', () => {
  const walk = createLodWalk<LadderNode, unknown>({ dpr: 1, options: { collapseBelowPx: 20 } });
  const group = { id: 'g', kind: 'group' };
  const stretched = { ...view(1), scale: { x: 10, y: 0.01 } };
  expect(walk.pick(group, { ...pose(100), width: 0.1 }, stretched)?.rung).toBe('none');
  expect(walk.pick(group, { ...pose(100), width: 0.1, rotation: Math.PI / 2 }, stretched)?.rung).toBe('full');
  expect(walk.pick(group, { ...pose(10), transform: [-10, 0, 0, 1] }, view(1))?.rung).toBe('full');
});
