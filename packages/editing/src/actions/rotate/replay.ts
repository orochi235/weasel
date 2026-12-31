import type { ActionDeps, NodeId } from '@weasel-js/routing';
import type { Scene } from '@weasel-js/core';
import type { Op } from '@weasel-js/history';
import { shapeSources, withoutPageStructure } from '@weasel-js/core';
import { rotateOps } from './commit';
import { storedPreviews } from './frame';
import { captureTurn } from './session';

/** The ops that turn `selected` by `angle` radians the way a rotate drag
 *  would: about the selection's center, or each node about its own, leaving page structure alone. A locked node is turned too, for the caller's
 *  lock check to refuse. */
export function rotateSelectionOps(
  scene: Scene<unknown, string, unknown>,
  selected: readonly string[],
  deps: Pick<ActionDeps, 'view' | 'poseDescriptor' | 'boundsIncludeStroke' | 'drawnBoxes'>,
  angle: number,
  pivot: 'union' | 'each',
  label: string,
): Op[] {
  const content = withoutPageStructure(scene, selected);
  const ids = shapeSources(scene, content) as NodeId[];
  if (ids.length === 0 || angle === 0) return [];
  const captured = captureTurn(scene, content, ids, deps, pivot, 'keep');
  if (!captured) return [];
  const { turn, originPoses, poseFrame } = captured;
  const previews = storedPreviews({ scene, turn, poseFrame, view: deps.view }, angle);
  return rotateOps([...turn.origins.keys()], originPoses, previews, label);
}
