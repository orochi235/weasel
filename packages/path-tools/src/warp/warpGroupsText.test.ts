/**
 * A warp over a selected group, and over selected text: a group's paths warp
 * together under one set of controls, and text converts to outlines when the
 * warp begins on it, the conversion and the warp landing as one undo step.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { PathBuilder } from '@weasel-js/geom';
import type { InvocationCtx, OngoingInvoker, ImmediateInvoker } from '@weasel-js/routing';
import { asNodeId, createOperandList } from '@weasel-js/core';
import { loadTestFont, outlineScene, registerTestFont, TEXT } from '../shared/testing/outlineScene';
import { loadFontOutlines } from '@weasel-js/font';
import { heldPathWarpOf } from './pathWarp';
import {
  configureWarpAction, createWarpDragAction, expandWarpAction, type WarpHandleScratch,
} from './warpActions';
import { createAddPinAction, createRemovePinAction } from './warpPinActions';
import { createActionDeps, type Action } from '@weasel-js/routing';
import type { DepRegistry } from '@weasel-js/routing/react';
import { kneadAction } from '../knead/knead';
import { freshWarpBox } from './warpTargets';
import { selectedWarpLeaves } from './warpSelection';
import { usePlaneWarpTool } from './useWarpTool';
import { renderHook } from '@testing-library/react';
import { withTextPainter } from '@weasel-js/text-tools/testing/textPainter';

const square = (x: number) =>
  new PathBuilder().moveTo(x, 0).lineTo(x + 100, 0).lineTo(x + 100, 100).lineTo(x, 100).close().build();

/** Drag control `index` of the fresh plane warp from `from` to `to`, ending with `reason`; `between` runs after
 *  the press. */
function dragFresh(
  deps: never, from: { x: number; y: number }, to: { x: number; y: number }, reason: 'commit' | 'cancel' = 'commit',
  between?: () => Promise<void>,
) {
  const scratch: WarpHandleScratch = { warpId: null, index: 2 };
  const drag = (at: { x: number; y: number }) => ({
    start: from, current: at, delta: { x: at.x - from.x, y: at.y - from.y },
    affordance: { kind: 'layer:warp-plane', payload: scratch },
  });
  const ctx = (at: { x: number; y: number }) => ({ deps, world: at, drag: drag(at) }) as unknown as InvocationCtx;
  const handle = (createWarpDragAction('plane').invoker as OngoingInvoker).start(ctx(from), { params: {} });
  const finish = () => {
    if (to !== from) handle.onMove?.(ctx(to));
    handle.onEnd?.(ctx(to), reason);
  };
  return between ? between().then(finish) : finish();
}

beforeEach(loadTestFont);
withTextPainter();

describe('a warp over a selected group', () => {
  function groupScene() {
    const t = outlineScene();
    t.scene.add({ id: asNodeId('g'), kind: 'group', layer: 'default', pose: { x: 0, y: 0, width: 300, height: 100 }, data: {} });
    for (const [id, x] of [['a', 0], ['b', 200]] as const) {
      t.scene.add({
        id: asNodeId(id), kind: 'mark', layer: 'default', parent: asNodeId('g'),
        pose: { x, y: 0, width: 100, height: 100 }, data: { path: square(x) },
      } as never);
    }
    t.scene.setSelection([asNodeId('g')]);
    t.scene.history.clear();
    return t;
  }

  it('lays one set of controls around all of its paths', () => {
    const { scene, deps } = groupScene();
    expect(selectedWarpLeaves(deps).paths.map((n) => n.id)).toEqual(['a', 'b']);
    expect(freshWarpBox(scene, selectedWarpLeaves(deps), 'plane')).toEqual({ x: 0, y: 0, width: 300, height: 100 });
  });

  it('warps every path inside it together, as one undo step', () => {
    const { scene, deps } = groupScene();
    dragFresh(deps, { x: 300, y: 100 }, { x: 330, y: 140 });
    const a = heldPathWarpOf(scene.get(asNodeId('a'))!.data);
    const b = heldPathWarpOf(scene.get(asNodeId('b'))!.data);
    expect(a?.warp.kind).toBe('plane');
    expect(b?.id).toBe(a?.id);
    expect(scene.history.undoDepth()).toBe(1);
  });

  it('leaves a locked or hidden path inside it as it is', () => {
    const { scene, deps } = groupScene();
    scene.add({
      id: asNodeId('c'), kind: 'mark', layer: 'default', parent: asNodeId('g'),
      pose: { x: 100, y: 0, width: 100, height: 100 }, data: { path: square(100) },
    } as never);
    scene.setLocked(asNodeId('a'), true);
    scene.setHidden(asNodeId('c'), true);
    expect(selectedWarpLeaves(deps).paths.map((n) => n.id)).toEqual(['b']);
    dragFresh(deps, { x: 300, y: 100 }, { x: 330, y: 140 });
    expect(heldPathWarpOf(scene.get(asNodeId('a'))!.data)).toBeNull();
    expect(heldPathWarpOf(scene.get(asNodeId('c'))!.data)).toBeNull();
    expect(heldPathWarpOf(scene.get(asNodeId('b'))!.data)?.warp.kind).toBe('plane');
  });
});

describe('a warp over selected text', () => {
  function textScene(family?: string) {
    const t = outlineScene();
    t.add('t', TEXT(family));
    t.scene.setSelection([asNodeId('t')]);
    t.scene.history.clear();
    return t;
  }

  it('shows its controls around the text', () => {
    const { scene, deps } = textScene();
    expect(freshWarpBox(scene, selectedWarpLeaves(deps), 'plane')).toMatchObject({ x: 0, y: 0, width: 200, height: 120 });
  });

  it('shows its controls around text in a group where the group draws it', () => {
    const t = outlineScene();
    t.scene.add({ id: asNodeId('g'), kind: 'group', layer: 'default', pose: { x: 500, y: 500, width: 200, height: 120 }, data: {} });
    t.add('t', TEXT(), { parent: asNodeId('g') });
    t.scene.setSelection([asNodeId('t')]);
    expect(freshWarpBox(t.scene, selectedWarpLeaves(t.deps), 'plane')).toMatchObject({ x: 500, y: 500, width: 200, height: 120 });
  });

  it('converts the text to outlines and warps them, as one undo step', () => {
    const { scene, deps } = textScene();
    dragFresh(deps, { x: 200, y: 120 }, { x: 240, y: 160 });
    expect(scene.get(asNodeId('t'))).toBeUndefined();
    const warped = scene.renderOrderNodes().filter((n) => heldPathWarpOf(n.data));
    expect(warped.length).toBeGreaterThan(0);
    expect(scene.history.entries().undo.map((e) => e.label)).toEqual(['Plane Warp']);
    scene.undo();
    expect(scene.get(asNodeId('t'))?.data.text).toBe('Hi');
  });

  it('puts the text back exactly when the drag is canceled', () => {
    const { scene, deps } = textScene();
    const before = JSON.stringify(scene.toJSON());
    dragFresh(deps, { x: 200, y: 120 }, { x: 240, y: 160 }, 'cancel');
    expect(JSON.stringify(scene.toJSON())).toBe(before);
    expect(scene.history.undoDepth()).toBe(0);
  });

  it('leaves the text alone when the drag ends before any move', () => {
    const { scene, deps } = textScene();
    const before = JSON.stringify(scene.toJSON());
    const at = { x: 200, y: 120 };
    dragFresh(deps, at, at);
    expect(JSON.stringify(scene.toJSON())).toBe(before);
    expect(scene.history.undoDepth()).toBe(0);
  });

  it('converts text whose face was still loading at the press once it loads', async () => {
    registerTestFont();
    const { scene, deps } = textScene();
    await dragFresh(deps, { x: 200, y: 120 }, { x: 240, y: 160 }, 'commit', async () => { await loadFontOutlines('sm-inter'); await new Promise((r) => setTimeout(r, 0)); });
    expect(scene.get(asNodeId('t'))).toBeUndefined();
    expect(scene.renderOrderNodes().some((n) => heldPathWarpOf(n.data))).toBe(true);
    expect(scene.history.entries().undo.map((e) => e.label)).toEqual(['Plane Warp']);
  });

  it('takes in text whose face loads while the control is held still, at the release', async () => {
    registerTestFont();
    const { scene, deps } = textScene();
    const from = { x: 200, y: 120 }, to = { x: 240, y: 160 };
    const drag = (at: { x: number; y: number }) => ({
      start: from, current: at, delta: { x: at.x - from.x, y: at.y - from.y },
      affordance: { kind: 'layer:warp-plane', payload: { warpId: null, index: 2 } },
    });
    const ctx = (at: { x: number; y: number }) => ({ deps, world: at, drag: drag(at) }) as unknown as InvocationCtx;
    const handle = (createWarpDragAction('plane').invoker as OngoingInvoker).start(ctx(from), { params: {} });
    handle.onMove?.(ctx(to));
    await loadFontOutlines('sm-inter');
    await new Promise((r) => setTimeout(r, 0));
    handle.onEnd?.(ctx(to), 'commit');
    expect(scene.get(asNodeId('t'))).toBeUndefined();
    expect(scene.renderOrderNodes().some((n) => heldPathWarpOf(n.data))).toBe(true);
    expect(scene.history.entries().undo.map((e) => e.label)).toEqual(['Plane Warp']);
  });

  it('leaves text whose face is still loading alone when a pin is placed on it, and says so', () => {
    registerTestFont();
    const { scene, deps, notices } = textScene();
    const before = JSON.stringify(scene.toJSON());
    (createAddPinAction().invoker as ImmediateInvoker).run(deps, { press: { x: 50, y: 50 } } as never);
    expect(JSON.stringify(scene.toJSON())).toBe(before);
    expect(notices.warn).toHaveBeenCalledTimes(1);
    expect(scene.history.undoDepth()).toBe(0);
  });

  it('leaves text whose face has no outlines, and says so', () => {
    const { scene, deps, notices } = textScene('nowhere');
    dragFresh(deps, { x: 200, y: 120 }, { x: 240, y: 160 });
    expect(scene.get(asNodeId('t'))?.data.text).toBe('Hi');
    expect(notices.warn).toHaveBeenCalledTimes(1);
    expect(scene.history.undoDepth()).toBe(0);
  });

  it('warps text held in operands that are not the selection, and puts them back on cancel', () => {
    for (const reason of ['commit', 'cancel'] as const) {
      const { scene, deps } = textScene();
      scene.setSelection([]);
      const operands = createOperandList([asNodeId('t')]);
      dragFresh({ ...(deps as object), operands } as never, { x: 200, y: 120 }, { x: 240, y: 160 }, reason);
      if (reason === 'cancel') {
        expect(operands.get()).toEqual(['t']);
        continue;
      }
      expect(scene.get(asNodeId('t'))).toBeUndefined();
      const warped = scene.renderOrderNodes().filter((n) => heldPathWarpOf(n.data)).map((n) => n.id);
      expect(warped.length).toBeGreaterThan(0);
      expect(operands.get().length).toBeGreaterThan(0);
    }
  });

  it('converts the text for a pin only when the click picks the warp the text would join', () => {
    const { scene, deps } = textScene();
    scene.add({ id: asNodeId('p'), kind: 'mark', layer: 'default', pose: { x: 400, y: 0, width: 100, height: 100 }, data: { path: square(400) } } as never);
    const pin = (ids: string[], press: { x: number; y: number }) =>
      (createAddPinAction().invoker as ImmediateInvoker).run({ ...(deps as object), operands: createOperandList(ids.map(asNodeId)) } as never, { press } as never);
    pin(['p'], { x: 450, y: 50 });
    const pins = () => {
      const held = heldPathWarpOf(scene.get(asNodeId('p'))!.data);
      return held?.warp.kind === 'pin' ? held.warp.pins.length : 0;
    };
    expect(pins()).toBe(1);
    pin(['p', 't'], { x: 420, y: 20 });
    expect(pins()).toBe(2);
    expect(scene.get(asNodeId('t'))?.data.text).toBe('Hi');
    pin(['p', 't'], { x: 50, y: 50 });
    expect(pins()).toBe(2);
    expect(scene.get(asNodeId('t'))).toBeUndefined();
  });

  it('converts the text when a pin is placed on it', () => {
    const { scene, deps } = textScene();
    (createAddPinAction().invoker as ImmediateInvoker).run(deps, { press: { x: 50, y: 50 } } as never);
    expect(scene.get(asNodeId('t'))).toBeUndefined();
    expect(scene.history.entries().undo.map((e) => e.label)).toEqual(['Add Pin']);
  });
});

describe('a warp tool', () => {
  it("hides the selection's transform handles while it is active", () => {
    const { result } = renderHook(() => usePlaneWarpTool());
    expect(result.current.hides).toEqual(['selection.resize-handles', 'selection.rotation-handle']);
  });
});

describe('the actions that read the selection through groups and text', () => {
  it('declare every dep they read', () => {
    const { deps } = outlineScene();
    const registry = { get: (name: string) => (deps as Record<string, unknown>)[name] } as unknown as DepRegistry;
    const actions: Action[] = [createAddPinAction(), createRemovePinAction(), expandWarpAction, configureWarpAction, kneadAction];
    for (const action of actions) {
      const declared = createActionDeps(action, registry);
      expect(() => action.enabled?.(declared)).not.toThrow();
      if (action.invoker?.timing === 'immediate') expect(() => (action.invoker as ImmediateInvoker).run(declared, {})).not.toThrow();
    }
  });
});
