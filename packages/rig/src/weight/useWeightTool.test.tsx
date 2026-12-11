import { describe, expect, it } from 'vitest';
import { renderHook } from '@testing-library/react';
import { polygonFromPoints, type Path } from '@weasel-js/geom';
import { actionCursor, createToolOptionValues, type Action, type ActionDeps, type ActionTuning, type InvocationCtx, tuneToolOptions } from '@weasel-js/routing';
import { brushRing } from '@weasel-js/cursor';
import type { RenderLayer } from '@weasel-js/core';
import { createScene } from '@weasel-js/core';
import type { NodeId, RectPose } from '@weasel-js/core';
import type { Skin } from '@weasel-js/animator';
import { IDENTITY_JOINT, type Skeleton } from '@weasel-js/animator';
import { createRigEditState, type RigEditState } from '../bone/rigEditState';
import { useWeightTool } from './useWeightTool';
import { POINT_RADIUS_PX } from './weightOverlay';
import { JOINT_RADIUS_PX } from '../bone/boneOverlay';
import { boundsOfPath } from '@weasel-js/geom';
import { KitSettingsProvider, type KitSettingsOverrides } from '@weasel-js/react';
import type { ReactNode } from 'react';
import type { DrawCommand } from '@weasel-js/renderer';

type Data = { skeleton?: Skeleton; skin?: Skin; path?: Path };

const VIEW = { x: 0, y: 0, scale: { x: 1, y: 1 } };
/** In the rig node's box at (100, 100): a at (100, 150), b at (200, 150), c at (300, 150). */
const ARM: Skeleton = {
  joints: [
    { name: 'a', parent: null, bind: { ...IDENTITY_JOINT, x: 0, y: 50 } },
    { name: 'b', parent: 'a', bind: { ...IDENTITY_JOINT, x: 100 } },
    { name: 'c', parent: 'b', bind: { ...IDENTITY_JOINT, x: 100 } },
  ],
};

function setup(settings?: KitSettingsOverrides, initialSkin?: Skin, state: RigEditState = createRigEditState()) {
  const scene = createScene<Data, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  const rig = scene.add({ kind: 'group', layer: 'main', pose: { x: 100, y: 100, width: 200, height: 100 }, data: { skeleton: ARM } });
  const sleeve = scene.add({
    kind: 'mark', layer: 'main', parent: rig, pose: { x: 110, y: 120, width: 180, height: 20 },
    data: { path: polygonFromPoints([{ x: 110, y: 120 }, { x: 190, y: 120 }, { x: 290, y: 120 }, { x: 200, y: 140 }]), ...(initialSkin ? { skin: initialSkin } : {}) },
  });
  let target = rig;
  const { result } = renderHook(() => useWeightTool({ scene: scene as never, rig: () => target, state }), {
    ...(settings ? { wrapper: ({ children }: { children: ReactNode }) => <KitSettingsProvider value={settings}>{children}</KitSettingsProvider> } : {}),
  });
  let view = VIEW;
  const deps = { view: { get: () => view, set: () => {} } } as unknown as ActionDeps;
  const setView = (next: typeof VIEW) => { view = next; };
  const actionOf = (id: string): Action => (result.current.actions ?? []).find((x) => x.id === id)!;
  const ctx = (x: number, y: number, alt: boolean): InvocationCtx => ({
    world: { x, y }, screen: { x, y }, modifiers: { alt, ctrl: false, meta: false, shift: false }, deps,
    drag: { start: { x, y }, current: { x, y }, delta: { x: 0, y: 0 } },
  });
  /** Press at the first point and move through the rest. */
  const stroke = (points: [number, number][], o: {
    alt?: boolean; reason?: 'commit' | 'cancel'; peek?: () => void; turn?: () => void; params?: Record<string, unknown>;
  } = {}) => {
    const action = actionOf('weight.paint');
    if (action.enabled && action.enabled(deps) !== true) return false;
    if (action.invoker?.timing !== 'ongoing') throw new Error('weight.paint is not ongoing');
    const handle = action.invoker.start(ctx(points[0][0], points[0][1], !!o.alt), o.params ? { params: o.params } : undefined);
    o.turn?.();
    for (const [x, y] of points.slice(1)) handle.onMove?.(ctx(x, y, !!o.alt));
    o.peek?.();
    handle.onEnd?.({ ...ctx(0, 0, false), deps: {} as ActionDeps }, o.reason ?? 'commit');
    return true;
  };
  const click = (x: number, y: number, alt = false, params: Record<string, unknown> = {}) => {
    const invoker = actionOf('weight.dab').invoker;
    if (invoker?.timing !== 'immediate') throw new Error('weight.dab is not immediate');
    invoker.run(deps, { ...params, press: { x, y }, mods: { alt } });
  };
  const skin = () => {
    const s = scene.get(sleeve)!.data.skin;
    return s && Object.fromEntries(Object.entries(s).map(([k, v]) => [k, v.map((n) => Math.round(n * 100) / 100)]));
  };
  const layers = result.current.overlay as RenderLayer<unknown>[];
  const painted = (i: number) => layers[i].draw(undefined, VIEW, { width: 400, height: 400, dpr: 1 });
  const setTarget = (id: NodeId) => { target = id; };
  return { scene, rig, state, stroke, click, skin, painted, deps, actionOf, setTarget, setView, tool: result.current };
}

describe('useWeightTool', () => {
  it('paints the active joint onto the points under the brush, as one undo entry', () => {
    const t = setup();
    t.state.setActive('a');
    t.stroke([[110, 120], [190, 132]]);
    // The second dab is 12 from the second point, half the brush's 24.
    expect(t.skin()).toEqual({ a: [1, 1, 0, 1] });
    t.scene.undo();
    expect(t.skin()).toBeUndefined();
  });

  it('covers the ground between two pointer samples far apart', () => {
    const t = setup();
    t.state.setActive('a');
    t.stroke([[110, 120], [290, 120]]);
    expect(t.skin()).toEqual({ a: [1, 1, 1, 1] });
  });

  it('makes a point\'s other joints give way', () => {
    const t = setup();
    t.state.setActive('a');
    t.stroke([[110, 120]]);
    t.state.setActive('b');
    t.stroke([[122, 120]]);
    expect(t.skin()).toEqual({ a: [0.5, 0, 0, 0], b: [0.5, 0, 0, 0] });
  });

  it('brushes a skin whose weights do not sum to 1 by the share each joint shows, never moving it the wrong way', () => {
    const t = setup(undefined, { a: [0.2, 0, 0, 0], b: [0.2, 0, 0, 0] });
    t.state.setActive('a');
    // 16.8 from the first point: a dab of 0.3 there, under a's share of 0.5.
    t.stroke([[126.8, 120]]);
    expect(t.skin()).toEqual({ a: [0.2, 0, 0, 0], b: [0.2, 0, 0, 0] });
    // 19.2 from it: lowering to 0.8 is above a's share, so it stays.
    t.stroke([[129.2, 120]], { alt: true });
    expect(t.skin()).toEqual({ a: [0.2, 0, 0, 0], b: [0.2, 0, 0, 0] });
    t.stroke([[110, 120]]);
    expect(t.skin()).toEqual({ a: [1, 0, 0, 0] });
  });

  it('lowers the active joint with Alt held, handing a point it alone weighs to its parent', () => {
    const t = setup();
    t.state.setActive('a');
    t.stroke([[110, 120]]);
    t.state.setActive('b');
    t.stroke([[110, 120]]);
    t.stroke([[122, 120]], { alt: true });
    expect(t.skin()).toEqual({ a: [0.5, 0, 0, 0], b: [0.5, 0, 0, 0] });
    t.state.setActive('a');
    t.stroke([[122, 120]]);
    t.state.setActive('b');
    t.stroke([[110, 120]], { alt: true });
    expect(t.skin()).toEqual({ a: [1, 0, 0, 0] });
  });

  it('leaves a point a root joint alone weighs to it under Alt', () => {
    const t = setup();
    t.state.setActive('a');
    t.stroke([[110, 120]]);
    t.stroke([[122, 120]], { alt: true });
    expect(t.skin()).toEqual({ a: [1, 0, 0, 0] });
  });

  it('shows a stroke as it is painted and writes nothing until it ends, or at all on a cancel', () => {
    const t = setup();
    t.state.setActive('a');
    const fills = () => t.painted(0).map((c) => (c as { fill: { paint: { color: string } } }).fill.paint.color);
    const cold = fills()[0];
    let during: string[] = [];
    t.stroke([[110, 120]], { reason: 'cancel', peek: () => { during = fills(); } });
    expect(during[0]).not.toBe(cold);
    expect(during[2]).toBe(cold);
    expect(t.skin()).toBeUndefined();
    expect(fills()[0]).toBe(cold);
  });

  it('sizes its point and joint dots from the targets kit settings, else the constants', () => {
    const widths = (cmds: DrawCommand[]) => cmds.filter((c) => c.kind === 'path' && c.fill).map((c) => (c.kind === 'path' ? boundsOfPath(c.path).width : 0));
    const plain = setup();
    expect(new Set(widths(plain.painted(0)))).toEqual(new Set([2 * POINT_RADIUS_PX]));
    expect(new Set(widths(plain.painted(1)))).toEqual(new Set([2 * JOINT_RADIUS_PX]));
    const set = setup({ targets: { weightPointRadiusPx: 6, boneJointRadiusPx: 9 } });
    expect(new Set(widths(set.painted(0)))).toEqual(new Set([12]));
    expect(new Set(widths(set.painted(1)))).toEqual(new Set([18]));
  });

  it('repaints both its overlays when a dot radius kit setting changes', () => {
    const scene = createScene<Data, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
    const rig = scene.add({ kind: 'group', layer: 'main', pose: { x: 0, y: 0, width: 10, height: 10 }, data: { skeleton: ARM } });
    let radius = 4;
    const { result, rerender } = renderHook(() => useWeightTool({ scene: scene as never, rig: () => rig }), {
      wrapper: ({ children }: { children: ReactNode }) => (
        <KitSettingsProvider value={{ targets: { weightPointRadiusPx: radius } }}>{children}</KitSettingsProvider>
      ),
    });
    const repaints = [0, 0];
    const offs = (result.current.overlay as RenderLayer<unknown>[]).map((layer, i) => layer.subscribe!(() => { repaints[i]++; }));
    radius = 9;
    rerender();
    expect(repaints.every((n) => n > 0)).toBe(true);
    for (const off of offs) off();
  });

  it('draws a dot on every point and the skeleton over them', () => {
    const t = setup();
    expect(t.painted(0)).toHaveLength(4);
    // Two bones and three joints.
    expect(t.painted(1)).toHaveLength(5);
  });

  it('picks a clicked joint, and dabs on a click away from one', () => {
    const t = setup();
    t.click(203, 148);
    expect(t.state.active()).toBe('b');
    t.click(290, 120);
    expect(t.skin()).toEqual({ b: [0, 0, 1, 0] });
    expect(t.state.active()).toBe('b');
  });

  it('declares its radius as its size option, and draws a ring that size as its cursor', () => {
    const t = setup();
    expect(t.tool.options?.size?.option).toBe('radiusPx');
    expect(actionCursor(t.actionOf('weight.paint'), { radiusPx: 30 })).toEqual(brushRing(30));
  });

  it('paints with the radius its params give', () => {
    const t = setup();
    t.state.setActive('a');
    // 12 from the first point: outside a radius of 6, inside one of 30.
    t.stroke([[122, 120]], { params: { radiusPx: 6 } });
    expect(t.skin()).toBeUndefined();
    t.stroke([[122, 120]], { params: { radiusPx: 30 } });
    expect(t.skin()?.a?.[0]).toBeGreaterThan(0);
  });

  it('sizes the press dab and the cursor by params a host hands the start of a stroke', () => {
    const t = setup();
    t.state.setActive('a');
    const invoker = t.actionOf('weight.paint').invoker;
    if (invoker?.timing !== 'ongoing') throw new Error('weight.paint is not ongoing');
    // 40 from the first point: outside the default radius, inside one of 60.
    const handle = invoker.start({
      world: { x: 150, y: 120 }, modifiers: { alt: false, ctrl: false, meta: false, shift: false }, deps: t.deps, params: { radiusPx: 60 },
    }, undefined);
    expect(handle.cursor?.()).toEqual(brushRing(60));
    handle.onEnd?.({ world: { x: 150, y: 120 }, modifiers: { alt: false, ctrl: false, meta: false, shift: false }, deps: {} as ActionDeps }, 'commit');
    expect(t.skin()?.a?.[0]).toBeGreaterThan(0);
  });

  it('dabs a click with the radius the host holds for the tool, which its options tune the click with', () => {
    const t = setup();
    const values = createToolOptionValues();
    values.set('weight', 'radiusPx', 6);
    const tuned = { params: {} as Record<string, unknown> };
    const registry = { tune: (id: string, tuning: ActionTuning) => {
      if (id === 'weight.dab') tuned.params = (tuning.params as () => Record<string, unknown>)();
      return () => {};
    } };
    const deps = { get: (name: string) => (name === 'toolOptionValues' ? values : name === 'activeTool' ? { active: 'weight' } : undefined) };
    const read = () => tuneToolOptions(registry, deps as never, [t.tool]);
    t.state.setActive('a');
    read();
    t.click(122, 120, false, tuned.params);
    expect(t.skin()).toBeUndefined();
    values.set('weight', 'radiusPx', 30);
    read();
    t.click(122, 120, false, tuned.params);
    expect(t.skin()?.a?.[0]).toBeGreaterThan(0);
  });

  it('leaves the paths under a nested rig to that rig', () => {
    const t = setup();
    const inner = t.scene.add({ kind: 'group', layer: 'main', parent: t.rig, pose: { x: 100, y: 100, width: 200, height: 100 }, data: { skeleton: ARM } });
    const glove = t.scene.add({
      kind: 'mark', layer: 'main', parent: inner, pose: { x: 110, y: 120, width: 10, height: 10 },
      data: { path: polygonFromPoints([{ x: 110, y: 120 }, { x: 120, y: 120 }, { x: 120, y: 130 }]) },
    });
    t.state.setActive('a');
    t.stroke([[110, 120], [120, 125]]);
    expect(t.skin()?.a?.[0]).toBeGreaterThan(0);
    expect(t.scene.get(glove)!.data.skin).toBeUndefined();
  });

  it('keeps a stroke on the rig it was pressed on when the tools turn to another', () => {
    const t = setup();
    const other = t.scene.add({ kind: 'group', layer: 'main', pose: { x: 100, y: 100, width: 200, height: 100 }, data: { skeleton: ARM } });
    const glove = t.scene.add({
      kind: 'mark', layer: 'main', parent: other, pose: { x: 110, y: 120, width: 10, height: 10 },
      data: { path: polygonFromPoints([{ x: 110, y: 120 }, { x: 120, y: 120 }, { x: 120, y: 130 }]) },
    });
    t.state.setActive('a');
    t.stroke([[110, 120], [112, 120]], { turn: () => t.setTarget(other) });
    expect(t.skin()?.a?.[0]).toBeGreaterThan(0);
    expect(t.scene.get(glove)!.data.skin).toBeUndefined();
  });

  it('brushes the points inside its ring on screen under a view scaled unevenly', () => {
    const t = setup();
    t.state.setActive('a');
    t.setView({ x: 0, y: 0, scale: { x: 4, y: 1 } });
    // The first point is 7 across, 28 px on screen: outside a radius of 24.
    t.stroke([[117, 120]]);
    expect(t.skin()).toBeUndefined();
    // 20 down is 20 px on screen: inside it.
    t.stroke([[110, 100]]);
    expect(t.skin()?.a?.[0]).toBeGreaterThan(0);
  });

  it('draws its dots gray when the active joint is gone from the skeleton', () => {
    const t = setup();
    t.state.setActive('gone', t.rig);
    const fills = t.painted(0).map((c) => (c as { fill?: { paint: { color: string } } }).fill?.paint.color);
    expect(new Set(fills)).toEqual(new Set(['#8a94a3']));
  });

  it('works with a state whose methods read `this`', () => {
    class ClassState implements RigEditState {
      private readonly inner = createRigEditState();
      active() { return this.inner.active(); }
      setActive(joint: string | null, rig?: NodeId | null) { this.inner.setActive(joint, rig); }
      painted() { return this.inner.painted(); }
      paint(next: ReadonlyMap<NodeId, Skin> | null) { this.inner.paint(next); }
      listen(fn: () => void) { return this.inner.listen(fn); }
    }
    const t = setup(undefined, undefined, new ClassState());
    const layers = t.tool.overlay as RenderLayer<unknown>[];
    const off = layers[0].subscribe!(() => {});
    t.state.setActive('a');
    t.stroke([[110, 120], [190, 132]]);
    expect(t.skin()).toEqual({ a: [1, 1, 0, 1] });
    off();
  });

  it('commits a whole stroke whose tool was deactivated partway through', () => {
    const plain = setup();
    plain.state.setActive('a');
    plain.stroke([[110, 120]]);
    const t = setup();
    t.state.setActive('a');
    t.stroke([[110, 120]], { turn: () => t.tool.onDeactivate?.() });
    expect(t.skin()).toBeDefined();
    expect(t.skin()).toEqual(plain.skin());
  });

  it('declines to paint with no joint active', () => {
    const t = setup();
    expect(t.stroke([[110, 120]])).toBe(false);
    t.click(110, 120);
    expect(t.skin()).toBeUndefined();
  });
});
