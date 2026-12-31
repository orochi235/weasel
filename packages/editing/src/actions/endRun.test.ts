/** Move, rotate, and clone end a run whole, whatever the snap session throws, the release holds, or a frame answers. */
import { describe, it, expect } from 'vitest';
import type { InvocationCtx, OngoingHandle, OngoingInvoker, NodeId } from '@weasel-js/routing';
import { createScene, createBareSnapSession, type SnapBegin, type SnapSession } from '@weasel-js/core/engine';
import type { RectPose } from '@weasel-js/core';
import { cloneAction } from './clone/action';
import { moveAction } from './move/action';
import { rotateAction } from './rotate/action';

type Pose = RectPose & { rotation?: number };
type Ctx = { current: ReadonlyMap<string, unknown> };
const NONE = { alt: false, ctrl: false, meta: false, shift: false };
const PRESS = { x: 30, y: 10 };
const ACTIONS = { move: moveAction, rotate: rotateAction, clone: cloneAction };
type Name = keyof typeof ACTIONS;
const NAMES = Object.keys(ACTIONS) as Name[];

/** A 20 by 20 box at the origin, pressed at `PRESS`, with `over` in place of the snap session's methods. */
function rig(name: Name, behavior: object, over: Partial<SnapSession> = {}, params: object = {}) {
  const scene = createScene<object, 'main', Pose>({ systemLayers: [{ id: 'main' }] });
  const a = scene.add({ kind: 'mark', layer: 'main', data: {}, pose: { x: 0, y: 0, width: 20, height: 20, rotation: 0 } });
  const snap = {
    begin(req: SnapBegin): SnapSession {
      const bare = createBareSnapSession(req);
      return { at: (p, m) => bare.at(p, m), angle: (t, m) => bare.angle(t, m), end: () => bare.end(), ...over };
    },
  };
  const deps = { operands: { get: () => [a] as NodeId[], set: () => {} }, scene, snap };
  const at = (x: number, y: number, mods: Partial<typeof NONE> = {}): InvocationCtx => ({
    world: { x, y }, screen: { x, y }, modifiers: { ...NONE, ...mods }, deps,
    drag: { start: PRESS, current: { x, y }, delta: { x: x - PRESS.x, y: y - PRESS.y } },
  }) as unknown as InvocationCtx;
  const start = () => (ACTIONS[name].invoker as OngoingInvoker)
    .start(at(PRESS.x, PRESS.y), { behaviors: [behavior], params } as never) as OngoingHandle;
  return { scene, a, at, start };
}

/** Behavior callbacks that log the run's hooks as they fire. */
const logged = (log: string[]) => ({
  onStart: () => { log.push('start'); },
  onEnd: () => { log.push('end'); },
  onCancel: () => { log.push('cancel'); },
  onSettled: (_: unknown, committed: boolean) => { log.push(`settled ${committed}`); },
});

describe('a snap session whose end throws', () => {
  for (const name of NAMES) {
    for (const reason of ['commit', 'cancel'] as const) {
      it(`leaves no ${name} preview and settles the behaviors on ${reason}`, () => {
        const log: string[] = [];
        const r = rig(name, logged(log), { end: () => { throw new Error('no end'); } });
        const handle = r.start();
        handle.onMove!(r.at(30, 30));
        expect([...handle.previewIds!()!]).toEqual([r.a]);
        expect(() => handle.onEnd!(r.at(30, 30), reason)).toThrow('no end');
        expect([...handle.previewIds!() ?? []]).toEqual([]);
        expect(r.scene.overrides.has(r.a)).toBe(false);
        expect(log.at(-1)).toBe(`settled ${reason === 'commit'}`);
      });
    }
  }
});

describe('a release with other modifiers held than the last move', () => {
  it('holds a move to its axis', () => {
    const r = rig('move', {});
    const handle = r.start();
    handle.onMove!(r.at(70, 15));
    handle.onEnd!(r.at(70, 15, { shift: true }), 'commit');
    expect(r.scene.get(r.a)!.pose).toMatchObject({ x: 40, y: 0 });
  });

  it('holds a clone to its axis', () => {
    const r = rig('clone', {});
    const handle = r.start();
    handle.onMove!(r.at(70, 15));
    handle.onEnd!(r.at(70, 15, { shift: true }), 'commit');
    const copy = [...r.scene.renderOrder()].find((id) => id !== r.a)!;
    expect(r.scene.get(copy)!.pose).toMatchObject({ x: 40, y: 0 });
  });

  it('steps a rotate by 15 degrees', () => {
    const r = rig('rotate', {});
    const handle = r.start();
    const [x, y] = [10 + 20 * Math.cos(0.5), 10 + 20 * Math.sin(0.5)];
    handle.onMove!(r.at(x, y));
    handle.onEnd!(r.at(x, y, { shift: true }), 'commit');
    expect(r.scene.get(r.a)!.pose.rotation).toBeCloseTo(Math.PI / 6, 9);
  });
});

describe('a frame refused as nonfinite', () => {
  /** Answers one frame, once `blow` is set, no scene can hold. */
  const exploding: Record<Name, object> = {
    move: { transform: { kind: 'translate', dx: Infinity, dy: 0 } },
    clone: { transform: { kind: 'translate', dx: Infinity, dy: 0 } },
    rotate: { rotation: Infinity },
  };
  for (const name of NAMES) {
    it(`leaves a ${name}'s ctx.current at the last accepted frame`, () => {
      let blow = false;
      let seen: unknown;
      const read = (ctx: Ctx): unknown => structuredClone(ctx.current.get(r.a as string));
      let accepted: unknown;
      const r = rig(name, {
        onMove: (ctx: Ctx) => {
          if (blow) return exploding[name];
          accepted = read(ctx);
          return undefined;
        },
        onCancel: (ctx: Ctx) => { seen = read(ctx); },
      });
      const handle = r.start();
      handle.onMove!(r.at(30, 30));
      blow = true;
      handle.onMove!(r.at(10, 40));
      handle.onEnd!(r.at(10, 40), 'cancel');
      expect(seen).toEqual(accepted);
    });
  }
});

describe('a release whose last frame throws', () => {
  for (const name of NAMES) {
    it(`cancels and settles a ${name}'s behaviors`, () => {
      const log: string[] = [];
      let calls = 0;
      const r = rig(name, { ...logged(log), onMove: () => { if (++calls > 1) throw new Error('no frame'); } });
      const handle = r.start();
      handle.onMove!(r.at(30, 30));
      expect(() => handle.onEnd!(r.at(10, 40), 'commit')).toThrow('no frame');
      expect(log).toEqual(['start', 'cancel', 'settled false']);
    });
  }
});

describe('a rotate whose start throws', () => {
  it('ends the snap session, cancels and settles the behaviors, and ends the run when onRunStart throws', () => {
    const log: string[] = [];
    const r = rig('rotate', logged(log), { end: () => { log.push('snap end'); } }, {
      onRunStart: () => { throw new Error('no run'); },
      onRunEnd: (committed: boolean) => { log.push(`run end ${committed}`); },
    });
    expect(() => r.start()).toThrow('no run');
    expect(log).toEqual(['start', 'snap end', 'cancel', 'settled false', 'run end false']);
  });
});
