/**
 * Wires the `resizePolicy` dep consumed by `resizeAction`. Omitted
 * `constraints` default to none; Shift's aspect lock is the snap session's.
 */
import { useDepSource } from '@weasel-js/routing/react';
import { useLatest } from '@weasel-js/react';
import type { ResizePolicy, BoundsConstraint, RunLifecycleOptions } from '@weasel-js/core/engine';
import type { Bounds, ResizeOptions } from '@weasel-js/core';

/** Options for `useResizePolicyDepSource`. Each omitted field falls back to the kit
 *  default. */
export interface UseResizePolicyDepSourceOptions<TPose> extends RunLifecycleOptions {
  constraints?: readonly BoundsConstraint<TPose extends Bounds ? TPose : Bounds>[];
  expandIds?: (ids: string[]) => string[];
}

const IDENTITY_EXPAND = (ids: string[]) => ids;

/** Publish how resizing should behave — constraints and group expansion —
 *  for the resize action to consult. */
export function useResizePolicyDepSource<TPose>(
  options: UseResizePolicyDepSourceOptions<TPose>,
): void {
  const optsRef = useLatest(options);
  useDepSource('resizePolicy', () => resizePolicyOf(optsRef.current));
}

/** The policy `options` describe, defaults filled in, with the pose type erased as the dep holds it. */
export function resizePolicyOf<TPose>(o: UseResizePolicyDepSourceOptions<TPose>): ResizePolicy<unknown> {
  return {
    label: o.label,
    transient: o.transient,
    onRunStart: o.onRunStart,
    onRunEnd: o.onRunEnd,
    constraints: (o.constraints ?? []) as unknown as ResizePolicy<unknown>['constraints'],
    expandIds: o.expandIds ?? IDENTITY_EXPAND,
  };
}

/** `<SceneCanvas selectTool.resize>` as {@link useResizePolicyDepSource} options.
 *  `resizable` is read by `<SceneCanvas>` itself. */
export function resizePolicyOptions<TPose>(o: ResizeOptions<TPose>): UseResizePolicyDepSourceOptions<TPose> {
  return {
    constraints: o.behaviors,
    expandIds: o.expandIds,
    label: o.resizeLabel,
    transient: o.transient,
    onRunStart: o.onRunStart,
    onRunEnd: o.onRunEnd,
  };
}
