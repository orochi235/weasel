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
export interface UseResizePolicyDepSourceOptions extends RunLifecycleOptions {
  constraints?: readonly BoundsConstraint<Bounds>[];
  expandIds?: (ids: string[]) => string[];
}

const IDENTITY_EXPAND = (ids: string[]) => ids;

/** Publish how resizing should behave — constraints and group expansion —
 *  for the resize action to consult. */
export function useResizePolicyDepSource(
  options: UseResizePolicyDepSourceOptions,
): void {
  const optsRef = useLatest(options);
  useDepSource('resizePolicy', () => resizePolicyOf(optsRef.current));
}

/** The policy `options` describe, defaults filled in. */
export function resizePolicyOf(o: UseResizePolicyDepSourceOptions): ResizePolicy {
  return {
    label: o.label,
    transient: o.transient,
    onRunStart: o.onRunStart,
    onRunEnd: o.onRunEnd,
    constraints: o.constraints ?? [],
    expandIds: o.expandIds ?? IDENTITY_EXPAND,
  };
}

/** `<SceneCanvas selectTool.resize>` as {@link useResizePolicyDepSource} options.
 *  `resizable` is read by `<SceneCanvas>` itself. */
export function resizePolicyOptions(o: ResizeOptions): UseResizePolicyDepSourceOptions {
  return {
    constraints: o.behaviors,
    expandIds: o.expandIds,
    label: o.resizeLabel,
    transient: o.transient,
    onRunStart: o.onRunStart,
    onRunEnd: o.onRunEnd,
  };
}
