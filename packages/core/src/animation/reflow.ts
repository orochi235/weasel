import { useEffect, useMemo } from 'react';
import { useLatest } from '@weasel-js/react';
import { createPart, getOwn } from '@weasel-js/registry';
import { RECT_POSE_DESCRIPTOR, type PoseDescriptor } from '../core/geometry/poseDescriptor';
import { documentPose, effectivePose, type PosedNode, type PoseSource } from '../core/scene/posing/effectivePose';
import type { PoseOverrides } from '../core/scene/types';
import type { NodeId } from '@weasel-js/routing';
import type { ReflowGlideOptions, ReflowTransition } from '../layout/types';
import {
  animateGlide, anyCarried, carried, createGlide, createGlideFeed, halt, restAt, wayTo, type Glide, type GlideFeed,
} from './reflowGlide';
import { SWEEP_FLOOR } from './targetSweep';
import type { AnimationHandle, Animator, KeyEasing, SpringPresetName } from '@weasel-js/animator';

/** How a reflowed sibling travels: a duration and easing, or a spring. */
export interface ReflowTransitionOptions<TPose> {
  /** Default 200, and 0 under `prefers-reduced-motion`. Ignored under `spring`. */
  ms?: number;
  easing?: KeyEasing;
  /** Travel on a spring instead of a duration. A retarget starts a new spring
   *  from the pose on screen at the speed the node was moving. */
  spring?: {
    preset?: SpringPresetName;
    stiffness?: number;
    damping?: number;
    mass?: number;
  };
  /** Supplies the pose's axes, and its `lerp` is the path a timed glide
   *  follows. Default `RECT_POSE_DESCRIPTOR`, each axis in a straight line.
   *  A pose with no axes glides by `lerp` alone, and a retarget restarts it. Keep it one object:
   *  a glide asked for under another descriptor starts over, at rest, from
   *  the pose on screen. */
  geometry?: PoseDescriptor<TPose>;
  /** Names each glide in `animator.watch` and `live()`. Default `'reflow'`. */
  label?: string;
}

/** A {@link ReflowTransition} the animator drives. `dispose` drops every
 *  override it holds; the transition stays usable afterward. */
export interface AnimatedReflow<TPose = unknown> extends ReflowTransition<TPose> {
  dispose(): void;
  /** The same transition over another scene: its animator, timing and label,
   *  for poses `geometry` describes given this one's descriptor. Option
   *  changes reach it as they reach this one. A node settling there whose glide
   *  is canceled through the animator is let go of, not held where it stopped. */
  over<TOther>(
    scene: ReflowScene<TOther>,
    geometry: (mine: PoseDescriptor<TPose>) => PoseDescriptor<TOther>,
  ): AnimatedReflow<TOther>;
}

/** The part of a scene a reflow transition reads and overrides. */
export interface ReflowScene<TPose> extends PoseSource<TPose> {
  readonly overrides: PoseOverrides<TPose>;
  /** Optional, as `Scene.incarnation`: with it, a glide ends where another node takes over its id. */
  incarnation?(id: NodeId): number | undefined;
}

/** What precedes a node's id in the animator's cancel-key for its glide. */
const KEY = 'reflow:';

/** False for a glide canceled through the animator: it stopped short of its slot and nothing is carrying it there. */
function onCourse<TPose>(animator: Animator, g: Glide<TPose>): boolean {
  return samePoseDeep(g.entry.pose, g.slot) || carried(animator, g);
}

function samePoseDeep(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const ka = Object.keys(a);
  if (ka.length !== Object.keys(b).length) return false;
  for (const k of ka) {
    if (!Object.hasOwn(b, k) || !samePoseDeep(getOwn(a as Record<string, unknown>, k), getOwn(b as Record<string, unknown>, k))) return false;
  }
  return true;
}

const runReaders = new WeakMap<object, (id: string) => object | undefined>();

/** Answers the run a built-in transition is carrying, for writers that share the transition. */
export function reflowRun(transition: object, id: string): object | undefined {
  return runReaders.get(transition)?.(id);
}

function makeReflow<TPose>(
  scene: ReflowScene<TPose>,
  animator: Animator,
  read: () => ReflowTransitionOptions<TPose>,
  letsGo = false,
): AnimatedReflow<TPose> {
  const { runOf, ...glides } = makeGlides(scene, animator, read, letsGo);
  const transition: AnimatedReflow<TPose> = {
    ...glides,
    over: (other, geometry) => {
      // One descriptor for each of this one's: a new one on every read would restart every glide.
      const described = createPart(geometry);
      return makeReflow(other, animator, () => {
        const { geometry: own, ...timing } = read();
        return { ...timing, geometry: described(own ?? (RECT_POSE_DESCRIPTOR as unknown as PoseDescriptor<TPose>)) };
      }, true);
    },
  };
  runReaders.set(transition, runOf);
  return transition;
}

/** The glides one transition holds, each shown through an override of its own; `emptied` runs as the last is stopped. */
function createClaims<TPose>(scene: ReflowScene<TPose>, animator: Animator, emptied: () => void) {
  const glides = new Map<string, Glide<TPose>>();
  let sweepAt = SWEEP_FLOOR;
  const gone = (id: string): boolean => scene.get(id as NodeId) === undefined;
  const stop = (id: string): void => {
    const g = glides.get(id);
    if (!g) return;
    glides.delete(id);
    scene.overrides.clear(id as NodeId, g.entry);
    halt(g);
    if (glides.size === 0) emptied();
  };
  return {
    stop, gone,
    stopSettling(id: string): void {
      const g = glides.get(id);
      if (g?.settling && !g.run?.starting && !carried(animator, g)) stop(id);
    },
    stopAll(): void {
      for (const id of [...glides.keys()]) stop(id);
    },
    all: () => glides.values(),
    held: (id: string) => glides.get(id),
    /** The glide of the node `id` names now: one left from a node that had the id before it ends here. */
    of(id: string): Glide<TPose> | undefined {
      const g = glides.get(id);
      if (!g) return undefined;
      if (!gone(id) && (!scene.incarnation || scene.incarnation(id as NodeId) === g.born)) return g;
      stop(id);
      return undefined;
    },
    claim(id: string, g: Glide<TPose>): void {
      if (!glides.has(id) && glides.size >= sweepAt) {
        for (const [key, held] of glides) if (gone(key) && !carried(animator, held)) stop(key);
        sweepAt = Math.max(SWEEP_FLOOR, glides.size * 2);
      }
      glides.set(id, g);
    },
    forget: (id: string) => glides.delete(id),
    /** Installed as a ply only if it is not one: its place among other writers' is left alone. */
    install(id: string, g: Glide<TPose>): void {
      if (!scene.overrides.has(id as NodeId, g.entry)) scene.overrides.set(id as NodeId, g.entry);
    },
  };
}

function createGlideStarter<TPose>(
  scene: ReflowScene<TPose>,
  animator: Animator,
  glides: ReturnType<typeof createClaims<TPose>>,
  feed: GlideFeed,
  letsGo: boolean,
) {
  const { stop, claim, install } = glides;
  return (
    id: string, next: Glide<TPose>, g: Glide<TPose> | undefined,
    request: {
      start: TPose; to: TPose; opts: ReflowTransitionOptions<TPose>; by: PoseDescriptor<TPose>;
      settling: boolean; shows: boolean; reuse: boolean;
    },
  ): void => {
    const { start, to, opts, by, settling, shows, reuse } = request;
    const previous = g && { ...g };
    const pose = g?.entry.pose;
    const run = { starting: true, finished: false };
    const owns = (): boolean => glides.held(id) === next && next.run === run;
    claim(id, next);
    next.run = run;
    next.settling = settling;
    let handle: AnimationHandle;
    try {
      if (g && !reuse) restAt(next, start, by, feed);
      const target = next.target;
      handle = animateGlide(animator, next, start, to, opts, KEY + id, () => {
        if (owns()) run.finished = true;
        if (glides.held(id) === next && next.target === target && next.run?.finished
          && !target?.active && (next.settling || glides.gone(id))) stop(id);
      }, feed.mark);
    } catch (error) {
      if (owns()) {
        if (previous) {
          if (previous.target && previous.target === next.target && !Object.is(previous.target.committed(), previous.slot)) {
            previous.target.commit(previous.slot);
          }
          Object.assign(next, previous);
          next.entry.pose = pose;
        } else glides.forget(id);
        scene.overrides.commit();
      }
      throw error;
    }
    if (previous && (!reuse || !previous.target)) halt(previous);
    if (!owns()) {
      handle.cancel({ commit: false });
      return;
    }
    next.handle = handle;
    run.starting = false;
    if (letsGo) glides.stopSettling(id);
    if (!owns()) return;
    if (carried(animator, next)) feed.open(!next.target);
    if (shows) install(id, next);
    scene.overrides.commit();
  };
}

/** `letsGo`: a settling glide stopped from outside lets go of its node, rather than holding it to be asked again. */
function makeGlides<TPose>(
  scene: ReflowScene<TPose>,
  animator: Animator,
  read: () => ReflowTransitionOptions<TPose>,
  letsGo: boolean,
) {
  const glides = createClaims(scene, animator, () => feed.close());
  const { stop, install, claim } = glides;

  const feed = createGlideFeed(
    scene.overrides, animator, () => {
      if (letsGo) for (const g of glides.all()) if (g.settling) return true;
      return anyCarried(animator, glides.all());
    },
    letsGo ? (key) => { if (key.startsWith(KEY)) glides.stopSettling(key.slice(KEY.length)); } : undefined,
  );

  const startGlide = createGlideStarter(scene, animator, glides, feed, letsGo);

  const make = (id: string, pose: TPose, by: PoseDescriptor<TPose>): Glide<TPose> =>
    createGlide(pose, by, feed, scene.incarnation?.(id as NodeId));

  const land = (id: string, g: Glide<TPose> | undefined, to: TPose, settling: boolean, by: PoseDescriptor<TPose>): void => {
    if (settling) {
      stop(id);
      return;
    }
    const next = g ?? make(id, to, by);
    if (g) {
      const previous = { ...g };
      g.run = null;
      g.settling = false;
      restAt(g, to, by, feed);
      halt(previous);
      if (glides.held(id) !== g || g.run !== null) return;
    }
    claim(id, next);
    install(id, next);
    scene.overrides.commit();
  };

  /** Move `id` from `from`, or from where it is shown, to `to`. Throws, and moves nothing, for a pose with neither
   *  axes nor `lerp`; one `to` cannot be reached from by degrees lands at once. */
  const run = (
    id: string, node: PosedNode<TPose>, g: Glide<TPose> | undefined, from: TPose | undefined, to: TPose, settling: boolean,
  ): void => {
    const opts = read();
    const by = opts.geometry ?? (RECT_POSE_DESCRIPTOR as unknown as PoseDescriptor<TPose>);
    const shows = !settling || from !== undefined;
    if (g && from === undefined && g.by === by && samePoseDeep(g.slot, to)
      && (g.target?.active || (g.settling === settling && onCourse(animator, g)))) {
      g.settling = settling;
      if (shows) install(id, g);
      return;
    }
    const start = from ?? (g?.by === by ? g.entry.pose as TPose : effectivePose(scene, node));
    if (samePoseDeep(start, to)) {
      land(id, g, to, settling, by);
      return;
    }
    const way = wayTo(g, by, start, to);
    if (way === null) {
      land(id, g, to, settling, by);
      return;
    }
    const reuse = way === 'on' && from === undefined && !g?.run?.starting;
    startGlide(id, g ?? make(id, start, by), g, { start, to, opts, by, settling, shows, reuse });
  };

  return {
    glide(id: string, pose: TPose, opts?: ReflowGlideOptions<TPose>) {
      const node = scene.get(id as NodeId);
      if (!node) return;
      const from = opts?.from;
      const g = glides.of(id);
      run(id, node, g, from, pose, false);
    },
    settle(id: string, opts?: ReflowGlideOptions<TPose>) {
      const from = opts?.from;
      const g = glides.of(id);
      if (!g && from === undefined) return;
      const node = scene.get(id as NodeId);
      if (!node) { stop(id); return; }
      const home = documentPose(scene, node);
      run(id, node, g, from, home, true);
    },
    stop,
    poseOf: (id: string) => glides.of(id)?.entry.pose,
    settling: (id: string) => glides.of(id)?.settling ?? false,
    runOf: (id: string) => glides.held(id)?.run ?? undefined,
    dispose() {
      glides.stopAll();
    },
  };
}

/**
 * A reflow transition over `animator`. Each node it moves has an animation
 * target whose committed value is the slot the layout wants it shown at, and
 * a new slot is a new animation on that target under the key `reflow:<id>`:
 * a timed glide adds to the ones still running, a spring interrupts them at
 * their velocity, and `animator.cancelKey` reaches one node's. Another reflow
 * on the animator gliding a node of the same id shares the key and is left
 * running. See
 * {@link useAnimatedReflow} for the hook form.
 */
export function createReflowTransition<TPose>(
  scene: ReflowScene<TPose>,
  animator: Animator,
  opts: ReflowTransitionOptions<TPose> = {},
): AnimatedReflow<TPose> {
  return makeReflow(scene, animator, () => opts);
}

/**
 * Opt a canvas's layout reflow into animation: pass the result to
 * `<SceneCanvas reflowTransition>` and siblings a drag displaces glide to
 * their slots instead of snapping. `null` (or `false`) turns it off, and
 * whatever it was holding snaps home. Option changes apply from the next
 * glide on, without rebuilding.
 */
export function useAnimatedReflow<TPose>(
  scene: ReflowScene<TPose>,
  animator: Animator,
  opts: ReflowTransitionOptions<TPose> | null | false | undefined,
): AnimatedReflow<TPose> | null {
  const latest = useLatest(opts || {});
  const enabled = !!opts;
  const reflow = useMemo(
    () => (enabled ? makeReflow(scene, animator, () => latest.current) : null),
    [enabled, scene, animator, latest],
  );
  useEffect(() => () => reflow?.dispose(), [reflow]);
  return reflow;
}
