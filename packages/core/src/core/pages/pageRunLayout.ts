import type { LayoutStrategy } from '../../layout/types';
import type { RectPose } from '../scene/types';
import { pageRunGeometry } from './pages';

/** Registry key for {@link pageRunLayout}'s strategy. */
export const PAGE_RUN = 'core:pageRun';

const fitPageRun: NonNullable<LayoutStrategy<RectPose>['fit']> = (container, children) => {
  const pages = children.filter((c) => c.node?.page !== undefined);
  const { placed, bounds } = pageRunGeometry(
    pages.map((c) => ({ id: c.id, width: c.pose.width, height: c.pose.height })),
    container.node?.pageRun ?? {},
  );
  const poses = new Map(placed.map((p, i) => [p.id, {
    ...pages[i]!.pose, x: container.bounds.x + (p.x - bounds.x), y: container.bounds.y + (p.y - bounds.y),
  }]));
  return { poses, bounds: { ...container.bounds, width: bounds.width, height: bounds.height } };
};

/**
 * The page run's layout: its page children in child order, placed by
 * `layoutPages` inside the run's box, with the direction, gap and align
 * its `pageRun` field states. A child that is not a page, such as a connector
 * following content on two pages, is left where it is. The layout offers no
 * drop targets of its own (`childVerdict` still lets the run take followers
 * that span pages); page order changes through the page edits.
 */
export const PAGE_RUN_LAYOUT: LayoutStrategy<RectPose> = {
  childPoses: (container, children) => fitPageRun(container, children).poses,
  fit: fitPageRun,
  getDropTargets: () => [],
  reflowPoses: () => new Map(),
  commitDrop: () => [],
  snap: { pickTarget: () => null },
};

/** The strategy every page run declares. One value, so it serializes under {@link PAGE_RUN}. */
export function pageRunLayout(): LayoutStrategy<RectPose> {
  return PAGE_RUN_LAYOUT;
}
