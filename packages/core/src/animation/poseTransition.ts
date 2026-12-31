import { useEffect, useMemo } from 'react';
import { useLatest } from '@weasel-js/react';
import { loadVersion } from '../core/scene/saving/loadVersion';
import type { PoseRemoval, PoseWrite, RemovedNode, ScenePoseReports } from '../core/scene/poseWrites/poseWrites';
import type { PoseOverrides } from '../core/scene/types';
import type { NodeId } from '@weasel-js/routing';
import type { ReflowTransition } from '../layout/types';
import { reflowRun } from './reflow';
import { SWEEP_FLOOR } from './targetSweep';
import { createDepartures, type Departures } from './departures';

/**
 * Which pose writes a canvas glides, and through what: `<SceneCanvas
 * poseTransition>`. The transition is the kind `reflowTransition` takes, and
 * one object can serve both.
 */
export interface PoseTransitionSeat<TPose> {
  /** Shows each glide through a pose override; writes nothing. */
  transition: ReflowTransition<TPose>;
  /** Whether an existing node’s pose write glides. Default {@link glidesByDefault}. */
  glides?: (write: PoseWrite<TPose>) => boolean;
  /** Where a node the scene adds is first shown, given the pose it was added
   *  at. Absent, an added node appears in place. */
  enter?: (pose: TPose) => TPose;
  /** Whether an addition enters through `enter`. Default: every addition but an untracked
   *  one. Exclude action commits to skip entrances on the release of a drawing drag. */
  enters?: (write: PoseWrite<TPose>) => boolean;
  /** Where a node the scene removes is seen off to, given the pose it was
   *  shown at: a ghost of it glides there fading out, drawn but never picked,
   *  selected or recorded. Absent, a removed node vanishes. Needs a
   *  transition from `useAnimatedReflow` or `createReflowTransition`. */
  exit?: (pose: TPose) => TPose;
  /** Whether a removal is seen off through `exit`. Default: every one but
   *  an untracked removal. */
  exits?: (removal: PoseRemoval<TPose>) => boolean;
}

/**
 * The writes a {@link PoseTransitionSeat} glides unless told otherwise: a
 * direct scene call, an undo, and a redo. An action's commit (`'ops'`) is
 * left out because most show their own result — a drag's release is already
 * where it is written — and `tweenPose` records its op before it animates.
 * Layout writes belong to `reflowTransition`.
 */
export function glidesByDefault(write: PoseWrite<unknown>): boolean {
  return write.origin === 'call' || write.origin === 'undo' || write.origin === 'redo';
}

const entersByDefault = (write: PoseWrite<unknown>): boolean => write.origin !== 'untracked';

const exitsByDefault = (removal: PoseRemoval<unknown>): boolean => removal.origin !== 'untracked';

/** The part of a scene a pose transition hears and reads. */
export interface PoseTransitionScene<TPose, TNode = unknown> extends Pick<ScenePoseReports<TPose, TNode>, 'onPoseWrite'> {
  readonly overrides: Pick<PoseOverrides<TPose>, 'read'>;
  get?(id: NodeId): unknown;
  subscribe?(listener: () => void): () => void;
}

/** End the glide of a removed node, and of each one it took along. */
function stopRemoved<TPose>(t: ReflowTransition<TPose>, r: RemovedNode<TPose>): void {
  t.stop(r.id as string);
  for (const child of r.children) stopRemoved(t, child);
}

function followWrite<TPose>(
  scene: PoseTransitionScene<TPose>,
  w: PoseWrite<TPose>,
  seat: PoseTransitionSeat<TPose> | null | undefined,
  layout: ReflowTransition<TPose> | null | undefined,
  returning: TPose | undefined,
): boolean {
  const id = w.id as string;
  const t = seat?.transition;
  let shown = scene.overrides.read(w.id)?.pose;
  let handoff: TPose | undefined;
  if (w.origin !== 'layout' && layout && layout !== t && layout.settling?.(id)) {
    if (shown === layout.poseOf(id)) handoff = shown;
    layout.stop(id);
    shown = scene.overrides.read(w.id)?.pose;
  }
  if (!seat || !t) return false;
  const own = t.poseOf(id);
  const animates = w.from === undefined
    ? returning !== undefined || (seat.enters ?? entersByDefault)(w)
    : (seat.glides ?? glidesByDefault)(w);
  if (!animates || (shown !== undefined && shown !== own)) {
    if (w.origin !== 'layout' && t.settling?.(id)) t.stop(id);
    return false;
  }
  if (handoff === undefined && shown !== undefined) {
    if (t === layout && t.settling?.(id) === false) return false;
    t.settle(id);
    return true;
  }
  const from = handoff ?? w.from ?? returning ?? seat.enter?.(w.to);
  if (from === undefined) return false;
  t.settle(id, { from });
  return true;
}

function ownedSettles<TPose>() {
  let owner: ReflowTransition<TPose> | undefined;
  const runs = new Map<string, object>();
  const custom = {};
  let sweepAt = SWEEP_FLOOR;
  const current = (id: string): object | undefined =>
    owner?.settling?.(id) ? reflowRun(owner, id) ?? custom : undefined;
  const release = (): void => {
    for (const [id, run] of runs) if (current(id) === run) owner?.stop(id);
    runs.clear();
    sweepAt = SWEEP_FLOOR;
  };
  return {
    follow(transition: ReflowTransition<TPose> | undefined): void {
      if (owner === transition) return;
      release();
      owner = transition;
    },
    note(id: string, started: boolean): void {
      const run = current(id);
      if (!run) runs.delete(id);
      else if (started) {
        runs.set(id, run);
        if (runs.size >= sweepAt) {
          for (const [key, held] of runs) if (current(key) !== held) runs.delete(key);
          sweepAt = Math.max(SWEEP_FLOOR, runs.size * 2);
        }
      }
    },
    release,
  };
}

/** Hand `scene`'s pose writes to the seat's transition, each gliding from the
 *  pose it was shown at. A node something else poses through an override — a
 *  drag's preview, another animation — is left to it. A write the seat does not
 *  glide shows at once, ending a glide toward the pose it replaced; one of a
 *  layout's is left to `reflowTransition`. With `departures`,
 *  removals leave as ghosts there, and a node that comes back while its ghost
 *  is leaving returns from where the ghost was. */
export function bindPoseTransition<TPose, TNode = unknown>(
  scene: PoseTransitionScene<TPose, TNode>,
  seat: () => PoseTransitionSeat<TPose> | null | undefined,
  departures?: Departures<TPose, TNode>,
): () => void {
  return bindCanvasPoseTransitions(scene, seat, departures);
}

function bindCanvasPoseTransitions<TPose, TNode>(
  scene: PoseTransitionScene<TPose, TNode>,
  seat: () => PoseTransitionSeat<TPose> | null | undefined,
  departures?: Departures<TPose, TNode>,
  reflow?: () => ReflowTransition<TPose> | null | undefined,
): () => void {
  const settles = ownedSettles<TPose>();
  const unwrites = scene.onPoseWrite((writes, removed) => {
    // With no seat too: a node that is back is never shown beside its ghost.
    const back = new Map<string, TPose | undefined>();
    for (const w of writes) if (w.from === undefined) back.set(w.id as string, departures?.recall(w.id as string));
    const s = seat();
    settles.follow(s?.transition);
    const layout = reflow?.();
    for (const r of removed) {
      if (layout && layout !== s?.transition) stopRemoved(layout, r);
      if (!s) continue;
      stopRemoved(s.transition, r);
      if (s.exit && departures && (s.exits ?? exitsByDefault)(r)) departures.leave(r, s.exit, s.transition);
    }
    for (const w of writes) {
      const id = w.id as string;
      settles.note(id, followWrite(scene, w, s, layout, back.get(id)));
    }
  });
  let loaded = loadVersion(scene);
  const unchanges = departures && scene.subscribe?.(() => {
    const next = loadVersion(scene);
    if (loaded === next) return;
    loaded = next;
    departures.dispose();
  });
  return () => {
    unwrites();
    unchanges?.();
    settles.release();
  };
}

/** {@link bindPoseTransition} for a component's life, following the latest
 *  seat. Subscribes only while there is one, and drops its ghosts when there is
 *  none. Answers the ghosts it shows. */
export function usePoseTransition<TPose, TNode = unknown>(
  scene: PoseTransitionScene<TPose, TNode>,
  seat: PoseTransitionSeat<TPose> | null | undefined,
): Departures<TPose, TNode> {
  return useCanvasPoseTransitions(scene, seat);
}

export function useCanvasPoseTransitions<TPose, TNode>(
  scene: PoseTransitionScene<TPose, TNode>,
  seat: PoseTransitionSeat<TPose> | null | undefined,
  reflow?: ReflowTransition<TPose> | null,
): Departures<TPose, TNode> {
  const latest = useLatest(seat);
  const layout = useLatest(reflow);
  const transition = seat?.transition;
  const on = !!transition || !!reflow;
  const departures = useMemo(() => createDepartures<TPose, TNode>((id) => scene.get?.(id) !== undefined), [scene]);
  useEffect(() => {
    if (!on) return undefined;
    return bindCanvasPoseTransitions(scene, () => latest.current, departures, () => layout.current);
  }, [on, transition, scene, latest, departures, layout]);
  const hasSeat = !!seat;
  useEffect(() => {
    if (hasSeat) return () => departures.dispose();
    return undefined;
  }, [hasSeat, departures]);
  return departures;
}
