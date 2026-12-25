import { pageRunOf, type Scene } from '@weasel-js/core';

/** Whether "Add page" can run, or why not. The new page goes under the page run, which the scene refuses to write to
 *  while the run is locked. A locked layer leaves pages and the run free, and a locked page holds only itself, so
 *  neither stops a page being added. */
export function canAddPage<TData, TLayer extends string, TPose>(scene: Scene<TData, TLayer, TPose>): true | string {
  const run = pageRunOf(scene);
  return run === null || !scene.isLocked(run) || 'The pages are locked';
}
