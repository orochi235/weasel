import { useEffect, useState } from 'react';
import { loadScene } from 'core/scene/scene';
import type { SavedScene } from 'core/scene/saving/serializedTypes';
import type { Scene } from 'core/scene/types';
import type { PoseComposition } from 'core/scene/posing/composePose';
import type { SceneCanvasSceneProps } from './sceneProps';

/**
 * `scene` accepts either a live `Scene` or a `SerializedScene` JSON object. JSON is baked
 * once, under `composition` when given; later prop changes are ignored (use a `key` on
 * `<SceneCanvas>` to force a fresh canvas). A live scene may be swapped for another live
 * scene; one swapped for JSON keeps the last live scene, with a warning.
 */
export function useBakedScene<TData, TLayer extends string, TPose>(
  sceneInput: SceneCanvasSceneProps<TData, TLayer, TPose>['scene'],
  composition?: PoseComposition<TPose>,
): Scene<TData, TLayer, TPose> {
  const inputIsLive = 'getVersion' in sceneInput && typeof sceneInput.getVersion === 'function';
  const [bakedScene] = useState<Scene<TData, TLayer, TPose> | null>(
    () => inputIsLive ? null : loadScene(sceneInput as SavedScene<TData, TLayer, TPose>, { composition }),
  );
  const live = inputIsLive && !bakedScene ? sceneInput : null;
  const [lastLive, setLastLive] = useState(live);
  if (live && live !== lastLive) setLastLive(live);
  const ignored = !bakedScene && !live;
  useEffect(() => {
    if (ignored) console.warn('[SceneCanvas] `scene` changed from a live Scene to serialized JSON, which is ignored; give the canvas a new `key` to load it');
  }, [ignored]);
  return bakedScene ?? live ?? lastLive!;
}
