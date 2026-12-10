import type { ReactNode } from 'react';
import s from './tables.module.css';

/** Codes a value, or a muted dash when it is absent. */
export function codeOrDash(v: string | undefined): ReactNode {
  return v == null || v === '' ? <span className={s.empty}>—</span> : <code>{v}</code>;
}

export const SPECIFICITY_HEADER = (
  <span title="target, required mods, phase declared, typed drop/paste">Specificity</span>
);

/** Gives each row an `id` from its `key`, numbering repeats so two identical
 *  bindings still get distinct ids, skipping any number another row's key already spells. */
export function withUniqueIds<T extends { key: string }>(rows: readonly T[]): (T & { id: string })[] {
  const taken = new Set(rows.map((r) => r.key));
  const seen = new Map<string, number>();
  return rows.map((r) => {
    let n = seen.get(r.key) ?? 0;
    let id = r.key;
    if (n > 0) {
      do id = `${r.key}#${n++}`; while (taken.has(id));
      taken.add(id);
    } else n = 1;
    seen.set(r.key, n);
    return { ...r, id };
  });
}

/** A toolkit view's panel class, with the host's own beside it. */
export const panelClassFor = (className: string | undefined): string => [s.panel, className].filter(Boolean).join(' ');
