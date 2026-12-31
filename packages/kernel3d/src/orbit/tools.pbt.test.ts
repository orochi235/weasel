/**
 * The camera actions through long runs of gestures, stateful: orbit, pan, and pinch drags of many moves, with wheel
 * dollies, homes (one camera, set again and again), and cameras set from outside landing between them, against a
 * host whose camera lands at once and one whose camera lands only on its next render. After every move the gesture
 * has written its step of the camera it began on, rebased onto any camera another writer set that the host has shown
 * it, and a gesture nothing else wrote during ends where one move to its last input would have put it.
 */
import { describe, expect, it } from 'vitest';
import * as fc from 'fast-check';
import type { ActionDeps, ImmediateInvoker, InvocationCtx, OngoingInvoker } from '@weasel-js/routing';
import { createCamera, dollyToward, orbitBy, panBy, sameCamera, type Camera3d } from './camera';
import type { Camera3dDep } from './cameraDep';
import { camera, runs, tally, timeoutFor } from '../pbt.fixture';
import { DOLLY_RATE, ORBIT_RATE, cameraDollyAction, cameraHomeAction, cameraOrbitAction, cameraPanAction, cameraPinchDollyAction } from './tools';

const RUNS = 150;
const T = timeoutFor(RUNS, 20);
const PANE = { width: 800, height: 600 };
const NO_MODS = { alt: false, ctrl: false, meta: false, shift: false };

type Kind = 'orbit' | 'pan' | 'pinch';
type Cmd =
  | { t: 'start'; kind: Kind; spread: number; at: { x: number; y: number } }
  | { t: 'move'; x: number; y: number; spread: number }
  | { t: 'wheel'; deltaY: number; x: number; y: number }
  | { t: 'home' }
  | { t: 'set'; camera: Camera3d }
  | { t: 'render' }
  | { t: 'end' };

const d = fc.double({ min: -600, max: 600, noNaN: true });
const spread = fc.double({ min: 10, max: 400, noNaN: true });
const point = fc.record({ x: fc.double({ min: 0, max: 800, noNaN: true }), y: fc.double({ min: 0, max: 600, noNaN: true }) });
const cmd: fc.Arbitrary<Cmd> = fc.oneof(
  { weight: 2, arbitrary: fc.record({ t: fc.constant('start' as const), kind: fc.constantFrom<Kind>('orbit', 'pan', 'pinch'), spread, at: point }) },
  { weight: 8, arbitrary: fc.record({ t: fc.constant('move' as const), x: d, y: d, spread }) },
  { weight: 2, arbitrary: fc.record({ t: fc.constant('wheel' as const), deltaY: fc.double({ min: -300, max: 300, noNaN: true }), x: point.map((p) => p.x), y: point.map((p) => p.y) }) },
  { weight: 1, arbitrary: fc.constant({ t: 'home' as const }) },
  { weight: 2, arbitrary: camera.map((c) => ({ t: 'set' as const, camera: c })) },
  { weight: 3, arbitrary: fc.constant({ t: 'render' as const }) },
  { weight: 1, arbitrary: fc.constant({ t: 'end' as const }) },
);

/** A host's camera: `lagging`, a `set` lands only on the next render, the last one set winning; `copies`, each read is an
 *  object of its own. */
function hostOf(start: Camera3d, lagging: boolean, home: Camera3d, copies = false) {
  let shown = start;
  let pending = start;
  const dep: Camera3dDep = {
    get: () => (copies ? { ...shown, target: { ...shown.target } } : shown),
    set: (c) => { pending = c; if (!lagging) shown = c; },
    size: () => PANE,
    home: () => home,
  };
  return { dep, render: () => { shown = pending; }, last: () => pending };
}

/** What the gesture in hand should write: its step of the camera it rebased onto last, from the input it had reached then. */
interface Model {
  kind: Kind;
  origin: Camera3d;
  from: { x: number; y: number } | number;
  reached: { x: number; y: number } | number;
  start: Camera3d;
  /** This gesture's writes from the last one the host showed on. The camera it began on is not among them: another
   *  writer may set it again. */
  mine: Camera3d[];
  /** What the host showed at the previous move, or at the start. */
  shown: Camera3d;
  at: { x: number; y: number };
  startSpread: number;
  touched: boolean;
  /** What the host shows if nothing but this gesture has written. */
  last: Camera3d;
}

function stepOf(m: Model, input: { x: number; y: number } | number): Camera3d {
  if (m.kind === 'pinch') return dollyToward(m.origin, (input as number) / (m.from as number), m.at, PANE);
  const p = input as { x: number; y: number };
  const f = m.from as { x: number; y: number };
  const dx = p.x - f.x, dy = p.y - f.y;
  return m.kind === 'orbit' ? orbitBy(m.origin, -dx * ORBIT_RATE, dy * ORBIT_RATE) : panBy(m.origin, dx, dy, PANE.height);
}

type Handle = { onMove?(m: InvocationCtx): void };

const ctxOf = (deps: ActionDeps, more: Partial<InvocationCtx> = {}) =>
  ({ world: { x: 0, y: 0 }, screen: { x: 0, y: 0 }, modifiers: NO_MODS, deps, ...more }) as InvocationCtx;

describe('the camera actions through long runs of gestures, stateful', () => {
  it('write each move\'s step of the camera they began on or rebased onto, against a model', async () => {
    const seen = tally();
    await fc.assert(fc.property(camera, camera, fc.boolean(), fc.boolean(), fc.array(cmd, { minLength: 10, maxLength: 80 }), (c0, homeCam, lagging, copies, cmds) => {
      const host = hostOf(c0, lagging, homeCam, copies);
      const deps = { camera3d: host.dep } as unknown as ActionDeps;
      let handle: Handle | null = null;
      let m: Model | null = null;
      for (const c of cmds) {
        if (c.t === 'start') {
          const action = c.kind === 'orbit' ? cameraOrbitAction : c.kind === 'pan' ? cameraPanAction : cameraPinchDollyAction;
          const start = host.dep.get();
          handle = (action.invoker as OngoingInvoker).start(ctxOf(deps, c.kind === 'pinch' ? { multiTouch: { spread: c.spread, centroid: c.at } } as Partial<InvocationCtx> : {})) as unknown as Handle;
          const zero = c.kind === 'pinch' ? 1 : { x: 0, y: 0 };
          m = { kind: c.kind, origin: start, from: zero, reached: zero, start, mine: [], shown: start, last: start, at: c.at, startSpread: c.spread, touched: false };
          seen.count(`start ${c.kind}`);
        } else if (c.t === 'move' && handle && m) {
          const now = host.dep.get();
          const input = m.kind === 'pinch' ? m.startSpread / c.spread : { x: c.x, y: c.y };
          // A host that shows every set at once was written by another since the last move exactly when it shows
          // something else; one that lags can only be read by what it shows: a camera this gesture has no write of
          // still to land and it had not shown at the last move. Cameras compare by value.
          const { shown, last } = m;
          const own = m.mine.findIndex((c) => sameCamera(c, now));
          if (own >= 0) m.mine = m.mine.slice(own);
          if (lagging ? own < 0 && !sameCamera(now, shown) : !sameCamera(now, last)) {
            m.origin = now;
            m.from = m.reached;
            m.touched = true;
            m.mine = [];
            seen.count('rebased');
          }
          m.shown = now;
          handle.onMove!(ctxOf(deps, m.kind === 'pinch'
            ? { multiTouch: { pinch: { currentSpread: c.spread } } } as Partial<InvocationCtx>
            : { drag: { screenDelta: { x: c.x, y: c.y } } } as Partial<InvocationCtx>));
          const want = stepOf(m, input);
          expect(host.last()).toEqual(want);
          m.last = host.last();
          m.mine.push(m.last);
          m.reached = input;
          if (!m.touched) {
            // Nothing else wrote: one move straight to this input, from the camera it began on, lands the same.
            const fresh = hostOf(m.start, false, homeCam);
            const freshDeps = { camera3d: fresh.dep } as unknown as ActionDeps;
            const action = m.kind === 'orbit' ? cameraOrbitAction : m.kind === 'pan' ? cameraPanAction : cameraPinchDollyAction;
            const one = (action.invoker as OngoingInvoker).start(ctxOf(freshDeps, m.kind === 'pinch' ? { multiTouch: { spread: m.startSpread, centroid: m.at } } as Partial<InvocationCtx> : {})) as { onMove(m: InvocationCtx): void };
            one.onMove(ctxOf(freshDeps, m.kind === 'pinch'
              ? { multiTouch: { pinch: { currentSpread: c.spread } } } as Partial<InvocationCtx>
              : { drag: { screenDelta: { x: c.x, y: c.y } } } as Partial<InvocationCtx>));
            expect(fresh.last()).toEqual(host.last());
            seen.count('untouched move');
          }
        } else if (c.t === 'wheel') {
          (cameraDollyAction.invoker as ImmediateInvoker).run(deps, { deltaY: c.deltaY, clientX: c.x, clientY: c.y });
        } else if (c.t === 'home') {
          (cameraHomeAction.invoker as ImmediateInvoker).run(deps);
        } else if (c.t === 'set') {
          host.dep.set(c.camera);
        } else if (c.t === 'render') {
          host.render();
        } else if (c.t === 'end') {
          handle = null;
          m = null;
        }
      }
    }), runs(RUNS));
    for (const k of ['start orbit', 'start pan', 'start pinch', 'rebased', 'untouched move']) seen.atLeast(k, 20);
  }, T);

  it('dolly by the wheel about the point under it, at the rate asked for', async () => {
    await fc.assert(fc.property(camera, fc.double({ min: -300, max: 300, noNaN: true }), point, (c0, deltaY, at) => {
      const host = hostOf(c0, false, createCamera({}));
      const out = (cameraDollyAction.invoker as ImmediateInvoker).run({ camera3d: host.dep } as unknown as ActionDeps, { deltaY, clientX: at.x, clientY: at.y });
      const factor = Math.exp(deltaY * DOLLY_RATE);
      if (factor === 1) {
        expect(out).toBe('pass');
        return;
      }
      expect(host.last()).toEqual(dollyToward(c0, factor, at, PANE));
    }), runs(RUNS));
  }, T);
});

