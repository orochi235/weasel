import type { MutableGestureContext } from '../../../actions/mutableGestureContext';
import { describe, expect, it } from 'vitest';
import { renderHook } from '@testing-library/react';
import { createScene, effectivePose } from '@weasel-js/core/engine';
import type { RectPose, GestureContext, MoveAdapter } from '@weasel-js/core/engine';
import { moveGestureAdapter } from '../../../actions/move/gestureAdapter';
import { moveEndForTests as moveEnd } from '@weasel-js/core/test-seams';
import { momentum, tweenPose, type MomentumOptions } from '@weasel-js/core';
import { useAnimator } from '@weasel-js/animator/react';

function makeClock() {
  let now = 0;
  const cbs = new Map<number, (t: number) => void>();
  let h = 1;
  return {
    now: () => now,
    requestFrame: (cb: (t: number) => void) => { const id = h++; cbs.set(id, cb); return id; },
    cancelFrame: (id: number) => cbs.delete(id),
    advance: (dt: number) => { now += dt; const due = [...cbs.values()]; cbs.clear(); for (const cb of due) cb(now); },
  };
}

const at = (x: number, y = 0): RectPose => ({ x, y, width: 10, height: 10 });

/**
 * The three adapters a coast can run over: one with pose targets (a scene-backed one), one that
 * only previews, and one that can only write the document.
 */
type Path = 'targets' | 'preview' | 'write';
const PATHS: readonly Path[] = ['targets', 'preview', 'write'];

/** A real scene holding `count` nodes 100 apart, and a momentum behavior over the `path` adapter. */
function setup(path: Path, count = 1, opts: Partial<MomentumOptions> = {}, starts?: readonly RectPose[]) {
  const clock = makeClock();
  const { result } = renderHook(() => useAnimator(clock));
  const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  const ids = Array.from({ length: count }, (_, i) => scene.add({ kind: 'mark', layer: 'main', pose: starts?.[i] ?? at(i * 100), data: {} }) as string);
  const full = moveGestureAdapter(scene, (ops, label, self) => scene.applyBatch(ops, label, self));
  const adapter: MoveAdapter<{ id: string }, RectPose> = path === 'targets'
    ? full
    : path === 'preview'
      ? { ...full, poseTarget: undefined }
      : { ...full, poseTarget: undefined, previewPoses: undefined };
  const beh = momentum<RectPose>({ animator: result.current, threshold: 0, friction: 0.5, now: clock.now, ...opts });
  const entries = scene.historyEntries().length;
  /** Drag every node 20 right in 16ms and let go, moving at (`vx`, `vy`) a second. */
  const flick = (vx = 1250, vy = 0) => {
    const origin = new Map(ids.map((id) => [id, scene.get(id as never)!.pose]));
    const current = new Map(ids.map((id) => {
      const o = origin.get(id)!;
      return [id, at(o.x + vx * 0.016, o.y + vy * 0.016)];
    }));
    const ctx: MutableGestureContext<GestureContext<RectPose>> = {
      draggedIds: ids,
      origin,
      current,
      snap: null,
      modifiers: { shift: false, alt: false, ctrl: false, meta: false },
      pointer: { worldX: 0, worldY: 0, clientX: 0, clientY: 0 },
      view: null,
      adapter: adapter as never,
      scratch: {},
    };
    beh.onStart?.(ctx);
    clock.advance(16);
    ctx.pointer = { worldX: vx * 0.016, worldY: vy * 0.016, clientX: 0, clientY: 0 };
    beh.onMove?.(ctx, { kind: 'translate', dx: 0, dy: 0 });
    return { ctx, answer: beh.onEnd?.(ctx, moveEnd()) };
  };
  const settle = (dt = 16): void => {
    for (let i = 0; i < 4000 && result.current.isActive(); i++) clock.advance(dt);
    clock.advance(dt);
  };
  const stored = (id: string) => scene.get(id as never)!.pose;
  const shown = (id: string) => effectivePose(scene, scene.get(id as never)!);
  const recorded = () => scene.historyEntries().slice(entries).map((e) => e.label);
  return { clock, animator: result.current, scene, ids, adapter, beh, flick, settle, stored, shown, recorded };
}

describe('momentum: a coast canceled as its decay starts', () => {
  for (const path of PATHS) {
    it(`halts where it was let go and records the flick, over the ${path} adapter`, () => {
      const { animator, scene, ids, flick, stored, recorded } = setup(path);
      const unwatch = animator.watch((e) => { if (e.type === 'start') animator.cancelAll(); });
      flick();
      unwatch();
      expect(animator.isActive()).toBe(false);
      expect(stored(ids[0]!).x).toBeCloseTo(20, 6);
      expect(scene.overrides.has(ids[0] as never)).toBe(false);
      expect(recorded()).toEqual(['flick']);
    });
  }

  it('lets the other nodes of a flick over pose targets coast on when the first is canceled as it starts', () => {
    const { animator, ids, flick, settle, stored, recorded } = setup('targets', 2);
    let first = true;
    const unwatch = animator.watch((e) => {
      if (e.type === 'start' && first) {
        first = false;
        animator.cancelKey(`pose:${ids[0]!}`);
      }
    });
    flick();
    unwatch();
    expect(animator.isActive()).toBe(true);
    expect(recorded()).toEqual([]);
    settle();
    expect(stored(ids[0]!).x).toBeCloseTo(20, 6);
    expect(stored(ids[1]!).x).toBeGreaterThan(130);
    expect(recorded()).toEqual(['flick']);
  });
});

describe('momentum over an adapter that can only write the document', () => {
  it('records the flick as one step that undo takes back to the press, and redo to the rest', () => {
    const { scene, ids, flick, settle, stored, recorded } = setup('write');
    flick();
    settle();
    const rest = stored(ids[0]!).x;
    expect(rest).toBeGreaterThan(20);
    expect(recorded()).toEqual(['flick']);
    scene.undo();
    expect(stored(ids[0]!).x).toBe(0);
    scene.redo();
    expect(stored(ids[0]!).x).toBe(rest);
  });
});

describe('momentum over pose targets, stopped after another writer', () => {
  /** A node moved once and then flicked, so an undo before the flick lands takes back the move. */
  const movedThenFlicked = () => {
    const s = setup('targets');
    const a = s.ids[0]!;
    s.scene.setPose(a as never, at(0, 30));
    const { ctx } = s.flick();
    s.clock.advance(16);
    s.clock.advance(16);
    s.scene.undo();
    return { ...s, a, ctx };
  };

  it('leaves an undo before the next frame alone when the node is grabbed again', () => {
    const { beh, ctx, a, stored, recorded, animator } = movedThenFlicked();
    beh.onStart?.({ ...ctx, draggedIds: [a], scratch: {} });
    expect(stored(a)).toEqual(at(0));
    expect(recorded()).not.toContain('flick');
    expect(animator.isActive()).toBe(false);
  });

  it('leaves an undo before the next frame alone when its pose key is canceled', () => {
    const { animator, a, stored, recorded } = movedThenFlicked();
    animator.cancelKey(`pose:${a}`);
    expect(stored(a)).toEqual(at(0));
    expect(recorded()).not.toContain('flick');
  });

  it('leaves out of the flick an edit to a node that stopped while another still travels', () => {
    const { clock, scene, ids, flick, beh, stored, recorded } = setup('targets', 2, { bounds: { x: 0, y: 0, width: 200, height: 1000 } });
    const [a, b] = [ids[0]!, ids[1]!];
    const { ctx } = flick();
    for (let i = 0; i < 6; i++) clock.advance(16);
    // b, released nearer the edge, met it; a travels on.
    expect(stored(b).x).toBeCloseTo(200, 6);
    expect(stored(a).x).toBeLessThan(200);
    scene.setPose(b as never, at(300, 50));
    beh.onStart?.({ ...ctx, draggedIds: [a], scratch: {} });
    expect(recorded().at(-1)).toBe('flick');
    scene.undo();
    expect(stored(a)).toEqual(at(0));
    expect(stored(b)).toEqual(at(300, 50));
  });
});

describe('momentum: a tween of a coasting node back to where the drag began', () => {
  for (const path of ['targets', 'preview'] as const) {
    for (const recordOp of [false, true]) {
      it(`ends the coast over the ${path} adapter, recordOp ${String(recordOp)}`, () => {
        const { clock, animator, scene, ids, adapter, flick, settle, stored, shown, recorded } = setup(path);
        const a = ids[0]!;
        flick();
        clock.advance(16);
        clock.advance(16);
        tweenPose(animator, adapter as never, { id: a, to: at(0), ms: 100, recordOp });
        settle();
        expect(stored(a)).toEqual(at(0));
        expect(shown(a)).toEqual(at(0));
        expect(scene.overrides.has(a as never)).toBe(false);
        expect(recorded()).not.toContain('flick');
      });
    }
  }
});

describe('momentum: where a coast meets its bounds', () => {
  const rest = (path: Path, dt: number, opts: Partial<MomentumOptions>, start: RectPose, vx: number, vy: number) => {
    const s = setup(path, 1, opts, [start]);
    s.flick(vx, vy);
    s.settle(dt);
    return s.stored(s.ids[0]!);
  };

  it('stops a diagonal flick at its first contact with the edge, on either path and at any frame rate', () => {
    const opts = { bounds: { x: 0, y: 0, width: 100, height: 1000 } };
    // Released at (80, 20) heading down and right at 45°: the path meets x = 100 at y = 40.
    for (const path of ['targets', 'preview', 'write'] as const) {
      for (const dt of [16, 33]) {
        const p = rest(path, dt, opts, at(60, 0), 1250, 1250);
        expect(p.x).toBeCloseTo(100, 6);
        expect(p.y).toBeCloseTo(40, 6);
      }
    }
  });

  it('under continue, stops the axis that met the edge and lets the other run on alike on both paths', () => {
    const opts = { bounds: { x: 0, y: 0, width: 100, height: 100000 }, boundary: 'continue' as const };
    const rests = (['targets', 'preview'] as const).flatMap((path) => [16, 33].map((dt) => rest(path, dt, opts, at(60, 0), 1250, 1250)));
    for (const p of rests) {
      expect(p.x).toBeCloseTo(100, 6);
      // A relaunched decay picks up at the frame, so the paths agree to within a unit of 1800.
      expect(Math.abs(p.y - rests[0]!.y)).toBeLessThan(1);
    }
    expect(rests[0]!.y).toBeGreaterThan(40);
  });

  for (const boundary of ['stop', 'continue'] as const) {
    it(`coasts in a flick released outside heading in, alike on both paths, under ${boundary}`, () => {
      const opts = { bounds: { x: 0, y: 0, width: 1000, height: 1000 }, boundary };
      // Released at (-10, 0): outside, moving right.
      const rests = (['targets', 'preview'] as const).map((path) => rest(path, 16, opts, at(-30, 0), 1250, 0));
      expect(rests[0]!.x).toBeGreaterThan(100);
      expect(rests[1]!.x).toBeCloseTo(rests[0]!.x, 6);
    });

    it(`rests on the edge a flick released outside heading out, under ${boundary}`, () => {
      const opts = { bounds: { x: 0, y: 0, width: 1000, height: 1000 }, boundary };
      for (const path of ['targets', 'preview'] as const) {
        expect(rest(path, 16, opts, at(-10, 0), -1250, 0).x).toBe(0);
      }
    });
  }
});
