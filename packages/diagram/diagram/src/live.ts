/**
 * Layout you can watch, and push against.
 *
 * A live layout is a producer on core's `usePoseRun`: each frame it hands back
 * where the participants are, the run publishes that to the scene's override
 * channel, and the whole thing commits as one batch when it settles. Nothing
 * here writes the document.
 *
 * Two producers: `force` is a relaxation whose target changes every tick;
 * `layered` and `tree` know where they are going, so they ease into it. So
 * does a `LayoutPlanner`, once it answers.
 *
 * **A node another gesture owns is a pin.** `force` holds it with `fx`/`fy`
 * and relaxes its neighbors around it, and an eased layout leaves it alone, so
 * dragging a body mid-run is the consumer's ordinary move tool. A locked node
 * is pinned in the graph the run plans on, and one locked mid-run is held.
 */
import { useCallback, useEffect, useMemo, useRef } from 'react';
import {
  composeWorldPose, scenePoseAdapter, usePoseRun, type AnyScene, type PoseRunCtx, type PoseRunStep, type Scene,
} from '@weasel-js/core';
import { useLatest } from '@weasel-js/react';
import type { NodeId } from '@weasel-js/routing';
import type { EasingFn } from '@weasel-js/animator';
import { isPromise } from './footprint';
import type { GraphSource } from './graph';
import { easeInOutQuad } from '@weasel-js/geom';
import { chain } from './chain';
import { grid } from './grid';
import { layered } from './layered';
import { layoutOf, layoutPoses } from './layoutAction';
import { frameFor, type FrameOptions } from './layoutFrame';
import { planOf, plannerPlan, type LayoutFn, type LayoutOptions, type LayoutPlan, type LayoutPlanner } from './layout';
import { sameGraph, shapeOf, usePendingPlan } from './livePlan';
import { pageGraphsOf, planPages, type PageGraphs } from './pageGraphs';
import {
  EASE_FRAMES,
  easedProducer,
  forceProducer,
  producersTogether,
  progress,
  type ForceProducerOptions,
  type LiveLayoutProducer,
} from './liveProducers';
import { routeEasings, useEasedRoutes } from './liveRoutes';
import { routeWrites, routesOf, type LayoutRoutes } from './routeWrites';
import { tree } from './tree';
import type { DiagramNodeReader } from './trait';

export {
  easedProducer,
  forceProducer,
  type EasedProducerOptions,
  type ForceProducerOptions,
  type LiveLayoutCtx,
  type LiveLayoutFrame,
  type LiveLayoutProducer,
} from './liveProducers';

/** Options for {@link useLiveLayout}. Only `scene` and `source` are required. */
export interface UseLiveLayoutOptions<TPose> extends FrameOptions<TPose> {
  scene: Scene<unknown, string, TPose>;
  /** Where the graph is read from. The same thunk the port affordance takes. */
  source: GraphSource<TPose>;
  /** A key in `LAYOUTS`, a layout of the consumer's own, or a planner that
   *  answers later. `'force'` relaxes continuously; anything else eases to its
   *  answer. Default `'force'`. */
  algorithm?: string | LayoutFn | LayoutPlanner;
  layout?: LayoutOptions;
  /** The relaxation's forces, and when a live run of it counts as at rest. */
  force?: Omit<ForceProducerOptions<TPose>, 'poseDescriptor' | 'frame'>;
  /** Frames an eased layout takes to arrive. Default 24; 0 or fewer arrives on the first. */
  frames?: number;
  easing?: EasingFn;
  read?: DiagramNodeReader;
  /** The undo entry's name. Default `'Layout'`. */
  label?: string;
  /** Fires once the run has settled or been stopped and its poses are in the
   *  document, with how many participants moved. Not for a run that never
   *  starts: a planner's answer arriving after a node moved or resized is
   *  dropped, and nothing runs until the next `start`. */
  onSettle?: (moved: number) => void;
  /** Hears why a `LayoutPlanner` failed to answer, and no run starts. Unset,
   *  the failure goes to `console.error`. */
  onError?: (error: unknown) => void;
  /** Whether a node or edge appearing or disappearing re-heats the run.
   *  Default true — a diagram that ignores a new edge looks broken. */
  reheatOnGraphChange?: boolean;
  /** Clock injection, for tests. Defaults to `requestAnimationFrame`. */
  requestFrame?: (cb: (t: number) => void) => number;
  cancelFrame?: (handle: number) => void;
}

/** Controls for a live layout run, from {@link useLiveLayout}. */
export interface LiveLayout {
  /** Heat and run. Idempotent while running, which includes waiting on a
   *  planner's answer; an answer that finds a node moved or resized since it
   *  was asked for is dropped, and leaves nothing running. */
  start(): void;
  /** Finish now: commit where the nodes stand. A planner's answer still to
   *  come is dropped. */
  stop(): void;
  /** Abandon: the document keeps the poses it had. */
  cancel(): void;
  /** Rebuild the graph and run again from where the nodes are now. */
  restart(): void;
  isRunning(): boolean;
}

/** The graph `o.source` describes now, by page. */
function graphsOf<TPose>(o: UseLiveLayoutOptions<TPose>): PageGraphs {
  return pageGraphsOf(o.scene, o.source, { ...(o.read ? { read: o.read } : {}), frame: frameFor(o) });
}

/** What `o.algorithm` plans for each page of `graphs`: `null` for a relaxation, which has
 *  no destination, and a promise from a planner that answers later. */
function planFor<TPose>(graphs: PageGraphs, o: UseLiveLayoutOptions<TPose>): LayoutPlan | Promise<LayoutPlan> | null {
  const algorithm = o.algorithm ?? 'force';
  if (algorithm === 'force') return null;
  if (typeof algorithm === 'object') return planPages(graphs, (graph) => plannerPlan(algorithm, graph, o.layout));
  const layout = layoutOf(algorithm);
  return planPages(graphs, (graph) => planOf(layout, graph, o.layout));
}

/** The producer that eases from `graphs` to `plan`, or relaxes each page when
 *  there is no plan. */
function producerFor<TPose>(graphs: PageGraphs, plan: LayoutPlan | null, o: UseLiveLayoutOptions<TPose>): LiveLayoutProducer<TPose> {
  if (plan === null) {
    return producersTogether(graphs.parts.map((graph) =>
      ({ graph, produce: forceProducer<TPose>(graph, { ...o.layout, ...o.force, frame: frameFor(o) }) })));
  }
  return easedProducer<TPose>(graphs.all, () => plan.moves, {
    ...(o.frames === undefined ? {} : { frames: o.frames }),
    ...(o.easing ? { easing: o.easing } : {}),
  });
}

/**
 * Run a layout live against a scene, each page of a paged one on its own, as
 * `layoutDiagram` lays it out.
 *
 * The returned handle is stable. Dragging a participant while it runs needs no
 * wiring: the consumer's move tool publishes an override, and the run treats
 * that as a pin.
 */
export function useLiveLayout<TPose>(opts: UseLiveLayoutOptions<TPose>): LiveLayout {
  const optsRef = useLatest(opts);

  const producer = useRef<LiveLayoutProducer<TPose> | null>(null);
  const producerFrame = useRef(0);
  const shape = useRef('');
  /** The routes the run's layout laid out, written once it arrives. */
  const routes = useRef<LayoutRoutes | undefined>(undefined);
  /** Whether a gesture held a participant during the run: the routes were
   *  laid out around where it was going, not where it was put. */
  const held = useRef(false);
  /** The participants the run's graph pinned when it heated: one locked since is held. */
  const pinnedAtStart = useRef<ReadonlySet<string>>(new Set());
  const eased = useEasedRoutes<TPose>();

  const pending = usePendingPlan();

  /** Set the run up to ease from `graphs` to `plan`, or to relax them when
   *  there is no plan. */
  const install = useCallback((graphs: PageGraphs, plan: LayoutPlan | null): void => {
    const o = optsRef.current;
    producerFrame.current = 0;
    held.current = false;
    pinnedAtStart.current = new Set(graphs.all.nodes.filter((n) => n.pinned).map((n) => n.id));
    routes.current = routesOf(graphs.all, plan ?? { moves: new Map() });
    eased.set(routeEasings(o.scene, graphs.all, routes.current));
    producer.current = producerFor(graphs, plan, o);
  }, [optsRef, eased]);

  // A step that throws ends the run with its node overrides released; the routes go with them.
  const step = useCallback((ctx: PoseRunCtx<TPose>): PoseRunStep<TPose> => droppingOnThrow(eased, () => {
    const o = optsRef.current;
    if (producer.current === null) return { poses: [], done: true };
    if (ctx.pinned.size > 0) held.current = true;
    const frame = producerFrame.current++;
    const { result, done } = producer.current({ pinned: ctx.pinned, frame, documentPose: (id) => documentWorldPose(o.scene, id) });
    // A participant locked since the run heated stays put, so the routes laid out around where it was going are not written.
    for (const id of result.keys()) {
      if (!pinnedAtStart.current.has(id) && o.scene.get(id as NodeId) !== undefined && o.scene.isLocked(id as NodeId)) held.current = true;
    }
    const poses = layoutPoses(o.scene, withoutPinned(result, ctx.pinned), frameFor(o), (id) => ctx.pinned.has(id as NodeId));
    // Routes ease only toward where they will be written, which a held run never writes.
    const { u } = progress(frame, o.frames ?? EASE_FRAMES, o.easing ?? easeInOutQuad);
    eased.show(o.scene, held.current ? null : u, (id) => poses.get(id) ?? ctx.pinned.get(id as NodeId), frameFor(o));
    return { poses: [...poses] as [NodeId, TPose][], done };
  }), [optsRef, eased]);

  const run = usePoseRun<TPose>({
    scene: opts.scene,
    step,
    // Eased routes go once the routes are in the document, so no frame shows the old ones.
    onCommit: (moved) => { eased.drop(); optsRef.current.onSettle?.(moved); },
    // Routes match where the layout was going, so only a run that got there
    // with nothing held along the way writes them.
    commitWith: (finished) => {
      if (!finished || held.current || routes.current === undefined) return;
      const scene = optsRef.current.scene;
      for (const [id, data] of routeWrites(scene as never, routes.current)) scene.update(id as never, { data });
    },
    ...(opts.label ? { label: opts.label } : {}),
    ...(opts.requestFrame ? { requestFrame: opts.requestFrame } : {}),
    ...(opts.cancelFrame ? { cancelFrame: opts.cancelFrame } : {}),
  });

  /** Read the graph and set the run up on it: true once it is ready to run,
   *  false while a planner's answer is on its way, after which it starts the
   *  run itself. */
  const build = useCallback((): boolean => {
    const graphs = graphsOf(optsRef.current);
    shape.current = shapeOf(graphs.all);
    const failed = (error: unknown): void => {
      const onError = optsRef.current.onError;
      if (onError) onError(error);
      else console.error(error);
    };
    let plan: ReturnType<typeof planFor>;
    // A planner that throws as it is asked has failed to answer, as one whose promise rejects has; a layout's throw is
    // the caller's.
    if (typeof optsRef.current.algorithm === 'object') {
      try {
        plan = planFor(graphs, optsRef.current);
      } catch (error) {
        pending.drop();
        producer.current = null;
        failed(error);
        return false;
      }
    } else {
      plan = planFor(graphs, optsRef.current);
    }
    if (plan === null || !isPromise(plan)) {
      install(graphs, plan);
      return true;
    }
    // The answer is for this scene's graph: a scene swapped in meanwhile is another document, however alike.
    const scene = optsRef.current.scene;
    pending.request(plan, (answer) => {
      if (optsRef.current.scene !== scene || !sameGraph(graphs.all, graphsOf(optsRef.current).all)) return;
      install(graphs, answer);
      run.start();
    }, failed);
    return false;
  }, [optsRef, install, pending, run]);

  /** Abandon whatever is running or awaited, and start again from where the
   *  nodes are now. */
  const restart = useCallback((): void => {
    pending.drop();
    run.cancel();
    eased.drop();
    if (build()) run.start();
  }, [pending, run, build, eased]);

  // A node or edge appearing or disappearing is a new problem, so the run
  // re-heats rather than finishing the one it started on. A planner is asked
  // again, since its answer has no place for what changed.
  useEffect(() => {
    if (opts.reheatOnGraphChange === false) return;
    return opts.scene.subscribe(() => {
      if (!run.isRunning() && !pending.isWaiting()) return;
      if (shapeOf(graphsOf(optsRef.current).all) === shape.current) return;
      if (typeof optsRef.current.algorithm === 'object') restart();
      else build();
    });
  }, [opts.scene, opts.reheatOnGraphChange, run, build, restart, pending, optsRef]);

  return useMemo<LiveLayout>(() => ({
    start() {
      if (run.isRunning() || pending.isWaiting()) return;
      if (build()) run.start();
    },
    stop: () => { pending.drop(); run.stop(); eased.drop(); },
    cancel: () => { pending.drop(); run.cancel(); eased.drop(); },
    restart,
    isRunning: () => run.isRunning() || pending.isWaiting(),
  }), [run, build, restart, eased, pending]);
}

/** `result` less the pinned participants. A pinned one takes its subtree out
 *  of the frame with it: its rows and labels are ids of their own, and left in
 *  they would be published from the pose the document still holds. */
function withoutPinned<T>(result: ReadonlyMap<string, T>, pinned: ReadonlyMap<NodeId, unknown>): ReadonlyMap<string, T> {
  if (pinned.size === 0) return result;
  const kept = new Map(result);
  for (const id of pinned.keys()) kept.delete(id as string);
  return kept;
}

/** Where the document holds `id` now, in world, or `undefined` for a node it lacks. */
function documentWorldPose<TPose>(scene: Scene<unknown, string, TPose>, id: string): TPose | undefined {
  if (scene.get(id as NodeId) === undefined) return undefined;
  const sc = scene as unknown as AnyScene;
  return composeWorldPose(scenePoseAdapter(sc), id, sc.composition.compose) as TPose;
}

function droppingOnThrow<T>(eased: { drop(): void }, run: () => T): T {
  try {
    return run();
  } catch (err) {
    eased.drop();
    throw err;
  }
}

/** The layouts that ease rather than relax, for a consumer choosing one. */
export const EASED_LAYOUTS: Readonly<Record<string, LayoutFn>> = Object.freeze({
  layered,
  tree,
  chain,
  grid,
});
