/** A scene's commit adapter for tests in `core/`, which may not import `interactions/`'s `defaultCommitAdapter`: its
 *  mutators, plus the scene's own selection. */

import { sceneMutators } from '../store/sceneMutators';
import { asNodeId, type Scene } from '../types';

export function commitAdapter<TData, TLayer extends string, TPose>(scene: Scene<TData, TLayer, TPose>) {
  return {
    ...sceneMutators(scene),
    getSelection: (): string[] => [...scene.getSelection()],
    setSelection: (ids: string[]) => scene.setSelection(ids.map(asNodeId)),
  };
}
