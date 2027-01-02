/**
 * Editing nodes on a parallax plane. The plane here zooms (factor 0 against a
 * 2x camera), so a drag reaches it scaled as well as offset — an offset alone
 * would hide a missing conversion from every delta-only action.
 */
import { describe, it, expect, vi } from 'vitest';
import type {
  Action, BindingOptions, DepRegistry, DragSample, DragWatch, InvocationCtx, OngoingHandle, OngoingInvoker, OngoingOverlay,
} from '@weasel-js/routing';
import { createActionDeps, createDepRegistry, createDispatcher } from '@weasel-js/routing';
import { createScene } from '@weasel-js/core/engine';
import { asNodeId, type NodeId, type RectPose, type Scene, inPlane, selectionLayer, planeMap, toPlane, recordTransform } from '@weasel-js/core';
import type { SelectionApi } from '@weasel-js/routing';
import type { View } from '@weasel-js/core';
import type { InsertDep, SnapDep, ViewApi, SnapBegin } from '@weasel-js/core/engine';
import { nudgeRightAction, transformAgainAction, duplicateAction } from '@weasel-js/editing';
import { moveAction } from '../../../actions/move/action';
import { insertAction } from '../../../actions/insert/action';
import { resizeAction } from '../../../actions/resize/action';
import { rotateAction } from '../../../actions/rotate/action';
import { cloneAction } from '../../../actions/clone/action';
import { onPressedBody } from '../../../actions/move/selectPressedBody';

// Camera panned to x=100 at 2x; the sky does not zoom and pans with it, so its
// world is the camera's doubled and shifted: plane = (2x - 100, 2y).
const CAMERA: View = { x: 100, y: 0, scale: { x: 2, y: 2 } };
const SKY = { pan: 1, zoom: 0 };
const cam = (px: number, py: number) => ({ x: (px + 100) / 2, y: py / 2 });

type S = Scene<unknown, string, unknown>;

function makeScene(): S {
  // `sun` is stored at (100,100) 40x40 in the sky, so it paints over camera
  // (100,50) 20x20.
  return createScene<unknown, 'sky' | 'main', RectPose>({
    systemLayers: [{ id: 'main' }, { id: 'sky', parallax: SKY }],
    initial: [
      { id: asNodeId('sun'), kind: 'mark', layer: 'sky', pose: { x: 100, y: 100, width: 40, height: 40 }, data: {} },
    ],
  }) as unknown as S;
}

const viewDep = (): ViewApi => ({ get: () => CAMERA, set: () => {} });

function ctxOf(
  scene: S,
  start: { x: number; y: number },
  current: { x: number; y: number },
  extra: { deps?: Record<string, unknown>; affordance?: unknown } = {},
): InvocationCtx {
  return {
    world: current,
    modifiers: { alt: false, ctrl: false, meta: false, shift: false },
    deps: {
      operands: { get: () => ['sun'], clear: () => {}, set: () => {} } as unknown as SelectionApi,
      scene,
      view: viewDep(),
      ...extra.deps,
    },
    drag: {
      start,
      current,
      delta: { x: current.x - start.x, y: current.y - start.y },
      ...(extra.affordance ? { affordance: extra.affordance } : {}),
    },
  } as unknown as InvocationCtx;
}

function drag(
  action: Action,
  scene: S,
  from: { x: number; y: number },
  to: { x: number; y: number },
  extra: Parameters<typeof ctxOf>[3] = {},
  opts?: BindingOptions,
): OngoingHandle {
  const handle = (action.invoker as OngoingInvoker).start(ctxOf(scene, from, from, extra), opts);
  handle.onMove!(ctxOf(scene, from, to, extra));
  handle.onEnd!(ctxOf(scene, from, to, extra), 'commit');
  return handle;
}

const poseOf = (scene: S, id: string) => scene.get(asNodeId(id))!.pose as RectPose;

describe('editing a node on a parallax plane', () => {
  it('moves a plane node as far as the pointer went over it', () => {
    const scene = makeScene();
    // 10 camera units right is 20 in the sky.
    drag(moveAction, scene, { x: 110, y: 60 }, { x: 120, y: 60 });
    expect(poseOf(scene, 'sun')).toMatchObject({ x: 120, y: 100 });
  });

  it('resizes a plane node to where the handle was dragged', () => {
    const scene = makeScene();
    // Bottom-right corner paints at camera (120,70); drag it to (130,80),
    // which is sky (160,160).
    drag(resizeAction, scene, { x: 120, y: 70 }, { x: 130, y: 80 }, {
      affordance: { kind: 'handle:bottom-right', targetIds: ['sun'], anchor: { x: 'min', y: 'min' } },
    });
    expect(poseOf(scene, 'sun')).toMatchObject({ x: 100, y: 100, width: 60, height: 60 });
  });

  it('rotates a plane node about where it is drawn', () => {
    const scene = makeScene();
    // The sun's center paints at camera (110,60). A drag from due east of it
    // to due south is a quarter turn — only when measured about that point.
    drag(rotateAction, scene, { x: 160, y: 60 }, { x: 110, y: 110 });
    expect(poseOf(scene, 'sun').rotation).toBeCloseTo(Math.PI / 2, 6);
  });

  it('clones a plane node to where the pointer let go', () => {
    const scene = makeScene();
    drag(cloneAction, scene, { x: 110, y: 60 }, { x: 120, y: 60 });
    const copy = scene.renderOrderNodes().find((n) => n.id !== 'sun')!;
    expect(copy.layer).toBe('sky');
    expect(copy.pose).toMatchObject({ x: 120, y: 100 });
  });

  it('nudges a plane node one unit of its own world, whatever the camera', () => {
    const scene = makeScene();
    const run = nudgeRightAction.invoker;
    if (run?.timing !== 'immediate') throw new Error('expected immediate');
    run.run({ operands: { get: () => ['sun'] }, scene, view: viewDep() } as never);
    expect(poseOf(scene, 'sun')).toMatchObject({ x: 101, y: 100 });
  });

  it('inserts onto a plane where the drag was drawn, and previews it there', () => {
    const scene = makeScene();
    const calls: { x: number; y: number; width: number; height: number }[] = [];
    const insert: InsertDep = {
      layer: () => 'sky',
      commit: (bounds) => { calls.push(bounds); return 'n' as NodeId; },
    };
    const from = cam(20, 20);
    const to = cam(40, 60);
    const handle = (insertAction.invoker as OngoingInvoker).start(
      ctxOf(scene, from, from, { deps: { insert } }), { params: { kind: 'rect' } },
    );
    handle.onMove!(ctxOf(scene, from, to, { deps: { insert } }));
    const preview = handle.overlay!() as Extract<OngoingOverlay, { kind: 'insertPreview' }>;
    // The chrome is the camera's; the committed node is the sky's.
    expect(preview.bounds).toEqual({ x: 60, y: 10, width: 10, height: 20 });
    handle.onEnd!(ctxOf(scene, from, to, { deps: { insert } }), 'commit');
    expect(calls).toEqual([{ x: 20, y: 20, width: 20, height: 40 }]);
  });

  it('asks the insert dep for its layer at the press, and hands the commit the plane it drew in', () => {
    const scene = makeScene();
    const asked: unknown[] = [];
    const planes: unknown[] = [];
    const insert: InsertDep = {
      layer: (at) => { asked.push(at); return 'sky'; },
      commit: (_b, _e, ends) => { planes.push(ends?.plane); return 'n' as NodeId; },
    };
    const from = cam(20, 20);
    drag(insertAction, scene, from, cam(40, 60), { deps: { insert } }, { params: { kind: 'rect' } });
    expect(asked[0]).toEqual(from);
    expect(planes).toEqual([{ scale: { x: 2, y: 2 }, offset: { x: -100, y: 0 } }]);
  });

  it('carries an insert preview\'s landing box and copies into the camera\'s world', () => {
    const scene = makeScene();
    const preview: OngoingOverlay = {
      kind: 'insertPreview', shape: 'rect', extras: { kind: 'rect' },
      bounds: { x: 20, y: 20, width: 20, height: 40 },
      lands: { x: 20, y: 20, width: 20, height: 40 },
      copyLevels: [[[1, 0, 0, 1, 40, 0]]],
    };
    const action = inPlane({
      id: 'previewOnly', label: 'Preview only',
      invoker: { timing: 'ongoing', start: () => ({ overlay: () => preview }) },
    } as Action, () => 'sky');
    const handle = (action.invoker as OngoingInvoker).start(ctxOf(scene, cam(0, 0), cam(0, 0)));
    const out = handle.overlay!() as Extract<OngoingOverlay, { kind: 'insertPreview' }>;
    expect(out.lands).toEqual({ x: 60, y: 10, width: 10, height: 20 });
    // 40 of the sky's units are 20 of the camera's.
    expect(out.copyLevels).toEqual([[[1, 0, 0, 1, 20, 0]]]);
  });

  it('carries each end of a line preview into the camera\'s world, even when only one is given', () => {
    const scene = makeScene();
    const preview: OngoingOverlay = {
      kind: 'insertPreview', shape: 'line', extras: { kind: 'line', a: { x: 20, y: 20 } },
      bounds: { x: 20, y: 20, width: 20, height: 40 },
    };
    const action = inPlane({
      id: 'previewOnly', label: 'Preview only',
      invoker: { timing: 'ongoing', start: () => ({ overlay: () => preview }) },
    } as Action, () => 'sky');
    const handle = (action.invoker as OngoingInvoker).start(ctxOf(scene, cam(0, 0), cam(0, 0)));
    const out = handle.overlay!() as Extract<OngoingOverlay, { kind: 'insertPreview' }>;
    expect((out.extras as { a: unknown }).a).toEqual({ x: 60, y: 10 });
  });

  it('reads no dep the wrapped action did not declare', () => {
    // The dispatcher's dev deps bag throws on an undeclared read. Rotate
    // declares neither `snap` nor `nodeAtPoint`.
    const scene = makeScene();
    const registry = {
      get: (name: string) => ({
        scene, view: viewDep(), operands: { get: () => ['sun'] },
      } as Record<string, unknown>)[name],
    } as unknown as DepRegistry;
    const at = (p: { x: number; y: number }) => ({
      ...ctxOf(scene, { x: 160, y: 60 }, p),
      deps: createActionDeps(rotateAction, registry),
    });
    const handle = (rotateAction.invoker as OngoingInvoker).start(at({ x: 160, y: 60 }));
    handle.onMove!(at({ x: 110, y: 110 }));
    handle.onEnd!(at({ x: 110, y: 110 }), 'commit');
    expect(poseOf(scene, 'sun').rotation).toBeCloseTo(Math.PI / 2, 6);
  });

  it('leaves an edit on a camera layer exactly as it was', () => {
    const scene = createScene<unknown, 'main', RectPose>({
      systemLayers: [{ id: 'main' }],
      initial: [{ id: asNodeId('sun'), kind: 'mark', layer: 'main', pose: { x: 100, y: 100, width: 40, height: 40 }, data: {} }],
    }) as unknown as S;
    drag(moveAction, scene, { x: 110, y: 110 }, { x: 120, y: 110 });
    expect(poseOf(scene, 'sun')).toMatchObject({ x: 110, y: 100 });
  });
});

/** The sun on the 2x sky and the moon on the camera's own layer, side by side
 *  on screen: the moon paints over camera (60,50) 20x20, the sun over
 *  (100,50) 20x20. */
function twoPlaneScene(): S {
  return createScene<unknown, 'sky' | 'main', RectPose>({
    systemLayers: [{ id: 'main' }, { id: 'sky', parallax: SKY }],
    initial: [
      { id: asNodeId('sun'), kind: 'mark', layer: 'sky', pose: { x: 100, y: 100, width: 40, height: 40 }, data: {} },
      { id: asNodeId('moon'), kind: 'mark', layer: 'main', pose: { x: 60, y: 50, width: 20, height: 20 }, data: {} },
      { id: asNodeId('box'), kind: 'group', layer: 'main', pose: { x: 200, y: 0, width: 100, height: 100 }, data: {} },
    ],
  }) as unknown as S;
}

const selecting = (ids: string[]) => ({
  operands: { get: () => ids, clear: () => {}, set: () => {} } as unknown as SelectionApi,
});

const centerOf = (p: RectPose) => ({ x: p.x + p.width / 2, y: p.y + p.height / 2 });

describe('editing a selection that spans planes', () => {
  // Each case runs with either node leading the selection: the plane the edit
  // is measured in must not decide where anything lands.
  for (const order of [['sun', 'moon'], ['moon', 'sun']]) {
    describe(`led by the ${order[0]}`, () => {
      it('moves each node as far as the pointer went over it', () => {
        const scene = twoPlaneScene();
        drag(moveAction, scene, { x: 110, y: 60 }, { x: 120, y: 60 }, { deps: selecting(order) });
        expect(poseOf(scene, 'sun')).toMatchObject({ x: 120, y: 100 });
        expect(poseOf(scene, 'moon')).toMatchObject({ x: 70, y: 50 });
      });

      it('resizes both about the corner of the box drawn around them', () => {
        const scene = twoPlaneScene();
        // The pair spans camera (60,50)-(120,70); dragging its bottom-right
        // corner 60 right doubles it across.
        drag(resizeAction, scene, { x: 120, y: 70 }, { x: 180, y: 70 }, {
          deps: selecting(order),
          affordance: { kind: 'handle:bottom-right', targetIds: [order[0]], anchor: { x: 'min', y: 'min' } },
        });
        expect(poseOf(scene, 'moon')).toMatchObject({ x: 60, y: 50, width: 40, height: 20 });
        // Camera (140,50) 40x20, in the sky.
        expect(poseOf(scene, 'sun')).toMatchObject({ x: 180, y: 100, width: 80, height: 40 });
      });

      it('turns both about the center of the box drawn around them', () => {
        const scene = twoPlaneScene();
        // The pair's center paints at camera (90,60): east of it to south is a
        // quarter turn.
        drag(rotateAction, scene, { x: 140, y: 60 }, { x: 90, y: 110 }, { deps: selecting(order) });
        const moon = poseOf(scene, 'moon');
        const sun = poseOf(scene, 'sun');
        expect(moon.rotation).toBeCloseTo(Math.PI / 2, 6);
        expect(sun.rotation).toBeCloseTo(Math.PI / 2, 6);
        expect(centerOf(moon).x).toBeCloseTo(90, 6);
        expect(centerOf(moon).y).toBeCloseTo(40, 6);
        // Camera (90,80), in the sky.
        expect(centerOf(sun).x).toBeCloseTo(80, 6);
        expect(centerOf(sun).y).toBeCloseTo(160, 6);
      });

      it('clones each node to where the pointer let go', () => {
        const scene = twoPlaneScene();
        drag(cloneAction, scene, { x: 110, y: 60 }, { x: 120, y: 60 }, { deps: selecting(order) });
        const copies = scene.renderOrderNodes().filter((n) => !['sun', 'moon', 'box'].includes(n.id));
        expect(copies.find((n) => n.layer === 'sky')!.pose).toMatchObject({ x: 120, y: 100 });
        expect(copies.find((n) => n.layer === 'main')!.pose).toMatchObject({ x: 70, y: 50 });
      });
    });
  }

  it('lands a node dropped into a container on another plane where it was drawn', () => {
    const scene = twoPlaneScene();
    // 130 camera right puts the sun over camera (230,50), inside the box.
    drag(moveAction, scene, { x: 110, y: 60 }, { x: 240, y: 60 }, {
      deps: { ...selecting(['sun']), nodeAtPoint: () => asNodeId('box') },
    }, { params: { reparentOnDrop: 'top' } });
    const sun = scene.get(asNodeId('sun'))!;
    expect(sun.layer).toBe('main');
    expect(sun.parent).toBe('box');
    // Drawn at (230, 50) in world; stored in the box's frame at (200, 0).
    expect(sun.pose).toMatchObject({ x: 30, y: 50, width: 20, height: 20 });
  });

  it('hands a layout on another plane the dragged node in that plane', () => {
    const scene = twoPlaneScene();
    const handed: unknown[] = [];
    const probes: { x: number; y: number }[] = [];
    const layout = {
      snap: { pickTarget: (t: unknown[], p: { x: number; y: number }) => { probes.push(p); return t[0] ?? null; } },
      childPoses: () => new Map(),
      getDropTargets: (_c: unknown, _k: unknown, { members: [dragged] }: { members: readonly { pose: unknown }[] }) => {
        handed.push(dragged.pose);
        return [{ pose: dragged.pose, origin: { x: 0, y: 0 } }];
      },
      reflowPoses: () => new Map(),
      commitDrop: () => [],
    };
    const handle = (moveAction.invoker as OngoingInvoker).start(ctxOf(scene, { x: 110, y: 60 }, { x: 110, y: 60 }, {
      deps: { ...selecting(['sun']), layout: { getLayout: (id: string) => (id === 'box' ? layout : null) } },
    }));
    handle.onMove!(ctxOf(scene, { x: 110, y: 60 }, { x: 240, y: 60 }));
    expect(handed.at(-1)).toMatchObject({ x: 230, y: 50, width: 20, height: 20 });
    expect(probes.at(-1)).toEqual({ x: 240, y: 60 });
  });
});

describe('inPlane', () => {
  /** An action that records what it was handed. */
  function probe() {
    const seen: InvocationCtx[] = [];
    const action: Action = {
      id: 'probe',
      label: 'Probe',
      requires: ['nodeAtPoint', 'snap'],
      invoker: {
        timing: 'ongoing',
        start(ctx) {
          seen.push(ctx);
          return { onMove: (c) => { seen.push(c); } };
        },
      },
    };
    return { seen, action: inPlane(action, selectionLayer) };
  }

  it('reads the camera through the plane, so screen pixels convert at its scale', () => {
    const { seen, action } = probe();
    (action.invoker as OngoingInvoker).start(ctxOf(makeScene(), { x: 110, y: 60 }, { x: 110, y: 60 }));
    expect(seen[0].deps.view!.get()).toEqual({ x: 100, y: 0, scale: { x: 1, y: 1 } });
  });

  it('keeps world-point deps speaking the camera\'s world', () => {
    const { seen, action } = probe();
    const nodeAtPoint = vi.fn(() => null);
    (action.invoker as OngoingInvoker).start(
      ctxOf(makeScene(), { x: 110, y: 60 }, { x: 110, y: 60 }, { deps: { nodeAtPoint } }),
    );
    const deps = seen[0].deps as { nodeAtPoint(p: unknown): unknown };
    deps.nodeAtPoint({ x: 120, y: 120 });
    expect(nodeAtPoint).toHaveBeenCalledWith({ x: 110, y: 60 }, undefined);
  });

  it('runs a snap session in the plane, handing it the plane\'s map', () => {
    const { seen, action } = probe();
    const begin = vi.fn((_req: SnapBegin) => ({ at: (p: { x: number; y: number }) => ({ point: p, held: false, marks: [] }) }));
    (action.invoker as OngoingInvoker).start(
      ctxOf(makeScene(), { x: 110, y: 60 }, { x: 110, y: 60 }, { deps: { snap: { begin } } }),
    );
    (seen[0].deps.snap as SnapDep).begin({ gesture: 'move', press: { x: 5, y: 6 } });
    const req = begin.mock.calls[0][0];
    expect(req.press).toEqual({ x: 5, y: 6 });
    // Sky = camera * 2 - 100 at a camera zoomed 2x that the sky does not follow.
    expect(req.plane?.()).toEqual({ scale: { x: 2, y: 2 }, offset: { x: -100, y: 0 } });
  });

  it('hands a move the deps the dispatcher handed it, as off a plane', () => {
    const { seen, action } = probe();
    const scene = makeScene();
    const handle = (action.invoker as OngoingInvoker).start(ctxOf(scene, { x: 110, y: 60 }, { x: 110, y: 60 }));
    handle.onMove!({ ...ctxOf(scene, { x: 110, y: 60 }, { x: 120, y: 60 }), deps: {} });
    expect(seen[1].deps).toEqual({});
  });

  it('follows the pointer when the camera pans under a held drag', () => {
    const { seen, action } = probe();
    // A sky that pans at half the camera's rate, so a pan moves it on screen.
    const scene = createScene<unknown, 'sky', RectPose>({
      systemLayers: [{ id: 'sky', parallax: { pan: 0.5, zoom: 0 } }],
      initial: [{ id: asNodeId('sun'), kind: 'mark', layer: 'sky', pose: { x: 0, y: 0, width: 10, height: 10 }, data: {} }],
    }) as unknown as S;
    let camera = CAMERA;
    const view: ViewApi = { get: () => camera, set: () => {} };
    const at = (p: { x: number; y: number }) => ctxOf(scene, { x: 110, y: 60 }, p, { deps: { view } });
    const handle = (action.invoker as OngoingInvoker).start(at({ x: 110, y: 60 }));
    // The camera slides 20 right, and the pointer, held still on screen, reads
    // 20 further right in the camera's world. The sky slid half as far, so
    // the pointer has crossed 10 of its units — not the 40 that scaling the
    // camera's delta into the sky would claim, nor the camera's own 20.
    camera = { ...CAMERA, x: 120 };
    handle.onMove!(at({ x: 130, y: 60 }));
    expect(seen[1].drag!.delta).toEqual({ x: 10, y: 0 });
  });

  it('asks enabled about the point in the plane, under the plane\'s camera', () => {
    const asked: { at?: { x: number; y: number }; view?: View }[] = [];
    const probeAction: Action = {
      id: 'probe',
      label: 'Probe',
      invoker: { timing: 'immediate', run: () => {} },
      enabled: (deps, at) => { asked.push({ at, view: (deps?.view as ViewApi | undefined)?.get() }); return true; },
    };
    const action = inPlane(probeAction, selectionLayer);
    const deps = ctxOf(makeScene(), { x: 0, y: 0 }, { x: 0, y: 0 }).deps;
    action.enabled!(deps, { x: 110, y: 60 });
    action.enabled!(deps);
    expect(asked[0]).toEqual({ at: { x: 120, y: 120 }, view: { x: 100, y: 0, scale: { x: 1, y: 1 } } });
    expect(asked[1].at).toBeUndefined();
  });

  it('carries an immediate action into the plane of the affordance it grabbed, over the selection\'s', () => {
    const ran: unknown[] = [];
    const action = inPlane({
      id: 'probe', label: 'Probe',
      invoker: { timing: 'immediate', run: (_deps: unknown, params?: Record<string, unknown>) => { ran.push(params?.['world']); } },
      enabled: (_deps, at) => { ran.push(at); return true; },
    } as Action, selectionLayer);
    const deps = { ...selecting(['moon']), scene: twoPlaneScene(), view: viewDep() };
    const affordance = { kind: 'handle:custom', targetIds: ['sun'] };
    const run = action.invoker;
    if (run?.timing !== 'immediate') throw new Error('expected immediate');
    run.run(deps as never, { world: { x: 110, y: 60 }, affordance });
    action.enabled!(deps as never, { x: 110, y: 60 }, undefined, { affordance });
    // Into the sun's sky, not the moon's camera layer.
    expect(ran).toEqual([{ x: 120, y: 120 }, { x: 120, y: 120 }]);
  });
});

/**
 * The dispatcher records a drag's samples on its own, from the press on, whether or not the action has started or has
 * an `onMove`. Each is measured by the camera then in force, which the wrapper's watch keeps. These drive the
 * dispatcher's side by hand: open the watch at the press, tell it of each sample, and call the handle.
 */
describe('admission to a wrapped plane action', () => {
  const mods = { altKey: false, ctrlKey: false, metaKey: false, shiftKey: false };
  function dispatcherContext(action: Action, scene: S) {
    const depRegistry = createDepRegistry();
    depRegistry.register('scene', () => scene);
    depRegistry.register('view', viewDep);
    return { actions: { list: () => [action] }, depRegistry, activeToolId: null, hotkeyStack: [], entriesById: new Map(), apple: false };
  }

  it('checks a click in the page selected by its press', () => {
    const run = vi.fn();
    const action = inPlane({
      id: 'place', label: 'Place', defaultBinding: { kind: 'click' },
      enabled: (_deps, at) => at?.x === 122 || 'wrong plane',
      invoker: { timing: 'immediate', run },
    } satisfies Action, (_deps, _affordance, press) => press && press.x < 110.5 ? 'sky' : 'main');
    const dispatcher = createDispatcher();
    const ctx = dispatcherContext(action, makeScene());
    expect(dispatcher.handleInput({ kind: 'click', x: 111, y: 60, pressX: 110, pressY: 60, ...mods }, ctx)).toBe('handled');
    expect(run).toHaveBeenCalledWith(expect.anything(), expect.objectContaining({ press: { x: 120, y: 120 }, world: { x: 122, y: 120 } }));
  });

  it('checks a drag on the affordance target plane', () => {
    const start = vi.fn((_ctx: InvocationCtx) => ({ onEnd() {} }));
    const action = inPlane({
      id: 'pull', label: 'Pull', defaultBinding: { kind: 'drag' },
      enabled: (_deps, at) => at?.x === 120 || 'wrong plane',
      invoker: { timing: 'ongoing', start },
    } satisfies Action, selectionLayer);
    const dispatcher = createDispatcher();
    const ctx = dispatcherContext(action, makeScene());
    expect(dispatcher.handleInput({
      kind: 'pointerdown', x: 110, y: 60, affordance: { kind: 'handle', targetIds: [asNodeId('sun')] }, ...mods,
    }, ctx)).toBe('handled');
    expect(start.mock.calls[0]?.[0].world).toEqual({ x: 120, y: 120 });
  });
});

describe('a parallax drag under a moving camera', () => {
  // A sky that pans at half the camera's rate and does not zoom.
  const DRIFT = { pan: 0.5, zoom: 0 };
  const sky = (): S => createScene<unknown, 'sky', RectPose>({
    systemLayers: [{ id: 'sky', parallax: DRIFT }],
    initial: [{ id: asNodeId('sun'), kind: 'mark', layer: 'sky', pose: { x: 0, y: 0, width: 10, height: 10 }, data: {} }],
  }) as unknown as S;
  const inSky = (camera: View, p: { x: number; y: number }) => toPlane(planeMap(camera, DRIFT), p);
  const PANNED: View = { ...CAMERA, x: 160 };

  /** A wrapped action recording each context it is handed; `withMove` gives its handle an `onMove`. */
  function recording(withMove: boolean) {
    const seen: { at: 'start' | 'move' | 'end'; ctx: InvocationCtx }[] = [];
    const action = inPlane({
      id: 'rec', label: 'Rec',
      invoker: {
        timing: 'ongoing',
        start(ctx) {
          seen.push({ at: 'start', ctx });
          return {
            ...(withMove ? { onMove: (c: InvocationCtx) => { seen.push({ at: 'move', ctx: c }); } } : {}),
            onEnd: (c: InvocationCtx) => { seen.push({ at: 'end', ctx: c }); },
          };
        },
      },
    } as Action, selectionLayer);
    return { seen, invoker: action.invoker as OngoingInvoker };
  }

  /** A drag driven as the dispatcher drives it, the camera read through `camera`. */
  function driven(scene: S, invoker: OngoingInvoker, camera: { now: View }, press: { x: number; y: number }) {
    const view: ViewApi = { get: () => camera.now, set: () => {} };
    const trail: DragSample[] = [{ ...press }];
    let watch: DragWatch | undefined;
    const ctxAt = (p: { x: number; y: number }, points?: DragSample[]): InvocationCtx => {
      const c = ctxOf(scene, press, p, { deps: { view } });
      return { ...c, drag: { ...c.drag!, ...(points ? { points } : {}), ...(watch ? { watch } : {}) } };
    };
    watch = invoker.watch?.(ctxAt(press));
    watch?.sampled(trail);
    const pressCtx = ctxAt(press);
    let handle: OngoingHandle | null = null;
    return {
      trail,
      start: () => { handle = invoker.start(pressCtx); },
      sample: (p: { x: number; y: number }) => { trail.push({ ...p }); watch?.sampled(trail); },
      move: (p: { x: number; y: number }) => handle!.onMove?.({ ...ctxAt(p, trail), deps: {} }),
      end: (p: { x: number; y: number }, reason: 'commit' | 'cancel' = 'commit') =>
        handle!.onEnd?.({ ...ctxAt(p, [...trail]), deps: {} }, reason),
    };
  }

  it('fixes a drag held behind a threshold at the camera of its press, not the one it starts under', () => {
    const { seen, invoker } = recording(true);
    const camera = { now: CAMERA };
    const d = driven(sky(), invoker, camera, { x: 110, y: 60 });
    d.sample({ x: 112, y: 60 });
    camera.now = PANNED;
    d.sample({ x: 140, y: 60 });
    d.start();
    expect(seen[0]!.ctx.drag!.start).toEqual(inSky(CAMERA, { x: 110, y: 60 }));
  });

  it('keeps the press as the first trail sample at its own camera when the camera moves before the first move', () => {
    const { seen, invoker } = recording(true);
    const camera = { now: CAMERA };
    const d = driven(sky(), invoker, camera, { x: 110, y: 60 });
    d.start();
    camera.now = PANNED;
    d.sample({ x: 120, y: 60 });
    d.move({ x: 120, y: 60 });
    const points = seen[1]!.ctx.drag!.points!;
    expect(points[0]).toMatchObject(inSky(CAMERA, { x: 110, y: 60 }));
    expect(points[1]).toMatchObject(inSky(PANNED, { x: 120, y: 60 }));
    expect(seen[1]!.ctx.drag!.start).toEqual(points[0] && { x: points[0].x, y: points[0].y });
  });

  it('carries each sample of a release-only action by the camera it was drawn under', () => {
    const { seen, invoker } = recording(false);
    const camera = { now: CAMERA };
    const d = driven(sky(), invoker, camera, { x: 110, y: 60 });
    d.start();
    d.sample({ x: 115, y: 60 });
    camera.now = PANNED;
    d.sample({ x: 125, y: 60 });
    d.end({ x: 125, y: 60 });
    const points = seen.find((e) => e.at === 'end')!.ctx.drag!.points!;
    expect(points.map((p) => ({ x: p.x, y: p.y }))).toEqual([
      inSky(CAMERA, { x: 110, y: 60 }), inSky(CAMERA, { x: 115, y: 60 }), inSky(PANNED, { x: 125, y: 60 }),
    ]);
  });

  it('hands a cancel the trail as it was drawn, a copy of its own', () => {
    const { seen, invoker } = recording(true);
    const camera = { now: CAMERA };
    const d = driven(sky(), invoker, camera, { x: 110, y: 60 });
    d.start();
    d.sample({ x: 115, y: 60 });
    d.move({ x: 115, y: 60 });
    camera.now = PANNED;
    d.end({ x: 115, y: 60 }, 'cancel');
    const moved = seen.find((e) => e.at === 'move')!.ctx.drag!.points!;
    const ended = seen.find((e) => e.at === 'end')!.ctx.drag!.points!;
    expect(ended).not.toBe(moved);
    expect(ended.map((p) => ({ x: p.x, y: p.y }))).toEqual([inSky(CAMERA, { x: 110, y: 60 }), inSky(CAMERA, { x: 115, y: 60 })]);
  });

  it('hands each move the one live trail, growing, rather than a copy', () => {
    const { seen, invoker } = recording(true);
    const d = driven(sky(), invoker, { now: CAMERA }, { x: 110, y: 60 });
    d.start();
    d.sample({ x: 115, y: 60 });
    d.move({ x: 115, y: 60 });
    d.sample({ x: 120, y: 60 });
    d.move({ x: 120, y: 60 });
    const [a, b] = seen.filter((e) => e.at === 'move').map((e) => e.ctx.drag!.points!);
    expect(a).toBe(b);
    expect(b).toHaveLength(3);
  });

  it('keeps the parallax in force for samples before and after the drag starts', () => {
    const { seen, invoker } = recording(true);
    const scene = sky();
    const press = { x: 110, y: 60 };
    const before = { x: 115, y: 60 };
    const after = { x: 120, y: 60 };
    const later = { x: 130, y: 60 };
    const changed = { pan: 1, zoom: 0 };
    const d = driven(scene, invoker, { now: CAMERA }, press);
    scene.setLayerParallax('sky', changed);
    d.sample(before);
    d.start();
    d.sample(after);
    d.move(after);
    scene.setLayerParallax('sky', undefined);
    d.sample(later);
    d.move(later);
    expect(seen[2]!.ctx.drag!.start).toEqual(inSky(CAMERA, press));
    expect(seen[2]!.ctx.drag!.points).toEqual([
      inSky(CAMERA, press),
      toPlane(planeMap(CAMERA, changed), before),
      toPlane(planeMap(CAMERA, changed), after),
      later,
    ]);
  });

  it('goes on from the cameras a passing watch kept when it takes a drag over', () => {
    const passer = recording(true);
    const camera = { now: CAMERA };
    const view: ViewApi = { get: () => camera.now, set: () => {} };
    const scene = sky();
    const press = { x: 110, y: 60 };
    const trail: DragSample[] = [{ ...press }];
    const base = ctxOf(scene, press, press, { deps: { view } });
    const first = passer.invoker.watch!(base)!;
    first.sampled(trail);
    camera.now = PANNED;
    trail.push({ x: 130, y: 60 });
    first.sampled(trail);
    // The taker opens with the passer's watch and the trail so far, under yet another camera.
    camera.now = { ...CAMERA, x: 300 };
    const taker = recording(true);
    const second = taker.invoker.watch!({ ...base, drag: { ...base.drag!, watch: first } })!;
    second.sampled(trail);
    const handle = taker.invoker.start({ ...base, drag: { ...base.drag!, watch: second } });
    handle.onMove!({ ...ctxOf(scene, press, { x: 130, y: 60 }, { deps: { view } }), deps: {}, drag: {
      ...ctxOf(scene, press, { x: 130, y: 60 }).drag!, points: trail, watch: second,
    } });
    const points = taker.seen[1]!.ctx.drag!.points!;
    expect(points.map((p) => ({ x: p.x, y: p.y }))).toEqual([inSky(CAMERA, press), inSky(PANNED, { x: 130, y: 60 })]);
  });

  it('hands the wrapped action its own watch, not the wrapper\'s', () => {
    const own = { sampled: vi.fn() };
    const handed: unknown[] = [];
    const action = inPlane({
      id: 'own', label: 'Own',
      invoker: {
        timing: 'ongoing',
        watch: () => own,
        start(ctx) { handed.push(ctx.drag?.watch); return { onMove: (c) => { handed.push(c.drag?.watch); } }; },
      },
    } as Action, selectionLayer);
    const invoker = action.invoker as OngoingInvoker;
    const d = driven(sky(), invoker, { now: CAMERA }, { x: 110, y: 60 });
    d.start();
    d.sample({ x: 115, y: 60 });
    d.move({ x: 115, y: 60 });
    expect(handed).toEqual([own, own]);
    expect(own.sampled).toHaveBeenCalledTimes(2);
  });
});

describe('a layer that gains parallax under a held drag', () => {
  it('carries the drag into the plane from then on', () => {
    const { seen, action } = (() => {
      const seen: InvocationCtx[] = [];
      const action = inPlane({
        id: 'rec', label: 'Rec',
        invoker: { timing: 'ongoing', start(ctx) { seen.push(ctx); return { onMove: (c) => { seen.push(c); } }; } },
      } as Action, selectionLayer);
      return { seen, action };
    })();
    const scene = createScene<unknown, 'sky', RectPose>({
      systemLayers: [{ id: 'sky' }],
      initial: [{ id: asNodeId('sun'), kind: 'mark', layer: 'sky', pose: { x: 100, y: 100, width: 40, height: 40 }, data: {} }],
    }) as unknown as S;
    const handle = (action.invoker as OngoingInvoker).start(ctxOf(scene, { x: 110, y: 60 }, { x: 110, y: 60 }));
    handle.onMove!(ctxOf(scene, { x: 110, y: 60 }, { x: 115, y: 60 }));
    expect(seen[1]!.drag!.delta).toEqual({ x: 5, y: 0 });
    scene.setLayerParallax('sky', SKY);
    handle.onMove!(ctxOf(scene, { x: 110, y: 60 }, { x: 120, y: 60 }));
    expect(seen[2]!.drag!.start).toEqual({ x: 110, y: 60 });
    expect(seen[2]!.drag!.delta).toEqual({ x: 30, y: 60 });
  });
});

/** Selecting the body a drag pressed happens before the plane seam picks a plane, so the hit test reads the press as
 *  the camera has it and the drag runs in the pressed body's plane. */
describe('a drag on an unselected body on another plane', () => {
  function pressing(selected: string[]) {
    let sel = [...selected];
    const asked: { x: number; y: number }[] = [];
    const deps = {
      operands: { get: () => sel, clear: () => { sel = []; }, set: (ids: string[]) => { sel = [...ids]; } },
      selection: {
        get: () => sel,
        set: (ids: string[]) => { sel = [...ids]; },
        applyClick: (id: string) => { sel = [id]; },
      },
      // The sun paints over camera (100,50) 20x20; only a camera point there hits it.
      hitAt: (p: { x: number; y: number }) => {
        asked.push(p);
        return p.x >= 100 && p.x <= 120 && p.y >= 50 && p.y <= 70 ? { bodyTarget: 'unselected-body', id: 'sun' } : {};
      },
    };
    return { deps, asked, selection: () => sel };
  }

  it('moves the pressed body, in its own plane', () => {
    const scene = twoPlaneScene();
    const { deps, asked, selection } = pressing(['moon']);
    drag(moveAction, scene, { x: 110, y: 60 }, { x: 120, y: 60 }, { deps });
    expect(asked[0]).toEqual({ x: 110, y: 60 });
    expect(selection()).toEqual(['sun']);
    expect(poseOf(scene, 'sun')).toMatchObject({ x: 120, y: 100 });
    expect(poseOf(scene, 'moon')).toMatchObject({ x: 60, y: 50 });
  });

  it('clones the pressed body, in its own plane', () => {
    const scene = twoPlaneScene();
    const { deps } = pressing(['moon']);
    drag(cloneAction, scene, { x: 110, y: 60 }, { x: 120, y: 60 }, { deps });
    const copies = scene.renderOrderNodes().filter((n) => !['sun', 'moon', 'box'].includes(n.id));
    expect(copies).toHaveLength(1);
    expect(copies[0]!.layer).toBe('sky');
    expect(copies[0]!.pose).toMatchObject({ x: 120, y: 100 });
  });

  it('puts the selection back when the plane-wrapped start declines', () => {
    const scene = twoPlaneScene();
    const { deps, selection } = pressing(['moon']);
    const declines = onPressedBody(inPlane({
      id: 'declines', label: 'Declines', requires: ['hitAt', 'selection'],
      invoker: { timing: 'ongoing', start: () => ({}) },
    } as Action, selectionLayer));
    const handle = (declines.invoker as OngoingInvoker).start(ctxOf(scene, { x: 110, y: 60 }, { x: 110, y: 60 }, { deps }));
    expect(handle).toEqual({});
    expect(selection()).toEqual(['moon']);
  });
});

/** A step given in numbers (a nudge, Transform Again, a duplicate's offset) is measured in the leading node's plane,
 *  and a node on another plane takes it carried into its own, so their spacing on screen holds as a drag's does. */
describe('a step of a selection that spans planes', () => {
  const run = (action: { invoker?: unknown }, deps: Record<string, unknown>) => {
    const invoker = action.invoker as { timing: string; run(d: unknown, p?: unknown): void };
    invoker.run(deps);
  };
  const depsFor = (scene: S, ids: string[]) => {
    let sel = [...ids];
    return {
      scene, view: viewDep(),
      operands: { get: () => sel, set: (next: string[]) => { sel = [...next]; }, clear: () => { sel = []; } },
    };
  };

  for (const [order, sun, moon] of [[['sun', 'moon'], 101, 60.5], [['moon', 'sun'], 102, 61]] as const) {
    it(`nudges each node one step of the ${order[0]}'s plane`, () => {
      const scene = twoPlaneScene();
      run(nudgeRightAction, depsFor(scene, [...order]));
      // The sky is the camera's world doubled: one sky unit is half a camera unit.
      expect(poseOf(scene, 'sun').x).toBeCloseTo(sun, 9);
      expect(poseOf(scene, 'moon').x).toBeCloseTo(moon, 9);
    });
  }

  it('repeats a move on both planes as one step on screen', () => {
    const scene = twoPlaneScene();
    recordTransform(scene, { kind: 'translate', dx: 10, dy: 0 }, ['moon']);
    run(transformAgainAction, { ...depsFor(scene, ['moon', 'sun']), resizePolicy: { constraints: [], expandIds: (x: string[]) => x } });
    expect(poseOf(scene, 'moon').x).toBe(70);
    expect(poseOf(scene, 'sun').x).toBe(120);
  });

  it('offsets a duplicate on both planes as one step on screen', () => {
    const scene = twoPlaneScene();
    run(duplicateAction, depsFor(scene, ['moon', 'sun']));
    const copies = scene.renderOrderNodes().filter((n) => !['sun', 'moon', 'box'].includes(n.id));
    expect((copies.find((n) => n.layer === 'main')!.pose as RectPose).x).toBe(72);
    expect((copies.find((n) => n.layer === 'sky')!.pose as RectPose).x).toBe(124);
  });

  it('carries a child on another plane by the step of its own plane under its moving group', () => {
    const scene = twoPlaneScene();
    const kid = scene.add({ kind: 'mark', layer: 'sky', parent: asNodeId('box'), data: {}, pose: { x: 10, y: 10, width: 10, height: 10 } } as never);
    run(nudgeRightAction, depsFor(scene, ['box']));
    expect(poseOf(scene, 'box').x).toBe(201);
    // The group carries it one; it takes the other of its two sky units itself.
    expect(poseOf(scene, kid as string).x).toBe(11);
  });

  it('steps as it did with no view to read planes from', () => {
    const scene = twoPlaneScene();
    const deps: Record<string, unknown> = depsFor(scene, ['sun', 'moon']);
    delete deps['view'];
    run(nudgeRightAction, deps);
    expect(poseOf(scene, 'moon').x).toBe(61);
  });
});
