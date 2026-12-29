import type { AnyScene } from '@weasel-js/core';

/** Calls `settled` each time an undo, a redo, a history jump, or a session's discard has left `scene` as it now stands: they run no edit
 *  pass, so a pass holding what it last saw reads it again here. Returns the unsubscribe. */
export function afterHistoryStep(scene: Pick<AnyScene, 'history' | 'subscribe'>, settled: () => void): () => void {
  let stepped = false;
  const onStep: Parameters<typeof scene.history.observe>[0] = (step) => {
    if (step.kind === 'undo' || step.kind === 'redo' || step.kind === 'goto' || step.kind === 'discard') stepped = true;
  };
  const unobserve = scene.history.observe(onStep);
  const journals = new Map<ReturnType<typeof scene.history.openJournals>[number], () => void>();
  const followJournals = () => {
    const open = new Set(scene.history.openJournals());
    for (const journal of open) {
      if (!journals.has(journal)) journals.set(journal, journal.observe(onStep));
    }
    for (const [journal, stop] of journals) {
      if (open.has(journal)) continue;
      stop();
      journals.delete(journal);
    }
  };
  followJournals();
  const unsubscribe = scene.subscribe(() => {
    followJournals();
    if (!stepped) return;
    stepped = false;
    settled();
  });
  return () => {
    unobserve();
    unsubscribe();
    for (const stop of journals.values()) stop();
    journals.clear();
  };
}
