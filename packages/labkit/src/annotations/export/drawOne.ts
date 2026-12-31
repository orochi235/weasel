import type { SceneNode } from '@weasel-js/core';
import type { View } from '@weasel-js/geom';
import type { DrawCommand } from '@weasel-js/renderer';
import type { WorldRect } from '../markModel/frac';
import { settledMarkData } from '../markModel/markShape';
import { isMarkStale } from '../markModel/staleness';
import type { AnnotationData, AnnotationMeaning, AnnotationTargetInfo } from '../types';
import { type MarkStyle, markCommands } from './paint';

/** What resolving a mark's appearance needs beyond the mark itself. The target's `positionDependsOn` and
 *  `positionValues` are what a mark is judged stale against. */
export interface MarkDrawOptions
  extends Pick<AnnotationTargetInfo, 'positionDependsOn' | 'positionValues'> {
  /** The target's content box — the world a mark's geometry is in. */
  content: { width: number; height: number };
  /** The trial's config at the time of the draw. */
  config: unknown;
  /** The instrument's vocabulary, for a status's color. */
  meaning?: AnnotationMeaning;
}

/**
 * How one mark is drawn — shared by the pane on screen and by an export.
 *
 * One function rather than two call sites building their own, because an
 * export that resolves a status color or a stale dash differently from the
 * screen produces a picture nobody was looking at.
 */
export function createMarkDrawOne(
  opts: MarkDrawOptions,
): (
  node: SceneNode<AnnotationData, 'marks', WorldRect>,
  pose: WorldRect,
  view: View,
) => DrawCommand[] {
  return (node, pose, view) =>
    markCommands(
      { pose, data: settledMarkData(node.data, pose, opts.content) },
      resolveMarkStyle(node.data, opts),
      view.scale,
    );
}

/** How a mark looks, as opposed to where it is. Separate from the callback
 *  above because an SVG export resolves the same appearance without ever
 *  building a draw command. */
export function resolveMarkStyle(data: AnnotationData, opts: MarkDrawOptions): MarkStyle {
  return {
    color: opts.meaning?.statuses?.find((s) => s.id === data.status)?.color,
    // Read off the node rather than through the store's `isStale`, which
    // wants a projected Annotation this path does not have.
    stale: isMarkStale(data, opts.config, opts),
  };
}
