
/**
 * Slot for a painter's memoized `paint` output.
 *
 * Distinct from the silhouette slot even though the two mostly invalidate
 * together: the silhouette bakes `pose.rotation` in (paint does not — the
 * render wrap applies it), and paint alone can depend on `NodePaintCtx` and on
 * ambient readiness.
 *
 * **Only for painters that are a pure function of `(node, pose, data)`.**
 * `kit:image` does not qualify. text-tools' `kit:text` uses it only at layout
 * scale 1, and adds its own staleness checks.
 */
export const PAINT_SLOT = 'shape:paint';

export { derivesPath } from 'core/scene/builtInOutlines';
