/**
 * What a diagram's containers draw as they shrink on screen: a region with what it holds, or a built body with its rows,
 * then its header alone, then its box, then nothing. The choice is the view's, by size; nothing is written to the node,
 * so a diagram saves the same at any zoom, and `DataNode.collapsed` stays what its author set.
 */
import type { Ladder, Rung } from '@weasel-js/core';
import type { Rect } from '@weasel-js/geom';
import { diagramContainerOf, findRegionTitle } from './containers/trait';
import type { DiagramNode } from './types';

/** The device pixels of its longest side each of a diagram container's rungs is drawn from; below `box`, nothing is. */
export const CONTAINER_LADDER_PX = { box: 4, header: 24, full: 80 } as const;

type LadderNode<TPose> = Parameters<NonNullable<Ladder<unknown, TPose>['sizeOf']>>[0];

/** The text of a body's header row and its aside: the leaves `diagramScene` and a stencil mark as row 0. */
const isHeaderText = (child: { data: unknown } | undefined): boolean =>
  (child?.data as { bodyRow?: unknown } | null | undefined)?.bodyRow === 0;

/**
 * The ladder of a region (a container, a pool, or a lane) and of a body whose first row is a header, which is what
 * `collapsed` folds a body to. Every other shape keeps its one drawing: it has no header to fold to.
 * `header` paints a node without its rows; its title is the text node it already has.
 */
export function containerLadder<TPose>(reads: {
  header: NonNullable<Rung<unknown, TPose>['paint']>;
  /** Where `header` paints, so the render index holds a node that may show it. */
  headerBounds: NonNullable<Rung<unknown, TPose>['bounds']>;
  /** The node's box, in the plane it is laid out on. */
  box(pose: TPose): Rect;
  trait(node: LadderNode<TPose>): DiagramNode | null;
}): Ladder<unknown, TPose> {
  const isRegion = (node: LadderNode<TPose>) => diagramContainerOf(node) !== null;
  return {
    rungs: [
      { id: 'none', fromPx: 0, children: 'skip' },
      { id: 'box', fromPx: CONTAINER_LADDER_PX.box, children: 'skip' },
      {
        id: 'header', fromPx: CONTAINER_LADDER_PX.header, children: 'skip', paint: reads.header, bounds: reads.headerBounds, boundsShrinkWithZoom: true,
        keeps: (node, children, { get }) => {
          if (!isRegion(node)) return children.filter((id) => isHeaderText(get(id)));
          const title = findRegionTitle(node.id, children, (id) => id, (id) => get(id)?.data);
          return title === undefined ? [] : [title];
        },
      },
      { id: 'full', fromPx: CONTAINER_LADDER_PX.full },
    ],
    sizeOf: (node, pose) => {
      if (!isRegion(node) && reads.trait(node)?.header === undefined) return Infinity;
      const { width, height } = reads.box(pose);
      return Math.max(Math.abs(width), Math.abs(height));
    },
  };
}
