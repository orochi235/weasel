import { checkTargetTween, createTarget, type AnimationHandle, type Animator, type Target } from '@weasel-js/animator';
import { defaultMotionMs } from '../motionMs';
import { poseKey, tweenPose } from '../poseHelpers';
import { startWatched } from '../watchedStart';
import type { LifecycleAdapter, LifecycleAnimation } from './animateLifecycle';
import { setPoseInstant } from './instantPose';
import { lifetimeOf, writingWhile } from './lifetime';

/** The nodes one `animateLifecycle` is showing out. */
export interface Exits<TPose> {
  /** Show node `id` out to `exitTo` of its pose, then remove it. Nothing for a node already leaving. `home` is the
   *  node's own pose where the adapter holds a passing one; without it, the adapter's. The removal leaves `keep`,
   *  for an adapter with `removeNodes`. */
  start(id: string, exitTo: (current: TPose) => TPose, home?: { readonly final: TPose }, keep?: readonly string[], undoInsert?: boolean): void;
  /** End `id`'s exit, if one is running, and remove the node now. */
  hasten(id: string): void;
  /** The leaving node whose removal will take `id`: `id` itself while it is leaving, or a node leaving with it in
   *  its subtree or among its dependents. `undefined` when no running exit holds it. */
  holder(id: string): string | undefined;
}

/** The reads that say what removing a node takes with it. */
interface CascadeReads {
  getRemovalClosure?(ids: readonly string[], keep?: readonly string[]): readonly string[];
  getChildren?(parentId: string | null): readonly string[];
}

/** Every id removing `id` takes, `id` included and `keep` left out: the adapter's closure where it reads one, else its
 *  subtree. */
function takenBy(adapter: CascadeReads, id: string, keep: readonly string[]): ReadonlySet<string> {
  if (adapter.getRemovalClosure) return new Set([id, ...adapter.getRemovalClosure([id], keep).filter((taken) => !keep.includes(taken))]);
  const out = new Set<string>();
  const walk = (at: string): void => {
    out.add(at);
    for (const child of adapter.getChildren?.(at) ?? []) walk(child);
  };
  walk(id);
  return out;
}

/** What shows one exit. */
interface ExitShow<TPose> {
  readonly id: string;
  /** What the node's removal will take with it, read as the exit starts. */
  readonly taken: ReadonlySet<string>;
  readonly to: TPose;
  readonly ms: number;
  readonly alive: () => boolean;
  /** Start an animation of the exit's own, which `stop` ends. Its ending early removes the node. */
  run<H extends AnimationHandle>(begin: () => H, stop: (handle: H) => void): void;
  /** Stop showing the exit, and leave whatever `id` names alone. */
  drop(): void;
  /** Stop showing the exit and remove the node, unless it has gone already. */
  remove(): void;
}

/** Shows an exit through a hold on the node's pose target, so its document pose stands throughout. */
function holdExit<TPose>(
  animator: Animator, target: Target<TPose>, opts: LifecycleAnimation<TPose>, show: ExitShow<TPose>,
): void {
  const { to, ms } = show;
  let at = target.read();
  target.stop({ commit: false });
  const travel = createTarget<TPose>({ axes: target.axes, get: () => at, set: (pose) => { at = pose; } });
  const lerp = opts.geometry?.lerp;
  show.run(() => animator.tween<TPose>({
    target: travel, to, ms,
    easing: opts.easing,
    interpolate: lerp && ((a, b, t) => lerp(a, b, t)),
    cancelKey: poseKey(show.id),
    interrupt: false,
    onTick: () => { if (!show.alive()) show.drop(); },
    onDone: show.remove,
  }), (tween) => tween.cancel());
  show.run(() => animator.hold<TPose>({
    target,
    value: () => travel.read(),
    // `cancelAll` stops the tween and then this, which commits what it shows at any weight above 0.
    weight: () => (travel.active ? 1 : 0),
    label: 'exit',
  }), (hold) => hold.release({ commit: false }));
}

export function createExits<TNode extends { id: string }, TPose>(
  adapter: LifecycleAdapter<TNode, TPose>,
  animator: Animator,
  opts: LifecycleAnimation<TPose>,
): Exits<TPose> {
  const leaving = new Map<string, ExitShow<TPose>>();

  /** An exit that has yet to show anything. `restore` puts the node's own pose back for its removal. */
  function open(id: string, to: TPose, ms: number, keep: readonly string[], restore: () => void, undoInsert: boolean): ExitShow<TPose> {
    const taken = takenBy(adapter as CascadeReads, id, keep);
    const alive = lifetimeOf(adapter, id);
    const stops: (() => void)[] = [];
    let over = false;
    const show: ExitShow<TPose> = {
      id, taken, to, ms, alive,
      run(begin, stop) {
        if (over) return;
        const { handle, unwatch } = startWatched(animator, begin, show.remove);
        const end = (): void => { unwatch(); stop(handle); };
        // A start listener can have ended the exit, and put another node in its place, ahead of the handle.
        if (over) end();
        else stops.push(end);
      },
      drop() {
        if (over) return;
        over = true;
        leaving.delete(id);
        for (const stop of stops) stop();
      },
      remove() {
        if (over) return;
        const here = alive();
        show.drop();
        if (!here) return;
        restore();
        if (undoInsert && adapter.removeNodes) adapter.removeNodes([id], keep, true);
        else if (keep.length > 0 && adapter.removeNodes) adapter.removeNodes([id], keep);
        else adapter.removeNode(id);
      },
    };
    return show;
  }

  return {
    start(id, exitTo, home, keep = [], undoInsert = false) {
      const running = leaving.get(id);
      if (running?.alive()) return;
      running?.drop();
      const target = adapter.poseTarget?.(id, opts.geometry);
      const pose = target ? target.committed() : home ? home.final : adapter.getPose(id);
      const to = exitTo(pose);
      const ms = opts.ms ?? defaultMotionMs();
      if (target) checkTargetTween(target, { to, ms });
      const show = open(id, to, ms, keep, () => {
        if (!target) {
          setPoseInstant(adapter, id, pose);
          return;
        }
        target.stop({ commit: false });
        // At rest a commit shows itself at once, which puts the pose back in a store that held the one on screen.
        if (!undoInsert) target.commit(target.committed());
      }, undoInsert);
      leaving.set(id, show);
      try {
        if (target) holdExit(animator, target, opts, show);
        else {
          show.run(() => tweenPose(animator, writingWhile(adapter, show.alive, show.drop), {
            id, to, ms, easing: opts.easing, geometry: opts.geometry, recordOp: false, onDone: show.remove,
          }), (tween) => tween.cancel());
        }
      } catch (error) {
        show.drop();
        throw error;
      }
    },
    hasten: (id) => leaving.get(id)?.remove(),
    holder(id) {
      const own = leaving.get(id);
      if (own?.alive()) return id;
      for (const show of leaving.values()) if (show.alive() && show.taken.has(id)) return show.id;
      return undefined;
    },
  };
}
