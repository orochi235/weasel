import type { PlotData, PlotScope, PlotTable } from '@weasel-js/plot';
import { useLayoutEffect, useRef } from 'react';

/** What an edit does to the rows' order: the ids before it, to the ids after. */
export type RowShift = (ids: readonly string[], fresh: () => string) => string[];

export const insertedAt = (at: number): RowShift => (ids, fresh) => [...ids.slice(0, at), fresh(), ...ids.slice(at)];
export const removedAt = (at: number): RowShift => (ids) => ids.filter((_, i) => i !== at);
export const movedTo = (from: number, to: number): RowShift => (ids) => {
  const next = ids.filter((_, i) => i !== from);
  next.splice(to, 0, ids[from]!);
  return next;
};

interface RowContent { key: string | undefined; content: string }
interface KnownRow extends RowContent { id: string }

export function rowContent(data: PlotData, table: PlotTable, scope: PlotScope): RowContent[] {
  const columns = table.columns(data, scope);
  return Array.from({ length: table.count(data, scope) }, (_, index) => ({
    key: table.rowKey?.(data, scope, index),
    content: JSON.stringify(columns.flatMap((column) => {
      if (column.applies?.(data, scope, index) === false) return [];
      const value = column.get(data, scope, index);
      return [[column.key, typeof value, String(value)]];
    })),
  }));
}

/** Match keys and unchanged rows before pairing edits between surviving neighbors. */
export function reconcileRows(
  previous: readonly KnownRow[],
  next: readonly RowContent[],
  fresh: () => string,
  shift?: RowShift,
): KnownRow[] {
  const known = new Map(previous.map((row) => [row.id, row]));
  const preferred = shift?.(previous.map((row) => row.id), fresh);
  const order = preferred ?? [...known.keys()];
  const assigned = new Map<number, string>();
  const available = new Set(order);
  const claim = (at: number, id: string) => {
    assigned.set(at, id);
    available.delete(id);
  };
  const match = (field: keyof RowContent) => {
    const byValue = new Map<string, string[]>();
    for (const id of available) {
      const row = known.get(id);
      const value = field === 'key' ? row?.key : row?.content;
      if (value === undefined) continue;
      const candidates = byValue.get(value) ?? [];
      candidates.push(id);
      byValue.set(value, candidates);
    }
    next.forEach((row, at) => {
      const value = field === 'key' ? row.key : row.content;
      if (assigned.has(at) || value === undefined) return;
      const id = byValue.get(value)?.shift();
      if (id !== undefined) claim(at, id);
    });
  };
  if (preferred?.length === next.length) {
    preferred.forEach((id, at) => { if (!known.has(id)) claim(at, id); });
  }
  match('key');
  match('content');

  const positions = new Map(order.map((id, at) => [id, at]));
  const anchors = [...assigned].sort(([a], [b]) => a - b);
  let lower = 0;
  let anchor = 0;
  return next.map((row, at) => {
    const held = assigned.get(at);
    if (held !== undefined) {
      lower = (positions.get(held) ?? -1) + 1;
      anchor++;
      return { ...row, id: held };
    }
    const right = anchors.at(anchor)?.[1];
    const upper = right === undefined ? order.length : positions.get(right) ?? order.length;
    while (lower < upper) {
      const candidate = order.at(lower++)!;
      if (available.delete(candidate)) return { ...row, id: candidate };
    }
    return { ...row, id: fresh() };
  });
}

export function useRowIds(data: PlotData, table: PlotTable, scope: PlotScope): {
  ids: readonly string[];
  track: (change: (d: PlotData) => PlotData, shift: RowShift) => (d: PlotData) => PlotData;
} {
  const committed = useRef({ rows: [] as KnownRow[], serial: 0 });
  const pending = useRef(new WeakMap<PlotData, { from: PlotData; shift: RowShift }>());
  const last = useRef<PlotData | undefined>(undefined);
  let { serial } = committed.current;
  const plan = pending.current.get(data);
  const applied = plan && plan.from === last.current ? plan.shift : undefined;
  const rows = reconcileRows(committed.current.rows, rowContent(data, table, scope), () => `row-${serial++}`, applied);
  useLayoutEffect(() => {
    committed.current = { rows, serial };
    last.current = data;
    if (applied) pending.current.delete(data);
  }, [applied, data, rows, serial]);
  return {
    ids: rows.map((row) => row.id),
    track: (change, shift) => (from) => {
      const made = change(from);
      if (made !== from) pending.current.set(made, { from, shift });
      return made;
    },
  };
}
