import type { PlotScope } from '@weasel-js/plot';

/**
 * Where a chart data panel's edit was made, so its error can be shown there: a chart field by its key, a table's
 * cell, or an insert, removal or move on a table's rows. A table is named by the keys of the tables down to it,
 * outermost first, and by its scope, since sibling tables share a scope.
 */
export type PlotEditAt =
  | { kind: 'field'; key: string }
  | { kind: 'cell'; tables: readonly string[]; scope: PlotScope; row: number; column: string }
  | { kind: 'rows'; tables: readonly string[]; scope: PlotScope; action: 'insert' | 'remove' | 'move' };

/** An edit that threw, the message it threw, and where it was made. */
export interface PlotEditError {
  at: PlotEditAt;
  message: string;
}

const sameList = <T>(a: readonly T[], b: readonly T[]): boolean => a.length === b.length && a.every((v, i) => v === b[i]);

/** Whether `at` was made in the table at `tables` and `scope`. */
export function inTable(at: PlotEditAt, tables: readonly string[], scope: PlotScope): boolean {
  return at.kind !== 'field' && sameList(at.tables, tables) && sameList(at.scope, scope);
}
