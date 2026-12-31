/**
 * What a canvas outlines while a boolean group, or a group inside one, is entered: the
 * children it consumes are drawn only through the group's result, so without these only the
 * selection chrome says where they are.
 */
import type { Path } from '@weasel-js/geom';
import type { Scene } from 'core/scene/types';
import type { NodeId } from '@weasel-js/routing';
import { operandParts } from 'core/scene/derived/booleanOfChildren';
import { sceneDepLookup } from 'canvas/nodeDraw/derivedPath';

/** The world outline of each shown node under the outermost node at or above `entered` that
 *  consumes its children, a group's members each on their own and cut to the clips of the groups
 *  holding them, as the derivation cuts a group operand; none when no such node is. */
export function enteredOperandOutlines<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  entered: NodeId,
): Path[] {
  let top: NodeId | null = null;
  for (let at: NodeId | null = entered; at !== null; at = scene.get(at)?.parent ?? null) {
    if (scene.get(at)?.consumesChildren === true) top = at;
  }
  if (top === null) return [];
  const depOf = sceneDepLookup(scene);
  return scene.childrenOf(top).flatMap((id) => {
    const dep = depOf(id);
    return dep === undefined ? [] : operandParts(dep as never);
  });
}
