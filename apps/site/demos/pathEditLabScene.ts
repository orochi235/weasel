import { asNodeId, pathNode } from '@weasel-js/core';
import { pathFromD, type Path } from '@weasel-js/geom';
import type { NodeId } from '@weasel-js/routing';
import { solid } from '@weasel-js/paint';

/** The node a single-path lab opens on, selected and in path edit. */
export const LAB_PATH_ID: NodeId = asNodeId('path');

/** How a lab path is painted: a 2px stroke in `color`, filled with `fill` when given. */
export interface LabPathStyle {
  /** Default a dark slate. */
  color?: string;
  fill?: string;
}

/** A path leaf in the node shape the kit's shape tools produce, so
 *  `editAnchors` edits `data.path` in place under a rect pose. */
export function strokeNode(id: string, path: Path | string, { color = '#3b4252', fill }: LabPathStyle = {}) {
  return pathNode(id, typeof path === 'string' ? pathFromD(path) : path, {
    ...(fill ? { fill: { paint: solid(fill) } } : {}),
    stroke: { paint: solid(color), width: 2 },
  });
}
