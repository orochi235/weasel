/**
 * `diagramContainerLayout` — free placement under a header. A member stays
 * wherever it is dropped or the container is resized to; only the title is
 * placed, in the header.
 *
 * The header is the container trait's own where the layout is handed the
 * container's node. Which nodes a container admits is `diagramCanDropInto`'s call.
 */
import { dropOpsFor, type DropTarget, type LayoutDrop, type LayoutStrategy, type RectPose } from '@weasel-js/core';
import { titlePose } from './titlePose';
import { bodyBox, headedBy, layoutHeaderOf, findRegionTitle, type ContainerHeader } from './trait';
import type { Rect } from '@weasel-js/geom';

/** Options for {@link diagramContainerLayout}. */
export interface ContainerLayoutOptions {
  /** Where the title sits in a container whose node carries no header. */
  header?: ContainerHeader;
}

const center = (p: RectPose) => ({ x: p.x + p.width / 2, y: p.y + p.height / 2 });

/** The title's pose when it is not already there; nothing else is placed. */
export function titlePoses(
  container: { id: string; bounds: Rect },
  children: readonly { id: string; pose: RectPose; node?: { data: unknown } }[],
  header: ContainerHeader | undefined,
): Map<string, RectPose> {
  const out = new Map<string, RectPose>();
  const title = findRegionTitle(container.id, children, (c) => c.id, (c) => c.node?.data);
  if (title !== undefined) out.set(title.id, titlePose(container.bounds, header));
  return out;
}

/** Each member where the drag put it, the lead on `target`'s pose. */
function landed(drop: LayoutDrop<RectPose>, target: DropTarget<RectPose> | null): Map<string, RectPose> {
  const out = new Map<string, RectPose>(drop.members.map((m) => [m.id, m.pose]));
  const lead = drop.members[0];
  if (lead && target) out.set(lead.id, target.pose);
  return out;
}

/** A free-placement layout whose drops land in the body below or beside `header`. */
export function diagramContainerLayout(opts: ContainerLayoutOptions = {}): LayoutStrategy<RectPose> {
  const { header } = opts;
  return headedBy({
    snap: { pickTarget: (targets) => targets[0] ?? null },
    childPoses: (container, children) => titlePoses(container, children, layoutHeaderOf(container, header)),
    getDropTargets: (_container, _children, drop) =>
      drop.members[0] ? [{ pose: drop.members[0].pose, origin: center(drop.members[0].pose) }] : [],
    reflowPoses: (_container, _children, drop, target) => landed(drop, target),
    commitDrop: (_container, children, drop, target) => dropOpsFor(children, drop, landed(drop, target), { drop: 'Drop', shift: 'Drop' }),
    dropRegion(container) {
      const b = container.bounds;
      const body = bodyBox(b, layoutHeaderOf(container, header));
      return { kind: 'rect', x: body.x - b.x, y: body.y - b.y, width: body.width, height: body.height };
    },
  }, header);
}
