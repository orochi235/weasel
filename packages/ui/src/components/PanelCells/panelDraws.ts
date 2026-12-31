/**
 * Whether a panel draws what a mark resolves to: a leaf whose renderer returns null draws nothing, and an object
 * field whose renderer does draws nothing inside the object's row.
 */
import { prefChildrenOf, prefSectionLeaves, type PrefObject } from '@weasel-js/prefs';
import { objectFieldContext } from '../Prefs/leafKinds/objectFieldContext';
import { rendererOf } from '../PrefsSource/rendererOf';
import type { LeafCell } from './cells';
import { isPanelSection, nodeLeafValue, panelLeafKey, panelOwnRows, type PanelRow, type PanelSection } from './model';
import { rowCells, rowLeafCells, type PanelCellScope } from './panelCells';
import type { LeafContext } from './renderContext';

/** Each leaf of `sections` by its key, with the row it sits in and whether that row is on a bar's line. */
function rowsByKey(sections: readonly PanelSection[], inBar = false, out = new Map<string, { row: PanelRow; bar: boolean }>()) {
  for (const section of sections) {
    const bar = inBar || section.as === 'bar';
    for (const row of panelOwnRows(section)) for (const leaf of row.leaves) out.set(panelLeafKey(leaf), { row, bar });
    rowsByKey(section.items.filter(isPanelSection), bar, out);
  }
  return out;
}

/** Whether the field at `rest` under the object leaf `ctx` draws: each field on the way that a renderer of the
 *  panel's draws as null draws nothing, and nothing inside it. A field of a union is taken as drawn. */
function fieldDraws(ctx: LeafContext, rest: string, scope: PanelCellScope): boolean {
  if (ctx.pref.kind !== 'object') return true;
  const found = prefSectionLeaves(prefChildrenOf(ctx.pref as PrefObject)).find(([key]) => rest === key || rest.startsWith(`${key}.`));
  if (found === undefined) return true;
  const [key, child] = found;
  const childCtx = objectFieldContext(ctx, key, child, nodeLeafValue);
  const custom = rendererOf(scope.renderers, childCtx.path, child.kind);
  if (custom !== undefined && custom(childCtx) == null) return false;
  return rest === key || fieldDraws(childCtx, rest.slice(key.length + 1), scope);
}

/**
 * Whether the panel of `sections` over `scope` draws the leaf or field at `path`, a path `panelShownPath` resolves a
 * mark to: its row's cells draw the leaf, and each field on the way to it draws.
 */
export function panelDraws(sections: readonly PanelSection[], scope: PanelCellScope): (path: string) => boolean {
  const byKey = rowsByKey(sections);
  return (path) => {
    let key = path;
    while (!byKey.has(key) && key.includes('.')) key = key.slice(0, key.lastIndexOf('.'));
    const at = byKey.get(key);
    if (at !== undefined) {
      const { row, bar } = at;
      const surface = bar ? 'bar' : 'row';
      if (!rowCells(row, scope, surface).some((cell) => cell.drawn.includes(key))) return false;
      if (path === key) return true;
      const cell = rowLeafCells(row, scope, surface).find((c: LeafCell) => c.key === key)!;
      return fieldDraws(cell.ctx, path.slice(key.length + 1), scope);
    }
    return true;
  };
}
