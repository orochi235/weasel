/** The measure package's action rig for tests: a scene with a box and an annotation layer, every measure action,
 *  and helpers that drive them the way the dispatcher does. */
import type { Action, ImmediateInvoker, InvocationCtx, OngoingInvoker, NodeId, SelectionApi } from '@weasel-js/routing';
import { checkEnabled } from '@weasel-js/routing';
import { type AnyScene, createScene, type ParallaxOptions, type RectPose } from '@weasel-js/core';
import type { View } from '@weasel-js/geom';
import { MEASURE_ACTION_IDS } from '../actionIds';
import { measureEndsOf } from '../measurement';
import { createMeasurements, measureIds } from '../measurements';
import { createMeasurementsContribution } from '../measureContribution';
import { measureCreateAction, measurePickAtAction } from '../measureActions';
import type { MeasureHit } from '../measureHit';
import { MEASURE_AFFORDANCE_KIND } from '../measureLayer';

type Pt = { x: number; y: number };

/** What a rig's canvas is like: the notes layer's parallax and the camera, which publishes a `view` dep. */
export interface RigOptions {
  parallax?: ParallaxOptions;
  view?: View;
}

export function setup({ parallax, view }: RigOptions = {}) {
  const scene = createScene<object, 'main' | 'notes', RectPose>({
    systemLayers: [{ id: 'main' }, { id: 'notes', annotation: true, ...(parallax ? { parallax } : {}) }],
  });
  const box = scene.add({ kind: 'mark', layer: 'main', data: {}, pose: { x: 0, y: 0, width: 20, height: 10, rotation: 0 } }) as string;
  let current: string[] = [box];
  const selection = {
    get: () => current,
    set: (next: string[]) => { current = [...next]; },
  } as unknown as SelectionApi;
  const ms = createMeasurements({ layer: 'notes' });
  const actions: Action[] = [
    ...(createMeasurementsContribution(scene as never, ms).actions ?? []), measureCreateAction(ms), measurePickAtAction(ms),
  ];
  const action = (id: string): Action => actions.find((a) => a.id === id)!;
  const deps: Record<string, unknown> = { scene: scene as unknown as AnyScene, operands: selection };
  if (view) deps['view'] = { get: () => view, set: () => {} };
  const pose = (id: string) => scene.get(id as never)!.pose as RectPose;

  const ctx = (world: Pt, from: Pt, extra: Partial<InvocationCtx> = {}): InvocationCtx => ({
    world,
    screen: world,
    modifiers: { alt: false, ctrl: false, meta: false, shift: false },
    deps: deps as never,
    drag: { start: from, current: world, delta: { x: world.x - from.x, y: world.y - from.y } },
    ...extra,
  });
  /** Drag an ongoing action the way the dispatcher does: deps on `start` only. */
  const drag = (
    id: string, from: Pt, to: Pt,
    opts: { shift?: boolean; release?: 'commit' | 'cancel'; params?: () => Record<string, unknown>; affordance?: unknown } = {},
  ) => {
    const startCtx = ctx(from, from);
    if (opts.affordance) startCtx.drag = { ...startCtx.drag!, affordance: opts.affordance } as never;
    const handle = (action(id).invoker as OngoingInvoker)
      .start(startCtx, opts.params ? { params: opts.params } : undefined);
    const moved = {
      ...ctx(to, from),
      modifiers: { alt: false, ctrl: false, meta: false, shift: opts.shift ?? false },
      deps: {} as never,
    };
    handle.onMove?.(moved);
    handle.onEnd?.(moved, opts.release ?? 'commit');
    return handle;
  };
  /** Press an ongoing action and step it by hand, for what changes between its events. */
  const press = (id: string, from: Pt, opts: { params?: () => Record<string, unknown>; affordance?: unknown } = {}) => {
    const startCtx = ctx(from, from);
    if (opts.affordance) startCtx.drag = { ...startCtx.drag!, affordance: opts.affordance } as never;
    const handle = (action(id).invoker as OngoingInvoker)
      .start(startCtx, opts.params ? { params: opts.params } : undefined);
    const at = (to: Pt, shift = false): InvocationCtx => ({
      ...ctx(to, from), modifiers: { alt: false, ctrl: false, meta: false, shift }, deps: {} as never,
    });
    return {
      handle,
      move: (to: Pt, shift = false) => handle.onMove?.(at(to, shift)),
      end: (to: Pt, release: 'commit' | 'cancel' = 'commit', shift = false) => handle.onEnd?.(at(to, shift), release),
    };
  };
  const measure = (from: Pt, to: Pt, opts: Parameters<typeof drag>[3] = {}) => drag(MEASURE_ACTION_IDS.measure, from, to, opts);
  const enabled = (id: string, params?: Record<string, unknown>) => checkEnabled(action(id), deps as never, undefined, params);
  const run = (id: string, params?: Record<string, unknown>) =>
    (action(id).invoker as ImmediateInvoker).run(deps as never, params);
  const ids = () => measureIds(scene as unknown as AnyScene, ms);
  /** Where `id`'s ends are; `measureFrames.test.ts` reads the frames they landed in. */
  const ends = (id: NodeId) => {
    const e = measureEndsOf(scene.get(id as never));
    return e && { start: e.start, end: e.end };
  };
  return { scene, box, selection, ms, deps, pose, measure, drag, press, enabled, run, ids, ends };
}

/** The affordance a press on `hit` routes with. */
export const onHit = (hit: MeasureHit) => ({ kind: MEASURE_AFFORDANCE_KIND, payload: hit });
