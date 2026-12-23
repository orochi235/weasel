/**
 * Resizing a stroked shape: the handles sit on the box with the stroke, the
 * drag maps that box, and the stroke keeps its width, so its outer edge lands
 * under the pointer.
 */
import { describe, it, expect } from 'vitest';
import { poseFrameOf, transformPoint } from '@weasel-js/geom';
import type { InvocationCtx } from '@weasel-js/routing';
import { createScene } from '@weasel-js/core/engine';
import { asNodeId, type NodeId, type RectPose, type Scene, inkBoxes } from '@weasel-js/core';
import type { Bounds } from '@weasel-js/core';
import type { BoundsConstraint } from '@weasel-js/core/engine';
import { resizeAction } from './action';

const ID = asNodeId('r');
const STROKE = { paint: { kind: 'solid', color: '#000' }, width: 10 } as const;

function makeScene(stroke: unknown = STROKE): Scene<unknown, string, unknown> {
  const scene = createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  scene.add({ id: ID, kind: 'mark', layer: 'main', data: { shape: 'rect', stroke }, pose: { x: 0, y: 0, width: 100, height: 100 } });
  return scene as unknown as Scene<unknown, string, unknown>;
}

function ctx(
  scene: Scene<unknown, string, unknown>,
  start: { x: number; y: number },
  at: { x: number; y: number },
  extra: Record<string, unknown> = {},
): InvocationCtx {
  return {
    world: at,
    screen: { x: 0, y: 0 },
    modifiers: { alt: false, ctrl: false, meta: false, shift: false },
    deps: { operands: { get: () => [ID] as NodeId[] }, scene, drawnBoxes: inkBoxes, ...extra },
    drag: {
      start, current: at, delta: { x: at.x - start.x, y: at.y - start.y },
      affordance: { kind: 'handle:bottom-right', targetIds: [ID as string], anchor: { x: 'min', y: 'min' } },
    },
  } as unknown as InvocationCtx;
}

function drag(scene: Scene<unknown, string, unknown>, from: { x: number; y: number }, to: { x: number; y: number }, extra: Record<string, unknown> = {}) {
  const invoker = resizeAction.invoker!;
  if (invoker.timing !== 'ongoing') throw new Error('expected ongoing');
  const handle = invoker.start(ctx(scene, from, from, extra), undefined);
  handle.onMove!(ctx(scene, from, to, extra));
  handle.onEnd!(ctx(scene, from, to, extra), 'commit');
  return scene.get(ID)!.pose as RectPose;
}

function policy(constraint: BoundsConstraint<Bounds>) {
  return { resizePolicy: { constraints: [constraint], expandIds: (ids: string[]) => ids } };
}

describe('resizing a stroked rect', () => {
  it('moves the stroke edge with the pointer and keeps the stroke width', () => {
    // The handle sits on the drawn box, at (105, 105).
    const pose = drag(makeScene(), { x: 105, y: 105 }, { x: 205, y: 105 });
    expect(pose).toMatchObject({ x: 0, y: 0, width: 200, height: 100 });
  });

  it('lands the stroke edge under the pointer when the drag flips the box, its far stroke edge staying put', () => {
    const pose = drag(makeScene(), { x: 105, y: 105 }, { x: -30, y: 105 });
    // Drawn from -30 to -5, where the left stroke edge was.
    expect(pose).toMatchObject({ x: -10, y: 0, width: -15, height: 100 });
  });

  it('goes flat, not inside out, where the drag leaves less room than the stroke', () => {
    expect(drag(makeScene(), { x: 105, y: 105 }, { x: 1, y: 105 })).toMatchObject({ x: 0, width: 0, height: 100 });
    expect(drag(makeScene(), { x: 105, y: 105 }, { x: -9, y: 105 })).toMatchObject({ x: -10, width: 0, height: 100 });
  });

  it('hands the constraints the box with the stroke', () => {
    const seen: Bounds[] = [];
    const origins: Bounds[] = [];
    drag(makeScene(), { x: 105, y: 105 }, { x: 205, y: 105 }, policy({
      onMove(c, { pose }) {
        seen.push(pose);
        origins.push(c.origin.get(ID as string)!);
      },
    }));
    expect(seen.at(-1)).toMatchObject({ x: -5, y: -5, width: 210, height: 110 });
    expect(origins.at(-1)).toMatchObject({ x: -5, y: -5, width: 110, height: 110 });
  });

  it('lands the stroke edge where a constraint snaps the box', () => {
    const pose = drag(makeScene(), { x: 105, y: 105 }, { x: 203, y: 105 }, policy({
      onMove(_c, { pose: p }) {
        return { pose: { ...p, width: 300 - p.x } };
      },
    }));
    expect(pose.x + pose.width).toBe(295);
  });

  it('works on the pose box when the canvas opts out', () => {
    const seen: Bounds[] = [];
    drag(makeScene(), { x: 100, y: 100 }, { x: 200, y: 100 }, {
      boundsIncludeStroke: false,
      ...policy({ onMove(_c, { pose }) { seen.push(pose); } }),
    });
    expect(seen.at(-1)).toMatchObject({ x: 0, y: 0, width: 200, height: 100 });
  });
});

describe('a Shift resize of a stroked rect at its minimum', () => {
  it('stops at the minimum holding the aspect of the box as drawn', () => {
    const scene = createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    scene.add({ id: ID, kind: 'mark', layer: 'main', data: { shape: 'rect', stroke: STROKE, minSize: { width: 60 } }, pose: { x: 0, y: 0, width: 100, height: 50 } });
    const s = scene as unknown as Scene<unknown, string, unknown>;
    const shifted = (at: { x: number; y: number }) => {
      const c = ctx(s, { x: 105, y: 55 }, at);
      return { ...c, modifiers: { ...c.modifiers, shift: true } } as InvocationCtx;
    };
    const invoker = resizeAction.invoker!;
    if (invoker.timing !== 'ongoing') throw new Error('expected ongoing');
    const handle = invoker.start(shifted({ x: 105, y: 55 }), undefined);
    handle.onMove!(shifted({ x: 20, y: 10 }));
    handle.onEnd!(shifted({ x: 20, y: 10 }), 'commit');
    const pose = s.get(ID)!.pose as RectPose;
    // Drawn 110 × 60 at the start; the 60-wide minimum is drawn 70 wide, so 70 × 60 / 110 tall.
    expect(pose.width).toBeCloseTo(60);
    expect(pose.height + 10).toBeCloseTo((70 * 60) / 110);
  });
});

describe('a stroked rect dragged through its anchor', () => {
  type Corner = 'min' | 'max';
  function run(node: { pose: RectPose; minSize?: object }, side: Corner, from: { x: number; y: number }, to: { x: number; y: number }, shift = false) {
    const scene = createScene<unknown, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    scene.add({ id: ID, kind: 'mark', layer: 'main', data: { shape: 'rect', stroke: STROKE, minSize: node.minSize }, pose: node.pose });
    const s = scene as unknown as Scene<unknown, string, unknown>;
    const at = (p: { x: number; y: number }) => {
      const c = ctx(s, from, p);
      return {
        ...c, modifiers: { ...c.modifiers, shift },
        drag: { ...c.drag!, affordance: { ...c.drag!.affordance!, anchor: { x: side, y: side } } },
      } as InvocationCtx;
    };
    const invoker = resizeAction.invoker!;
    if (invoker.timing !== 'ongoing') throw new Error('expected ongoing');
    const handle = invoker.start(at(from), undefined);
    handle.onMove!(at(to));
    const preview = s.overrides.read(ID)?.pose as RectPose;
    handle.onEnd!(at(to), 'commit');
    const pose = s.get(ID)!.pose as RectPose;
    expect(pose).toEqual(preview);
    return pose;
  }
  const RECT = { x: 0, y: 0, width: 100, height: 50 };

  it('keeps the aspect Shift holds, measured with the stroke', () => {
    // Drawn 110 × 60; half of it on the far side is 55 × 30, from (-5, -5).
    const pose = run({ pose: RECT }, 'min', { x: 105, y: 55 }, { x: -60, y: -35 }, true);
    for (const [k, v] of Object.entries({ x: -10, y: -10, width: -45, height: -20 })) expect(pose[k as 'x']).toBeCloseTo(v, 9);
  });

  it('holds the far stroke edges from the opposite handle too', () => {
    const pose = run({ pose: RECT }, 'max', { x: -5, y: -5 }, { x: 135, y: 75 });
    // Drawn from (105, 55) to (135, 75).
    expect(pose).toMatchObject({ x: 130, y: 70, width: -20, height: -10 });
  });

  it('comes back to its own anchored edge where a minimum stops it flipping', () => {
    const pose = run({ pose: RECT, minSize: { width: 20, height: 10 } }, 'min', { x: 105, y: 55 }, { x: -60, y: -35 });
    expect(pose).toMatchObject({ x: 0, y: 0, width: 20, height: 10 });
  });

  it('pins the far stroke corner of a turned rect', () => {
    const start: RectPose = { ...RECT, rotation: 0.5 };
    const inkCorner = (p: RectPose, end: Corner) => {
      const ink = (extent: number, at: number) => (end === 'min' ? at - Math.sign(extent) * 5 : at + extent + Math.sign(extent) * 5);
      const [x, y] = transformPoint(poseFrameOf(p)!, ink(p.width, p.x), ink(p.height, p.y));
      return { x, y };
    };
    const from = inkCorner(start, 'max');
    const held = inkCorner(start, 'min');
    const local = { x: -165, y: -100 };
    const to = {
      x: from.x + local.x * Math.cos(0.5) - local.y * Math.sin(0.5),
      y: from.y + local.x * Math.sin(0.5) + local.y * Math.cos(0.5),
    };
    const pose = run({ pose: start }, 'min', from, to);
    expect(pose.width).toBeCloseTo(-45, 9);
    expect(pose.height).toBeCloseTo(-30, 9);
    expect(inkCorner(pose, 'min').x).toBeCloseTo(held.x, 9);
    expect(inkCorner(pose, 'min').y).toBeCloseTo(held.y, 9);
    expect(inkCorner(pose, 'max').x).toBeCloseTo(to.x, 9);
    expect(inkCorner(pose, 'max').y).toBeCloseTo(to.y, 9);
  });
});
