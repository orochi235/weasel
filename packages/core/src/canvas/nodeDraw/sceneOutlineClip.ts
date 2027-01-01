import type { Path } from '@weasel-js/geom';
import { nodeAsShown } from 'core/scene/nodeState/nodeAsShown';
import type { Node, Scene } from 'core/scene/types';
import { scenePaintPathOf } from './derivedPath';
import { nodeShapesOf } from '../shapeTrait/nodeShapeRegistry';
import { ownClipOf, type ClipBearing } from './ownClip';

/** The outline a container paints, used as a clip on its children. */
export function sceneClipOf<TData, TLayer extends string, TPose>(
  scene: Scene<TData, TLayer, TPose>,
  toPose?: (node: Node<TData, TLayer, TPose>) => TPose,
  pathOf = scenePaintPathOf(scene, toPose),
): (node: Node<TData, TLayer, TPose>, pose: TPose, scale?: number, shownPath?: Path | null) => Path | null {
  const shapes = nodeShapesOf(scene);
  return (node, pose, scale, shownPath) => {
    const shown = nodeAsShown(scene.overrides, node);
    return ownClipOf(shown as unknown as ClipBearing<TPose>, pose, () => shownPath === undefined ? pathOf(shown, pose) : shownPath, shapes, scale);
  };
}
