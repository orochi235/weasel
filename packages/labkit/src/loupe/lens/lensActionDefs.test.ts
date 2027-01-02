import { effectivePose } from '@weasel-js/core';
import {
  type Action,
  type ActionDeps,
  ActionDisabledReason,
  type InvocationCtx,
} from '@weasel-js/routing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { requireValue } from '../../testing/require';
import {
  createLensActions,
  createLoupeKeymap,
  LENS_ACTION_IDS,
  MAX_LENSES,
  QUICK_TAP_MS,
} from './lensActionDefs';
import { createLensApi, lensClient } from './lensApi';
import { lensApiFixture, PIXELS_MISSING } from './lensApi.fixture';
import { createLensScene, lensesOf, setLensOps, settingsOf } from './lensScene';

let api: ReturnType<typeof lensApiFixture>;
let actions: readonly Action[];
const deps = {} as ActionDeps;

const actionOf = (id: string): Action => {
  const a = actions.find((x) => x.id === id);
  if (!a) throw new Error(`no action ${id}`);
  return a;
};

/** As `ActionsRegistry.trigger` runs one: asked first, run only when enabled. */
function trigger(id: string, params?: Record<string, unknown>): boolean {
  const a = actionOf(id);
  if (a.enabled && a.enabled(deps) !== true) return false;
  const invoker = a.invoker;
  if (!invoker || !('run' in invoker)) throw new Error(`${id} is not immediate`);
  invoker.run(deps, params);
  return true;
}

/** As a held binding runs one: started on the press; the returned function is the release. */
function press(id: string): (reason?: 'commit' | 'cancel') => void {
  const invoker = actionOf(id).invoker;
  if (!invoker || !('start' in invoker)) throw new Error(`${id} is not ongoing`);
  const ctx = { deps } as InvocationCtx;
  const { onEnd } = invoker.start(ctx, undefined) ?? {};
  return (reason = 'commit') => onEnd?.(ctx, reason);
}

/** The center a node is drawn at. */
function centerOf(id: string) {
  const p = effectivePose(api.scene, requireValue(api.scene.get(id as never)));
  return { x: p.x + p.width / 2, y: p.y + p.height / 2 };
}

afterEach(() => {
  vi.useRealTimers();
});

beforeEach(() => {
  vi.useFakeTimers();
  api = lensApiFixture();
  actions = createLensActions(api, { opposite: () => 'dark' });
});

describe('lens actions', () => {
  it('declines the ninth lens with a reason', () => {
    for (let i = 0; i < 9; i++) trigger(LENS_ACTION_IDS.add);
    expect(lensesOf(api.scene)).toHaveLength(MAX_LENSES);
    expect(requireValue(actionOf(LENS_ACTION_IDS.add).enabled)(deps)).toMatch(/8 lenses/);
  });

  it('cycles DPR 1×, 2×, 1×|2×', () => {
    trigger(LENS_ACTION_IDS.add);
    const dprs = () => requireValue(settingsOf(api.scene, requireValue(api.current()))).dprs;
    expect(dprs()).toEqual([1]);
    trigger(LENS_ACTION_IDS.dpr);
    expect(dprs()).toEqual([2]);
    trigger(LENS_ACTION_IDS.dpr);
    expect(dprs()).toEqual([1, 2]);
    trigger(LENS_ACTION_IDS.dpr);
    expect(dprs()).toEqual([1]);
  });

  it('declines every lens key but add while no lens is up', () => {
    for (const a of actions) {
      if (a.id === LENS_ACTION_IDS.add) expect(requireValue(a.enabled)(deps)).toBe(true);
      else if (a.id === LENS_ACTION_IDS.quick) expect(a.enabled).toBeUndefined();
      else expect(requireValue(a.enabled)(deps), a.id).toBe(ActionDisabledReason.NotApplicable);
    }
  });

  it('steps the factor by ×2 within 1 and 64', () => {
    trigger(LENS_ACTION_IDS.add);
    const factor = () => requireValue(settingsOf(api.scene, requireValue(api.current()))).factor;
    for (let i = 0; i < 8; i++) trigger(LENS_ACTION_IDS.zoomIn);
    expect(factor()).toBe(64);
    for (let i = 0; i < 8; i++) trigger(LENS_ACTION_IDS.zoomOut);
    expect(factor()).toBe(1);
  });

  it('steps a factor between stops to the stop beside it', () => {
    trigger(LENS_ACTION_IDS.add);
    api.apply(setLensOps(api.scene, 'l0', { factor: 3 }));
    const factor = () => requireValue(settingsOf(api.scene, 'l0')).factor;
    trigger(LENS_ACTION_IDS.zoomIn);
    expect(factor()).toBe(4);
    api.apply(setLensOps(api.scene, 'l0', { factor: 3 }));
    trigger(LENS_ACTION_IDS.zoomOut);
    expect(factor()).toBe(2);
  });

  it('offers Pixels only while the source is available, giving its reason', () => {
    trigger(LENS_ACTION_IDS.add);
    expect(requireValue(actionOf(LENS_ACTION_IDS.pixels).enabled)(deps)).toBe(PIXELS_MISSING);
    // Live is the source already shown, which the action would not change.
    expect(requireValue(actionOf(LENS_ACTION_IDS.live).enabled)(deps)).toBe(
      ActionDisabledReason.NotApplicable,
    );
  });

  it('declines turning on a readout the host cannot draw, giving its reason, but always turns one off', () => {
    api.readoutAvailable = (r) => (r === 'grid' ? true : 'not drawn here');
    trigger(LENS_ACTION_IDS.add);
    const lensId = requireValue(api.current());
    expect(requireValue(actionOf(LENS_ACTION_IDS.token).enabled)(deps)).toBe('not drawn here');
    expect(requireValue(actionOf(LENS_ACTION_IDS.grid).enabled)(deps)).toBe(true);
    api.apply(setLensOps(api.scene, lensId, { readouts: ['token'] }));
    expect(trigger(LENS_ACTION_IDS.token)).toBe(true);
    expect(settingsOf(api.scene, lensId)?.readouts).toEqual([]);
  });

  it('declines the aim the lens already has', () => {
    trigger(LENS_ACTION_IDS.add);
    const aims = () =>
      [LENS_ACTION_IDS.pinned, LENS_ACTION_IDS.follow, LENS_ACTION_IDS.glass].map((id) =>
        requireValue(actionOf(id).enabled)(deps),
      );
    const no = ActionDisabledReason.NotApplicable;
    expect(aims()).toEqual([no, true, true]);
    trigger(LENS_ACTION_IDS.follow);
    expect(aims()).toEqual([true, no, true]);
    trigger(LENS_ACTION_IDS.glass);
    expect(aims()).toEqual([true, true, no]);
  });

  it('declines a setting write that would change nothing, and records no step for it', () => {
    trigger(LENS_ACTION_IDS.add);
    for (let i = 0; i < 8; i++) trigger(LENS_ACTION_IDS.zoomIn);
    const steps = api.scene.history.undoDepth();
    expect(requireValue(actionOf(LENS_ACTION_IDS.zoomIn).enabled)(deps)).toBe(
      ActionDisabledReason.NotApplicable,
    );
    expect(requireValue(actionOf(LENS_ACTION_IDS.clearCompare).enabled)(deps)).toBe(
      ActionDisabledReason.NotApplicable,
    );
    for (const id of [LENS_ACTION_IDS.zoomIn, LENS_ACTION_IDS.clearCompare, LENS_ACTION_IDS.live]) {
      const invoker = actionOf(id).invoker as { run: (d: ActionDeps) => void };
      invoker.run(deps);
    }
    expect(api.scene.history.undoDepth()).toBe(steps);
    expect(requireValue(actionOf(LENS_ACTION_IDS.zoomOut).enabled)(deps)).toBe(true);
  });

  it('closes the current lens whole, and undo brings it back', () => {
    trigger(LENS_ACTION_IDS.add);
    trigger(LENS_ACTION_IDS.add);
    trigger(LENS_ACTION_IDS.close);
    expect(lensesOf(api.scene).map((l) => l.lensId)).toEqual(['l0']);
    expect(api.scene.get('l1:reticle' as never)).toBeUndefined();
    expect(api.scene.get('l1:leader' as never)).toBeUndefined();
    api.scene.history.undo();
    expect(lensesOf(api.scene).map((l) => l.lensId)).toEqual(['l0', 'l1']);
  });

  it('toggles a readout, sets the comparison to the opposite and clears it', () => {
    trigger(LENS_ACTION_IDS.add);
    const s = () => requireValue(settingsOf(api.scene, requireValue(api.current())));
    trigger(LENS_ACTION_IDS.token);
    expect(s().readouts).toEqual(['token']);
    trigger(LENS_ACTION_IDS.token);
    expect(s().readouts).toEqual([]);
    trigger(LENS_ACTION_IDS.opposite);
    expect(s().compare).toBe('dark');
    trigger(LENS_ACTION_IDS.clearCompare);
    expect(s().compare).toBeNull();
  });

  it('switches the current lens to Glass, its reticle set by the body', () => {
    trigger(LENS_ACTION_IDS.add);
    trigger(LENS_ACTION_IDS.glass);
    expect(requireValue(settingsOf(api.scene, 'l0')).aim).toBe('glass');
    expect(requireValue(api.scene.get('l0:reticle' as never)).dependsOn).toEqual(['l0:body']);
  });

  it('lets go of a Follow reticle on the switch to Glass', () => {
    trigger(LENS_ACTION_IDS.add);
    trigger(LENS_ACTION_IDS.follow);
    trigger(LENS_ACTION_IDS.followMove, { clientX: 500, clientY: 500 });
    expect(api.scene.overrides.read('l0:reticle' as never)).toBeDefined();
    trigger(LENS_ACTION_IDS.glass);
    expect(requireValue(settingsOf(api.scene, 'l0')).aim).toBe('glass');
    expect(api.scene.overrides.read('l0:reticle' as never)).toBeUndefined();
  });

  it('opens a Glass lens on the quick key, centered where its reticle lands, and keeps it when let go', () => {
    const release = press(LENS_ACTION_IDS.quick);
    const lensId = requireValue(api.current());
    expect(requireValue(settingsOf(api.scene, lensId)).aim).toBe('glass');
    expect(centerOf(`${lensId}:body`)).toEqual({ x: 100, y: 100 });
    release();
    expect(lensesOf(api.scene)).toHaveLength(1);
  });

  it('carries the lens the real lens API latched with the pointer, whichever lens is focused', () => {
    const body = document.createElement('div');
    Object.defineProperty(body, 'offsetWidth', { value: 400 });
    Object.defineProperty(body, 'offsetHeight', { value: 300 });
    body.getBoundingClientRect = () => new DOMRect(0, 0, 400, 300);
    const focus = { current: null as string | null };
    const real = createLensApi(createLensScene<string>(), {
      body: { current: body },
      pointer: { current: { x: 100, y: 100 } },
      focus,
      sources: { current: {} },
    });
    const followMove = createLensActions(real, { opposite: () => 'dark' }).find(
      (a) => a.id === LENS_ACTION_IDS.followMove,
    );
    const other = real.add({ x: 50, y: 50 });
    real.latchGlass(true);
    const lensId = real.latched();
    if (!followMove || !other || !lensId) throw new Error('no lens or no follow action');
    expect(settingsOf(real.scene, lensId)?.aim).toBe('glass');
    focus.current = other;
    expect(followMove.enabled?.(deps)).toBe(true);
    const invoker = followMove.invoker;
    if (!invoker || !('run' in invoker)) throw new Error('follow is not immediate');
    invoker.run(deps, { clientX: 300, clientY: 200 });
    expect(lensClient(real.scene, lensId, body)?.body).toEqual({ x: 300, y: 200 });
    expect(lensClient(real.scene, other, body)?.reticle).toEqual({ x: 50, y: 50 });
  });

  it('hands the pointer back to the latched lens once an undo takes the carried quick lens away', () => {
    trigger(LENS_ACTION_IDS.add);
    actions = createLensActions({ ...api, latched: () => 'l0' }, { opposite: () => 'dark' });
    const release = press(LENS_ACTION_IDS.quick);
    api.scene.history.undo();
    expect(lensesOf(api.scene)).toHaveLength(1);
    trigger(LENS_ACTION_IDS.followMove, { clientX: 400, clientY: 250 });
    expect(centerOf('l0:reticle')).toEqual({ x: 400, y: 250 });
    release();
  });

  it('opens the quick lens as one undo step', () => {
    const steps = api.scene.history.undoDepth();
    press(LENS_ACTION_IDS.quick)();
    expect(api.scene.history.undoDepth()).toBe(steps + 1);
    api.scene.history.undo();
    expect(lensesOf(api.scene)).toHaveLength(0);
  });

  it('carries the quick lens with the pointer while its key is held, and leaves it where it was let go', () => {
    trigger(LENS_ACTION_IDS.add);
    const release = press(LENS_ACTION_IDS.quick);
    const lensId = requireValue(api.current());
    api.focus('l0');
    expect(trigger(LENS_ACTION_IDS.followMove, { clientX: 400, clientY: 250 })).toBe(true);
    // The body moves, and the reticle Glass derives from it with it: no source circle apart from the lens.
    expect(centerOf(`${lensId}:body`)).toEqual({ x: 400, y: 250 });
    expect(centerOf(`${lensId}:reticle`)).toEqual({ x: 400, y: 250 });
    expect(centerOf('l0:reticle')).toEqual({ x: 100, y: 100 });
    release();
    expect(api.scene.overrides.read(`${lensId}:body` as never)).toBeUndefined();
    expect(centerOf(`${lensId}:body`)).toEqual({ x: 400, y: 250 });
    // Let go, the pointer no longer moves it.
    api.focus(lensId);
    expect(trigger(LENS_ACTION_IDS.followMove, { clientX: 10, clientY: 10 })).toBe(false);
  });

  it('closes the quick lens on a tap of its key, and only that lens', () => {
    trigger(LENS_ACTION_IDS.add);
    press(LENS_ACTION_IDS.quick)();
    expect(lensesOf(api.scene)).toHaveLength(2);
    press(LENS_ACTION_IDS.quick)();
    expect(lensesOf(api.scene)).toHaveLength(1);
    expect(settingsOf(api.scene, 'l0')).not.toBeNull();
  });

  it('drops the hold a tap takes on the quick lens it closes', () => {
    press(LENS_ACTION_IDS.quick)();
    const lensId = requireValue(api.current());
    const release = press(LENS_ACTION_IDS.quick);
    trigger(LENS_ACTION_IDS.followMove, { clientX: 300, clientY: 300 });
    const unfollow = vi.spyOn(api, 'unfollow');
    release();
    expect(lensesOf(api.scene)).toHaveLength(0);
    expect(unfollow).toHaveBeenCalledWith(lensId);
  });

  it('keeps the open quick lens when a quick press of its key is canceled', () => {
    press(LENS_ACTION_IDS.quick)();
    const lensId = requireValue(api.current());
    press(LENS_ACTION_IDS.quick)('cancel');
    expect(lensesOf(api.scene)).toHaveLength(1);
    expect(settingsOf(api.scene, lensId)).not.toBeNull();
  });

  it('leaves an open quick lens where it was when its carry is canceled', () => {
    press(LENS_ACTION_IDS.quick)();
    const lensId = requireValue(api.current());
    const steps = api.scene.history.undoDepth();
    const release = press(LENS_ACTION_IDS.quick);
    trigger(LENS_ACTION_IDS.followMove, { clientX: 300, clientY: 300 });
    vi.advanceTimersByTime(QUICK_TAP_MS);
    release('cancel');
    expect(api.scene.overrides.read(`${lensId}:body` as never)).toBeUndefined();
    expect(centerOf(`${lensId}:body`)).toEqual({ x: 100, y: 100 });
    expect(api.scene.history.undoDepth()).toBe(steps);
  });

  it.each(['glass', 'follow'] as const)(
    'preserves a %s hold on quick carry cancellation',
    (aim) => {
      press(LENS_ACTION_IDS.quick)();
      const lensId = requireValue(api.current());
      if (aim === 'follow') trigger(LENS_ACTION_IDS.follow);
      api.follow({ x: 150, y: 160 }, lensId);
      const release = press(LENS_ACTION_IDS.quick);
      trigger(LENS_ACTION_IDS.followMove, { clientX: 300, clientY: 310 });
      release('cancel');
      const id = aim === 'glass' ? `${lensId}:body` : `${lensId}:reticle`;
      expect(centerOf(id)).toEqual(aim === 'glass' ? { x: 150, y: 160 } : { x: 300, y: 310 });
    },
  );

  it("commits none of another writer's preview when the quick key is let go", () => {
    press(LENS_ACTION_IDS.quick)();
    const lensId = requireValue(api.current());
    const bodyId = `${lensId}:body` as never;
    const stored = requireValue(api.scene.get(bodyId)).pose;
    const drag = api.scene.overrides.hold();
    drag.set([[bodyId, { ...stored, x: stored.x + 50 }]]);
    const release = press(LENS_ACTION_IDS.quick);
    vi.advanceTimersByTime(QUICK_TAP_MS);
    release();
    drag.drop();
    expect(requireValue(api.scene.get(bodyId)).pose).toEqual(stored);
  });

  it("pins a Follow lens without committing another writer's pose on its reticle", () => {
    trigger(LENS_ACTION_IDS.add);
    trigger(LENS_ACTION_IDS.follow);
    const reticleId = 'l0:reticle' as never;
    const stored = requireValue(api.scene.get(reticleId)).pose;
    const other = api.scene.overrides.hold();
    other.set([[reticleId, { ...stored, x: stored.x + 50 }]]);
    trigger(LENS_ACTION_IDS.pinned);
    other.drop();
    expect(requireValue(api.scene.get(reticleId)).pose).toEqual(stored);
  });

  it('pins a Follow lens where it follows the pointer', () => {
    trigger(LENS_ACTION_IDS.add);
    trigger(LENS_ACTION_IDS.follow);
    trigger(LENS_ACTION_IDS.followMove, { clientX: 400, clientY: 250 });
    trigger(LENS_ACTION_IDS.pinned);
    expect(api.scene.overrides.read('l0:reticle' as never)).toBeUndefined();
    expect(centerOf('l0:reticle')).toEqual({ x: 400, y: 250 });
  });

  it('picks the open quick lens up on a long press instead of closing it', () => {
    press(LENS_ACTION_IDS.quick)();
    const lensId = requireValue(api.current());
    const release = press(LENS_ACTION_IDS.quick);
    trigger(LENS_ACTION_IDS.followMove, { clientX: 300, clientY: 300 });
    vi.advanceTimersByTime(QUICK_TAP_MS);
    release();
    expect(lensesOf(api.scene)).toHaveLength(1);
    expect(centerOf(`${lensId}:body`)).toEqual({ x: 300, y: 300 });
  });

  it('opens the compare menu on the current lens', () => {
    trigger(LENS_ACTION_IDS.add);
    trigger(LENS_ACTION_IDS.compareMenu);
    expect(api.openCompareMenu).toHaveBeenCalledWith('l0');
  });

  it('disables the compare menu on a host that has none', () => {
    const { openCompareMenu: _, ...plain } = api;
    actions = createLensActions(plain, { opposite: () => 'dark' });
    trigger(LENS_ACTION_IDS.add);
    expect(actionOf(LENS_ACTION_IDS.compareMenu).enabled?.(deps)).toBe(
      ActionDisabledReason.NotApplicable,
    );
  });
});

describe('createLoupeKeymap', () => {
  it('binds each key under the Alt+L leader with the action id as its binding id', () => {
    const [maybeKeymap, maybeLeader] = createLoupeKeymap(actions);
    const keymap = requireValue(maybeKeymap, 'the keymap');
    const bindings = requireValue(keymap.bindings, "the keymap's bindings");
    const leaderActions = requireValue(requireValue(maybeLeader, 'the leader').actions);
    const bindingFor = (id: string) =>
      requireValue(
        bindings.find((b) => b.actionId === id),
        id,
      );
    const leaderAction = (id: string) =>
      requireValue(
        leaderActions.find((a) => a.id === id),
        id,
      );
    expect(keymap.id).toBe('loupe');
    expect(keymap.presentation?.label).toBe('Loupe');
    const add = bindingFor(LENS_ACTION_IDS.add);
    expect(add.spec).toEqual({ kind: 'key', key: 'l' });
    expect(add.opts?.id).toBe(LENS_ACTION_IDS.add);
    expect(bindingFor(LENS_ACTION_IDS.close).spec).toEqual({
      kind: 'key',
      key: 'L',
      mods: { shift: true },
    });
    expect(leaderAction('keymap.loupe').defaultBinding).toEqual([
      expect.objectContaining({
        spec: { kind: 'key', key: 'L', mods: { alt: true }, code: 'KeyL' },
      }),
    ]);
    expect(bindingFor(LENS_ACTION_IDS.glass).spec).toEqual({ kind: 'key', key: 'b' });
    // The follow hover is no key: it binds outside the keymap.
    expect(bindings.some((b) => b.actionId === LENS_ACTION_IDS.followMove)).toBe(false);
    // The quick key binds outside it too, with no leader before it.
    expect(leaderAction(LENS_ACTION_IDS.quick).defaultBinding).toEqual([
      expect.objectContaining({ spec: { kind: 'keyHeld', key: 'F2' } }),
    ]);
    expect(bindings.some((b) => b.actionId === LENS_ACTION_IDS.quick)).toBe(false);
  });
});
