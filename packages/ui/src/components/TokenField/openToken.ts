import { useState } from 'react';

/** Whether `next` differs from `prev` anywhere but at index `at`. */
function changedBesides<T>(prev: readonly T[], next: readonly T[], at: number): boolean {
  return prev.length !== next.length || prev.some((t, i) => i !== at && !Object.is(t, next[i]));
}

/** Which token's editor is open, by index. `editable` says whether the one at an index may have one now: an open
 *  editor it no longer allows closes and stays closed. */
export function useOpenToken<T>(value: readonly T[], editable: (at: number) => boolean) {
  const [editing, setEditing] = useState<number | null>(null);
  const [seen, setSeen] = useState(value);
  // An editor follows its token by index, so a list change made elsewhere would move it onto another token: it closes.
  let current = editing;
  if (seen !== value) {
    setSeen(value);
    if (current !== null && changedBesides(seen, value, current)) current = null;
  }
  const open = current !== null && editable(current) ? current : null;
  if (editing !== null && open === null) setEditing(null);
  return {
    open,
    edit: (at: number): void => { if (editable(at)) setEditing(at); },
    close: (): void => setEditing(null),
  };
}
