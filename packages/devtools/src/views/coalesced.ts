/**
 * `run`, called at most one at a time: a call made while one runs folds into a single run after it, so calls
 * faster than `run` settles never queue up behind it. `run` is handed whether a run is queued behind it, for one
 * whose answer a later run is about to replace.
 */
export function coalesced(run: (queued: () => boolean) => Promise<unknown>): () => void {
  let busy = false;
  let again = false;
  const go = (): void => {
    if (busy) { again = true; return; }
    busy = true;
    const done = (): void => {
      busy = false;
      if (again) { again = false; go(); }
    };
    // A run that throws before it returns a promise counts as one that rejected.
    new Promise((resolve) => { resolve(run(() => again)); }).then(done, done);
  };
  return go;
}
