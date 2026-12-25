import { pageRunOf, type Scene } from '@weasel-js/core';

/** Whether "Add page" can run, or why not. The new page goes under the page run, which the scene refuses to write to
 *  while the run, or its layer, is locked. A locked page holds only itself, so it does not stop another being added. */
export function canAddPage<TData, TLayer extends string, TPose>(scene: Scene<TData, TLayer, TPose>): true | string {
  const run = pageRunOf(scene);
  return run === null || !scene.isLocked(run) || 'The pages are locked';
}
