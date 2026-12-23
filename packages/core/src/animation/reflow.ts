import { useEffect, useMemo } from 'react';
import { useLatest } from '@weasel-js/react';
import { RECT_POSE_DESCRIPTOR, type PoseDescriptor } from '../core/geometry/poseDescriptor';
import { documentPose, effectivePose, type PosedNode, type PoseSource } from '../core/scene/effectivePose';
import type { NodeId, PoseOverrides } from '../core/scene/types';
import type { ReflowTransition } from '../layout/types';
import { animateGlide, createGlide, halt, type Glide } from './reflowGlide';
import type { Animator, KeyEasing, SpringPresetName } from '@weasel-js/animator';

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
   *  A pose with no axes glides by `lerp` alone, and a retarget restarts it. */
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
   *  changes reach it as they reach this one. */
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

/** The animator's cancel-key for one node's glide. */
const keyFor = (id: string): string => `reflow:${id}`;

function samePoseDeep(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  const ka = Object.keys(a);
  if (ka.length !== Object.keys(b).length) return false;
  for (const k of ka) {
    if (!Object.hasOwn(b, k) || !samePoseDeep((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k])) return false;
  }
  return true;
}

/** One commit per animator frame for every override marked since the last.
 *  Ticks only mark the frame dirty, so all glides publish at once. */
function createTickCommits(
  overrides: { commit(): void },
  animator: Animator,
): { mark(): void; subscribe(): void; unsubscribe(): void } {
  let dirty = false;
  let unsubscribe: (() => void) | null = null;
  return {
    mark: () => { dirty = true; },
    subscribe() {
      if (unsubscribe) return;
      unsubscribe = animator.onTick(() => {
        if (!dirty) return;
        dirty = false;
        overrides.commit();
      });
    },
    unsubscribe() {
      if (!unsubscribe) return;
      unsubscribe();
      unsubscribe = null;
    },
  };
}

function makeReflow<TPose>(
  scene: ReflowScene<TPose>,
  animator: Animator,
  read: () => ReflowTransitionOptions<TPose>,
): AnimatedReflow<TPose> {
  return {
    ...makeGlides(scene, animator, read),
    over: (other, geometry) => makeReflow(other, animator, () => {
      const { geometry: own, ...timing } = read();
      return { ...timing, geometry: geometry(own ?? (RECT_POSE_DESCRIPTOR as unknown as PoseDescriptor<TPose>)) };
    }),
  };
}

/** False for a glide canceled through the animator: it stopped short of its slot and nothing is carrying it there. */
function onCourse<TPose>(animator: Animator, g: Glide<TPose>): boolean {
  return samePoseDeep(g.entry.pose, g.slot) ||
    (g.target ? g.target.active : g.handle !== null && animator.live().some(({ id }) => id === g.handle?.id));
}

function makeGlides<TPose>(
  scene: ReflowScene<TPose>,
  animator: Animator,
  read: () => ReflowTransitionOptions<TPose>,
): Omit<AnimatedReflow<TPose>, 'over'> {
  const glides = new Map<string, Glide<TPose>>();
  const commits = createTickCommits(scene.overrides, animator);
  const unsubscribeIfIdle = (): void => {
    if (glides.size === 0) commits.unsubscribe();
  };

  const release = (id: string, g: Glide<TPose>): void => {
    if (glides.get(id) === g) glides.delete(id);
    const nid = id as NodeId;
    scene.overrides.clear(nid, g.entry);
    commits.mark();
  };

  const run = (id: string, g: Glide<TPose>, to: TPose, settling: boolean): void => {
    const from = g.entry.pose as TPose;
    g.settling = settling;
    if (samePoseDeep(from, to)) {
      halt(g);
      g.slot = to;
      g.entry.pose = to;
      if (settling) release(id, g);
      scene.overrides.commit();
      unsubscribeIfIdle();
      return;
    }
    // Already on its way there: whatever is moving it finishes the job.
    if (g.target?.active && samePoseDeep(g.slot, to)) return;
    const onDone = (): void => {
      if (g.target?.active || !g.settling) return;
      release(id, g);
      unsubscribeIfIdle();
    };
    commits.subscribe();
    g.handle = animateGlide(animator, g, from, to, read(), keyFor(id), onDone, commits.mark);
    scene.overrides.commit();
  };

  const stop = (id: string): void => {
    const g = glides.get(id);
    if (!g) return;
    glides.delete(id);
    halt(g);
    const nid = id as NodeId;
    scene.overrides.clear(nid, g.entry);
    unsubscribeIfIdle();
  };

  /** The glide of the node `id` names now: one left from a node that had the id before it ends here. */
  const glideOf = (id: string): Glide<TPose> | undefined => {
    const g = glides.get(id);
    if (!g || !scene.incarnation || !scene.get(id as NodeId) || scene.incarnation(id as NodeId) === g.born) return g;
    stop(id);
    return undefined;
  };

  const start = (id: string, pose: TPose): Glide<TPose> => {
    const descriptor = read().geometry ?? (RECT_POSE_DESCRIPTOR as unknown as PoseDescriptor<TPose>);
    const g = createGlide(pose, descriptor, commits.mark, scene.incarnation?.(id as NodeId));
    glides.set(id, g);
    return g;
  };

  // The glide for `id`, created if absent, starting from `from` when given,
  // and installed as a ply if it is not one: its place among other writers' is left alone.
  const claim = (
    id: string,
    node: PosedNode<TPose>,
    g: Glide<TPose> | undefined,
    from: TPose | undefined,
  ): Glide<TPose> => {
    if (!g) {
      g = start(id, from ?? effectivePose(scene, node));
    } else if (from !== undefined) {
      halt(g);
      g.slot = from;
      g.entry.pose = from;
    }
    if (!scene.overrides.has(id as NodeId, g.entry)) scene.overrides.set(id as NodeId, g.entry);
    return g;
  };

  return {
    glide(id, pose, opts) {
      const node = scene.get(id as NodeId);
      if (!node) return;
      const from = opts?.from;
      const g = glideOf(id);
      if (g && from === undefined && !g.settling && samePoseDeep(g.slot, pose) && onCourse(animator, g)) return;
      run(id, claim(id, node, g, from), pose, false);
    },
    settle(id, opts) {
      const from = opts?.from;
      const g = glideOf(id);
      if (!g && from === undefined) return;
      const node = scene.get(id as NodeId);
      if (!node) { stop(id); return; }
      const home = documentPose(scene, node);
      if (g && from === undefined) {
        if (g.settling && samePoseDeep(g.slot, home) && onCourse(animator, g)) return;
        run(id, g, home, true);
        return;
      }
      run(id, claim(id, node, g, from), home, true);
    },
    stop,
    poseOf: (id) => glideOf(id)?.entry.pose,
    dispose() {
      for (const id of [...glides.keys()]) stop(id);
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
