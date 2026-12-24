/**
 * Whether labkit's default IndexedDB store holds `record`, a trial's record name within its lab, with this config label
 * and story state. Playwright runs it in the page from its source, so it reads nothing outside itself.
 */
export function readTrialSaved({ record, label, n }) {
  return new Promise((resolve) => {
    let db = null;
    let settled = false;
    const finish = (saved) => {
      settled = true;
      db?.close();
      db = null;
      resolve(saved);
    };
    const read = () => {
      const open = indexedDB.open('labkit');
      open.onerror = () => finish(false);
      open.onblocked = () => finish(false);
      open.onsuccess = () => {
        if (settled) {
          open.result.close();
          return;
        }
        db = open.result;
        try {
          const tx = db.transaction('records');
          const keys = tx.objectStore('records').getAllKeys();
          const values = tx.objectStore('records').getAll();
          tx.onerror = () => finish(false);
          tx.onabort = () => finish(false);
          tx.oncomplete = () =>
            finish(
              keys.result.some(
                (key, i) =>
                  String(key).replace(/^lk:[^:]+:/, '') === record &&
                  values.result[i]?.config?.label === label &&
                  values.result[i]?.state?.n === n,
              ),
            );
        } catch {
          // A database labkit has not finished creating has no `records` store.
          finish(false);
        }
      };
    };
    // Opening a database that does not exist yet creates it empty, and labkit's own open would then find no store.
    indexedDB
      .databases()
      .then((dbs) => (dbs.some((d) => d.name === 'labkit') ? read() : finish(false)))
      .catch(() => finish(false));
  });
}

/** Resolves once `probe` answers true, asked every `every` ms; false after `timeout` ms, an unanswered `probe` included. */
export async function pollUntil(probe, { timeout, every }) {
  let timer;
  const expired = new Promise((resolve) => {
    timer = setTimeout(resolve, timeout, 'expired');
  });
  try {
    for (;;) {
      const answer = await Promise.race([probe(), expired]);
      if (answer === 'expired') return false;
      if (answer) return true;
      if ((await Promise.race([new Promise((resolve) => setTimeout(resolve, every)), expired])) === 'expired') return false;
    }
  } finally {
    clearTimeout(timer);
  }
}
