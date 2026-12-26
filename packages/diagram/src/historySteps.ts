import type { AnyScene } from '@weasel-js/core';

/** Calls `settled` each time an undo, a redo, a history jump, or a session's discard has left `scene` as it now stands: they run no edit
 *  pass, so a pass holding what it last saw reads it again here. Returns the unsubscribe. */
export function afterHistoryStep(scene: Pick<AnyScene, 'history' | 'subscribe'>, settled: () => void): () => void {
  let stepped = false;
  const unobserve = scene.history.observe((step) => {
    if (step.kind === 'undo' || step.kind === 'redo' || step.kind === 'goto' || step.kind === 'discard') stepped = true;
  });
  const unsubscribe = scene.subscribe(() => {
    if (!stepped) return;
    stepped = false;
    settled();
  });
  return () => {
    unobserve();
    unsubscribe();
  };
}
