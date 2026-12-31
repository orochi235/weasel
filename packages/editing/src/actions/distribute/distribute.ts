import { useCallback } from 'react';
import { useLatest } from '@weasel-js/react';
import { dispatchApplyBatch, RECT_POSE_DESCRIPTOR, type PoseDescriptor, translatePoseViaDescriptor, poseFrame, type PoseFrame, uncarried, IDENTITY_POSE_COMPOSITION, type PoseComposition } from '@weasel-js/core';
import type { Op } from '@weasel-js/history';
import type { NodeId } from '@weasel-js/routing';
import { alignBoxReader, type UseAlignOptions } from '../align/align';
import { planDistribute } from './plan';
import * as coreOps from '@weasel-js/core/ops';

/** Axis along which selection is distributed. `'x'` spreads horizontally. */
export type DistributeAxis = 'x' | 'y';

/** `'centers'` spaces centers equally; `'gaps'` makes the gap between
 *  consecutive items equal. Both measure a rotated item by its ink extent.
 *  The outer two items stay put: in `'centers'` the first and last by
 *  center, in `'gaps'` the first and last to start, whose far edge need not
 *  be the selection's when items overlap. */
export type DistributeMode = 'centers' | 'gaps';

/** Adapter for `useDistribute`. */
export interface DistributeAdapter<TPose> {
  getSelection(): NodeId[];
  /** The node, or `undefined` when it is not in the scene: a selected id that is gone is skipped. */
  getNode(id: NodeId): { id: string } | undefined | null;
  /** The pose as stored — local to the node's parent. */
  getPose(id: NodeId): TPose;
  /** The node's container, `null` for a root: the chain a pose is composed
   *  through when container poses define a frame. */
  getParent(id: NodeId): NodeId | null;
  applyOps?(ops: Op[], label?: string): void;
}

/** Options for `useDistribute`. */
export interface UseDistributeOptions<TPose> {
  /** Projection between `TPose` and bounds. Defaults to `RECT_POSE_DESCRIPTOR`
   *  for `{x,y,width,height}` poses. */
  geometry?: PoseDescriptor<TPose>;
  /** Default mode when `distribute(axis)` is called without one. Default 'centers'. */
  defaultMode?: DistributeMode;
  /** Label passed to applyOps. Default 'Distribute'. */
  label?: string;
  /** How local poses fold up to world. Default IDENTITY, which takes every
   *  pose the adapter answers as world; over a scene's adapter, pass
   *  `scene.composition`. */
  composition?: PoseComposition<TPose>;
  /** The nodes behind the adapter's ids, as `useAlign` takes them: with it, a
   *  stroked node is spaced by the box it is drawn with. */
  scene?: UseAlignOptions<TPose>['scene'];
  /** View scale a screen-pixel stroke is resolved at. Default 1. */
  viewScale?: UseAlignOptions<TPose>['viewScale'];
}

/** Return shape of `useDistribute`. */
export interface UseDistributeReturn {
  /** Imperative trigger. No-op when fewer than 3 items selected. */
  distribute(axis: DistributeAxis, mode?: DistributeMode): void;
}

/** Distribute the current multi-selection along `axis`. Requires ≥3 items;
 *  no-op otherwise. The outer two items stay put, as `DistributeMode` says
 *  for each mode; the rest are repositioned. Single batch — one undo step.
 *
 *  The span being divided is a world span: bounds are measured and translated
 *  in world, and each result is stored back in its own parent's frame. A node
 *  in a singular frame stays where it is. */
export function useDistribute<TPose>(
  adapter: DistributeAdapter<TPose>,
  options: UseDistributeOptions<TPose> = {},
): UseDistributeReturn {
  const adapterRef = useLatest(adapter);
  const optsRef = useLatest(options);

  const distribute = useCallback((axis: DistributeAxis, mode?: DistributeMode): void => {
    const a = adapterRef.current;
    const o = optsRef.current;
    const geom =
      o.geometry ??
      (RECT_POSE_DESCRIPTOR as unknown as PoseDescriptor<TPose>);
    const m = mode ?? o.defaultMode ?? 'centers';

    const frame = poseFrame<TPose>(
      {
        getPose: (id) => a.getPose(id as NodeId),
        getParent: (id) => a.getParent(id as NodeId) as string | null,
      },
      o.composition ?? (IDENTITY_POSE_COMPOSITION as PoseComposition<TPose>),
    );
    const sel = uncarried(frame as PoseFrame<unknown>, a.getSelection().filter((id) => a.getNode(id)));
    if (sel.length < 3) return;
    const boxOf = alignBoxReader(o, geom, frame.world);
    const items = sel.map((id) => {
      const pose = frame.world(id);
      return { id, pose, b: boxOf(id, pose) };
    });
    const targets = planDistribute(items.map((it) => it.b), axis, m);

    const ops: Op[] = [];
    for (let i = 0; i < items.length; i++) {
      const it = items[i];
      const delta = targets[i] - (axis === 'x' ? it.b.x : it.b.y);
      if (delta === 0) continue;
      const dx = axis === 'x' ? delta : 0;
      const dy = axis === 'y' ? delta : 0;
      const to = frame.local(it.id, translatePoseViaDescriptor(it.pose, dx, dy, geom));
      // No stored pose in a singular frame reaches the spacing, so the node stays where it is.
      if (to === null) continue;
      ops.push(coreOps.setPose<TPose>({ id: it.id, from: a.getPose(it.id), to }));
    }
    if (ops.length === 0) return;
    dispatchApplyBatch(a, ops, o.label ?? 'Distribute');
  }, [adapterRef, optsRef]);

  return { distribute };
}
