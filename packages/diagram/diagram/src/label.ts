/**
 * A label on an edge: an ordinary leaf node that derives its *pose* from the
 * route it sits on.
 *
 * It reads the edge's resolved path off its dependency rather than routing
 * again, so the label and the arrowhead can never disagree about where the
 * edge went. It stands on that route as routed: a line jump, which bows the
 * drawn path over another edge, moves no label. Everything else about it is a normal scene node — its own size,
 * data, styling, z-order and selection.
 */
import type { DerivedDep } from '@weasel-js/core';
import { carried } from './labelPlace';
import { diagramLabelOf } from './labelTrait';
import { frameFor, type FrameOptions } from './layoutFrame';
import { labelRoute } from './labels/route';
import { labelCenter } from './labels/station';

export { labelCenter };

/** Options for {@link labelDerivePose}: the plane the label is stationed on. */
export type LabelPoseOptions<TPose> = FrameOptions<TPose>;

/**
 * A `derivePose` that stations a label along its dependency's path.
 *
 * Returns `null` — nothing derived, so the node keeps its authored pose —
 * when the node carries no label trait, when the dependency is gone, or when
 * the dependency derives no path. A label that snapped to the origin because
 * its edge was deleted is worse than one that stayed where the author left it.
 */
export function labelDerivePose<TPose>(
  opts: LabelPoseOptions<TPose> = {},
): (node: { pose: TPose; data: unknown }, deps: readonly (DerivedDep<TPose> | undefined)[]) => TPose | null {
  const frame = frameFor(opts);

  return (node, deps) => {
    const label = diagramLabelOf(node);
    if (label === null) return null;
    const edge = deps[0];
    const path = edge?.path ?? null;
    if (edge === undefined || path === null) return null;

    const bounds = frame.box(node.pose);
    const placement = typeof label.at === 'object' && label.placed === undefined
      ? { ...label, at: { ...label.at, near: carried(edge.worldToFrame ?? null, label.at.near) } }
      : label;
    const center = labelCenter(labelRoute(edge.node, path), placement, { ...bounds, rotation: frame.rotation?.(node.pose) ?? 0 });
    if (center === null) return null;

    return frame.translate(
      node.pose,
      center.x - (bounds.x + bounds.width / 2),
      center.y - (bounds.y + bounds.height / 2),
    );
  };
}

/** Registry key for {@link LABEL_DERIVE_POSE}. */
export const DIAGRAM_LABEL = 'diagram:label';

/** The default label derivation, as one stable function reference so `toJSON`
 *  can find its key. */
export const LABEL_DERIVE_POSE = labelDerivePose<unknown>();
