import { describe, expect, it } from 'vitest';
import { createHostedAnimator, createTarget } from '@weasel-js/animator';
import type { Dims, MoveBehavior, RectPose as Pose } from '@weasel-js/core';
import { FLICK_BLOCK, FLICK_COAST_MS, createFlick } from '../animation/flickToGrid';

type Ctx = Parameters<NonNullable<MoveBehavior<Pose>['onStart']>>[0];
type End = Parameters<NonNullable<MoveBehavior<Pose>['onEnd']>>[1];

const at = (x: number, y = 60): Pose => ({ x, y, width: FLICK_BLOCK, height: FLICK_BLOCK });

/** A flick on a hosted animator whose frames the test runs, released at `x` moving right at `speed` px/ms. */
function setup(speed = 1) {
  let clock = 0;
  const hosted = createHostedAnimator({ now: () => clock, requestFrame: () => {} });
  const { animator } = hosted;
  let area: Dims = { width: 600, height: 160 };
  const flick = createFlick({
    animator,
    tracker: { reset: () => {}, record: () => {}, getVelocity: () => ({ vx: speed, vy: 0 }) },
    area: () => area,
  });
  let committed = at(60);
  const target = createTarget<Pose>({ get: () => committed, set: (v) => { committed = v; } });
  const recorded: unknown[] = [];
  const ctx = (release: Pose) => ({
    draggedIds: ['block'],
    origin: new Map([['block', at(60)]]),
    current: new Map([['block', release]]),
    pointer: { worldX: release.x, worldY: release.y },
    scratch: {},
    adapter: { poseTarget: () => target, applyOps: (ops: unknown[]) => recorded.push(...ops) },
  }) as unknown as Ctx;
  const release = (x: number) => {
    const c = ctx(at(x));
    flick.behavior.onStart!(c);
    committed = at(x);
    flick.behavior.onEnd!(c, { answered: false } as End);
  };
  /** Runs frames 16 ms apart until the clock reads `t`. */
  const runTo = (t: number) => {
    while (clock < t) {
      clock = Math.min(t, clock + 16);
      hosted.tick(clock);
    }
  };
  return { animator, flick, release, runTo, resize: (next: Dims) => { area = next; }, recorded, ctx };
}

describe('the flick coast', () => {
  it('chooses no cell until the animator has run the coast, however long a pause held it', () => {
    const { animator, flick, release, runTo } = setup();
    animator.pause();
    release(400);
    runTo(500);
    expect(flick.aim()).toBeNull();
    animator.resume();
    runTo(500 + FLICK_COAST_MS - 20);
    expect(flick.aim()).toBeNull();
    runTo(500 + FLICK_COAST_MS + 20);
    expect(flick.aim()).not.toBeNull();
  });

  it('stretches with the animator\'s time scale', () => {
    const { animator, flick, release, runTo } = setup();
    animator.setTimeScale(0.5);
    release(400);
    runTo(FLICK_COAST_MS * 2 - 40);
    expect(flick.aim()).toBeNull();
    runTo(FLICK_COAST_MS * 2 + 40);
    expect(flick.aim()).not.toBeNull();
  });

  it('leaves nothing pending on the animator once it lands early, a new drag starts, or the demo goes', () => {
    const slow = setup(0);
    slow.release(400);
    slow.runTo(48);
    expect(slow.animator.isActive()).toBe(false);
    expect(slow.recorded).toHaveLength(1);

    const redragged = setup();
    redragged.release(400);
    redragged.runTo(32);
    redragged.flick.behavior.onStart!(redragged.ctx(at(420)));
    expect(redragged.animator.isActive()).toBe(false);

    const gone = setup();
    gone.release(400);
    gone.runTo(32);
    gone.flick.stop();
    expect(gone.animator.isActive()).toBe(false);
  });
});

describe('a resize', () => {
  it('re-aims a spring at the cell it first chose once the stage is wide enough again', () => {
    const { flick, release, runTo, resize } = setup();
    release(400);
    runTo(FLICK_COAST_MS + 20);
    const first = flick.aim()!;
    expect(first.x).toBeGreaterThan(240);
    resize({ width: 300, height: 160 });
    flick.resized(undefined);
    expect(flick.aim()).toEqual({ x: 240, y: first.y });
    resize({ width: 600, height: 160 });
    flick.resized(undefined);
    expect(flick.aim()).toEqual(first);
  });

  it('moves a resting block the stage no longer holds to the nearest cell that fits, and one it holds nowhere', () => {
    const { flick, resize } = setup();
    resize({ width: 300, height: 160 });
    const placed: Pose[] = [];
    flick.resized({ pose: at(540), place: (pose) => placed.push(pose) });
    flick.resized({ pose: at(180), place: (pose) => placed.push(pose) });
    expect(placed).toEqual([at(240)]);
  });

  it('leaves a block being dragged alone', () => {
    const { flick, resize, ctx } = setup();
    flick.behavior.onStart!(ctx(at(540)));
    resize({ width: 300, height: 160 });
    const placed: Pose[] = [];
    flick.resized({ pose: at(540), place: (pose) => placed.push(pose) });
    expect(placed).toEqual([]);
  });
});
