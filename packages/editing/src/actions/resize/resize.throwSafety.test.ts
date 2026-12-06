/** A resize closes what it opened when a host callback throws: its snap session, its preview, and its constraints. */
import { describe, it, expect } from 'vitest';
import type { InvocationCtx, OngoingHandle } from '@weasel-js/routing';
import { createScene, createBareSnapSession, type SnapBegin, type SnapSession } from '@weasel-js/core/engine';
import type { NodeId } from '@weasel-js/core';
import type { ResizePolicy } from '@weasel-js/core/engine';
import { resizeAction } from './action';

type Pose = { x: number; y: number; width: number; height: number };

/** The `snap` dep's session, logging its begin and end, with `over` in place of its own methods. */
function loggedSnap(log: string[], over: Partial<SnapSession> = {}) {
  return {
    begin(req: SnapBegin): SnapSession {
      log.push('snap begin');
      const bare = createBareSnapSession(req);
      return {
        at: (p, mods) => bare.at(p, mods),
        angle: (t, mods) => bare.angle(t, mods),
        end: () => { log.push('snap end'); bare.end(); },
        ...over,
      };
    },
  };
}

/** Constraint callbacks that log the run's hooks as they fire. */
function loggedConstraint(log: string[]) {
  return {
    onStart: () => { log.push('start'); },
    onEnd: () => { log.push('end'); },
    onCancel: () => { log.push('cancel'); },
    onSettled: (_: unknown, committed: boolean) => { log.push(`settled ${committed}`); },
  };
}

function rig(policy: Partial<ResizePolicy<unknown>>, snap: unknown) {
  const scene = createScene<{ kind: string }, 'main', Pose>({ systemLayers: [{ id: 'main', visible: true, locked: false }] });
  const a = scene.add({ kind: 'mark', layer: 'main', pose: { x: 0, y: 0, width: 100, height: 100 }, data: { kind: 'rect' } });
  const at = (x: number, y: number, shift = false) => ({
    world: { x, y },
    screen: { x: 0, y: 0 },
    modifiers: { alt: false, ctrl: false, meta: false, shift },
    deps: {
      operands: { get: () => [a] as NodeId[] },
      scene,
      snap,
      resizePolicy: { constraints: [], expandIds: (ids: string[]) => ids, ...policy },
    },
    drag: {
      start: { x: 100, y: 100 },
      current: { x, y },
      delta: { x: x - 100, y: y - 100 },
      affordance: { kind: 'handle:bottom-right', anchor: { x: 'min', y: 'min' } },
    },
  }) as unknown as InvocationCtx;
  const start = (): OngoingHandle => {
    const inv = resizeAction.invoker;
    if (!inv || inv.timing !== 'ongoing') throw new Error('expected ongoing');
    return inv.start(at(100, 100), undefined);
  };
  return { scene, a, at, start };
}

describe('resize — a start that throws', () => {
  it('ends the snap session, cancels and settles the constraints, and ends the run when onRunStart throws', () => {
    const log: string[] = [];
    const onRunStart = () => { throw new Error('no run'); };
    const onRunEnd = (committed: boolean) => { log.push(`run end ${committed}`); };
    const r = rig({ constraints: [loggedConstraint(log)] as never, onRunStart, onRunEnd }, loggedSnap(log));
    expect(() => r.start()).toThrow('no run');
    expect(log).toEqual(['snap begin', 'start', 'snap end', 'cancel', 'settled false', 'run end false']);
  });

  it('ends the snap session when a constraint start throws', () => {
    const log: string[] = [];
    const broken = { onStart: () => { throw new Error('no start'); } };
    const r = rig({ constraints: [broken] as never }, loggedSnap(log));
    expect(() => r.start()).toThrow('no start');
    expect(log).toEqual(['snap begin', 'snap end']);
  });
});

describe('resize — a snap session whose end throws', () => {
  for (const reason of ['commit', 'cancel'] as const) {
    it(`drops the preview, settles the constraints, and ends the run on ${reason}`, () => {
      const log: string[] = [];
      const onRunEnd = (committed: boolean) => { log.push(`run end ${committed}`); };
      const snap = loggedSnap(log, { end: () => { throw new Error('no end'); } });
      const r = rig({ constraints: [loggedConstraint(log)] as never, onRunEnd }, snap);
      const handle = r.start();
      handle.onMove?.(r.at(150, 150));
      expect(r.scene.overrides.has(r.a)).toBe(true);
      expect(() => handle.onEnd?.(r.at(150, 150), reason)).toThrow('no end');
      expect(r.scene.overrides.has(r.a)).toBe(false);
      expect(log.slice(-2)).toEqual([`settled ${reason === 'commit'}`, `run end ${reason === 'commit'}`]);
    });
  }
});

describe('resize — a release whose last frame throws', () => {
  it('cancels and settles the constraints', () => {
    const log: string[] = [];
    let calls = 0;
    const snap = loggedSnap(log, {
      at: (p) => {
        if (++calls > 1) throw new Error('no frame');
        return { point: p, held: false, marks: [] };
      },
    });
    const r = rig({ constraints: [loggedConstraint(log)] as never }, snap);
    const handle = r.start();
    handle.onMove?.(r.at(150, 150));
    expect(() => handle.onEnd?.(r.at(160, 160), 'commit')).toThrow('no frame');
    expect(log).toEqual(['snap begin', 'start', 'cancel', 'snap end', 'settled false']);
  });
});
