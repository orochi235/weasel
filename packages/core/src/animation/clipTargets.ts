import { getOwn } from '@weasel-js/registry';
import type { ClipBinder, SkeletonPose, Target } from '@weasel-js/animator';
import type { PoseDescriptor } from '../core/geometry/poseDescriptor';
import { scenePoseTarget, type PoseTargetScene } from './poseTarget';
import { sceneDataTarget, type DataLens, type DataTargetScene } from './dataTarget';
import type { NodeId } from '../core/scene/types';

/** Options for `sceneClipTargets`. */
export interface SceneClipTargetsOptions<TPose> {
  /** Rigs by the name a clip calls them: a track naming `rig:<name>` moves that rig's pose. */
  rigs?: Readonly<Record<string, { readonly target: Target<SkeletonPose> }>>;
  /** As `scenePoseTarget` takes them. */
  descriptor?: PoseDescriptor<TPose>;
  /** Fields of a node's data by the name a clip calls them: a track naming `data:<node id>.<name>`
   *  moves that field of that node, through `sceneDataTarget`. A name may hold dots, as an id may:
   *  the split is the one whose field is a lens here and whose id is a node in the scene, and where
   *  two splits both are, the shortest field name wins. A lens's own `axes` maps a field that is
   *  not plain numbers. */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  lenses?: Readonly<Record<string, DataLens<any, any>>>;
}

/**
 * A `ClipBinder.target` over a scene. `pose:<node id>` is that node's pose target, the one
 * `scenePoseTarget` answers, `data:<node id>.<field>` the target of the field `lenses` names,
 * and `rig:<name>` is the target of the rig given under that name. Any other name is `undefined`, for a caller to resolve itself first or after. A track
 * over part of a rig names joints as its `axes`, which the rig's target resolves.
 */
export function sceneClipTargets<TPose>(
  scene: PoseTargetScene<TPose> & DataTargetScene<unknown>,
  options: SceneClipTargetsOptions<TPose> = {},
): NonNullable<ClipBinder['target']> {
  return (name) => {
    if (name.startsWith('pose:')) return scenePoseTarget(scene, name.slice(5), options.descriptor);
    if (name.startsWith('rig:')) return options.rigs ? getOwn(options.rigs, name.slice(4))?.target : undefined;
    if (name.startsWith('data:') && options.lenses) {
      // Either side may hold dots, so the lenses and the scene say where the split is: the last dot first.
      for (let dot = name.lastIndexOf('.'); dot > 5; dot = name.lastIndexOf('.', dot - 1)) {
        const lens = getOwn(options.lenses, name.slice(dot + 1));
        const id = name.slice(5, dot);
        if (lens && scene.get(id as NodeId)) return sceneDataTarget(scene, id, lens);
      }
      return undefined;
    }
    return undefined;
  };
}
