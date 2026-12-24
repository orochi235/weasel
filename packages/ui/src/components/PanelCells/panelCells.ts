/**
 * A panel row's leaves as cells: each leaf's context over the selected nodes,
 * and the control it draws in a row or in a bar.
 */
import { withBarLabel } from '../Bar/renderBarLeaf';
import { drawsBarForm, type ControlForm } from '../ActionButton/controlForm';
import { AUTO, sourceResetPlan, type PrefAliasTargets, type ResetWrite, type SelectionSource } from '@weasel-js/prefs';
import { sourceLeafContext } from '../PrefsSource/leafContext';
import { deepEqual, getOwn } from '@weasel-js/registry';
import { leafRendererOf } from '../PrefsSource/rendererOf';
import { aliasDisabledAt } from '../Prefs/aliasDisabledAt';
import type { LiveControl } from '../Prefs/commitPolicy';
import type { EntryAt } from '../Prefs/entry';
import type { PrefFieldChoice } from '../Prefs/schema';
import { renderCells, type LeafCell, type RenderedCell } from './cells';
import { MIXED, panelLeafKey, panelLeafPlace, sharedValue, type PanelLeaf, type PanelPaintAbove, type PanelRecord, type PanelRow } from './model';
import { boundAt, leafAcross, recordAfter } from './nodeBounds';
import type { PanelInherit, LeafContext, LeafRenderer } from './renderContext';
import { INHERIT } from '@weasel-js/paint';
import { renderBuiltin } from './renderLeaf';

/** What every leaf of one panel reads, whichever row it sits in. */
export interface PanelCellScope {
  /** The records the panel edits, in selection order. */
  records: readonly PanelRecord[];
  renderers: Record<string, LeafRenderer> | undefined;
  commit: (leaf: PanelLeaf, next: (prev: unknown) => unknown) => void;
  /** A value on the way to the one `commit` takes: written, and kept out of undo. */
  draft: (leaf: PanelLeaf, next: (prev: unknown) => unknown) => void;
  /** Put back what the drafts of `leaf`'s edit in flight wrote over, for an edit that ends in a cancel. */
  cancel?: (leaf: PanelLeaf) => void;
  /** Where the panel's leaves are read and reset. */
  source: SelectionSource;
  selectionKey: string;
  fields: readonly PrefFieldChoice[];
  disabled: ReadonlySet<string>;
  hidden: ReadonlySet<string>;
  /** The keys of the actions whose `activeIf` holds. */
  active?: ReadonlySet<string>;
  entryAt?: EntryAt;
  /** The schema the panel's aliases point into, where that is not a kind's own: what is inside an alias's row answers to it. */
  targets?: PrefAliasTargets;
  /** Which live controls write only the value an edit settles on. */
  settles?: Readonly<Record<LiveControl, boolean>>;
  /** How long live text waits for the next keystroke before it is written, in ms. */
  textWaitMs?: number;
}

/** The leaves whose value can be `'inherit'`, and the paint each takes. */
const INHERITS: Readonly<Record<string, keyof PanelPaintAbove>> = { 'data.fill': 'fill', 'data.stroke': 'stroke' };

function inheritOf(panelLeaf: PanelLeaf, scope: PanelCellScope): PanelInherit | undefined {
  const field = getOwn(INHERITS, panelLeaf.path);
  const { records } = scope;
  if (field === undefined || records.some((r) => r.paintAbove === undefined)) return undefined;
  const shared = sharedValue(records.map((r) => r.paintAbove!()[field]?.paint ?? null));
  return {
    paint: shared === MIXED ? undefined : (shared as PanelInherit['paint']),
    each: records.map((r) => r.valueAt(panelLeaf.path) === INHERIT),
    set: () => scope.commit(panelLeaf, () => INHERIT),
  };
}

function leafContext(panelLeaf: PanelLeaf, scope: PanelCellScope): LeafContext {
  const { records, source, selectionKey, fields, disabled, hidden } = scope;
  const { path, leaf } = panelLeaf;
  const inside = panelLeaf.own === undefined ? undefined : scope.targets;
  const entryAt = inside?.entryAt ?? scope.entryAt;
  const key = panelLeafKey(panelLeaf);
  const own = sourceLeafContext(source, key, leaf);
  return {
    ...own,
    ...panelLeafPlace(panelLeaf),
    pref: leafAcross(leaf, records),
    drafts: {
      setValue: (v) => source.write(key, v, { draft: true }),
      update: (fn) => source.update(key, fn, { draft: true }),
      ...(scope.cancel ? { cancel: () => scope.cancel!(panelLeaf) } : {}),
    },
    selectionKey,
    fields,
    disabled: disabled.has(panelLeafKey(panelLeaf)),
    disabledAt: inside ? aliasDisabledAt(inside, disabled.has(key), path) : (at) => disabled.has(at),
    hidden: hidden.has(panelLeafKey(panelLeaf)),
    hiddenAt: inside?.hiddenAt ?? ((at) => hidden.has(at)),
    active: scope.active?.has(panelLeafKey(panelLeaf)) === true,
    activeAt: inside?.activeAt ?? ((at) => scope.active?.has(at) === true),
    ...(entryAt ? { entryAt } : {}),
    ...(scope.settles ? { settles: scope.settles } : {}),
    ...(scope.textWaitMs ? { textWaitMs: scope.textWaitMs } : {}),
    ...withInherit(inheritOf(panelLeaf, scope)),
  };
}

const withInherit = (inherit: PanelInherit | undefined): Pick<LeafContext, 'inherit'> =>
  (inherit ? { inherit } : {});

function leafCell(panelLeaf: PanelLeaf, ariaLabel: string, scope: PanelCellScope, surface: ControlForm): LeafCell {
  const { renderers, selectionKey } = scope;
  const { leaf } = panelLeaf;
  const ctx = leafContext(panelLeaf, scope);
  return {
    key: panelLeafKey(panelLeaf),
    leaf,
    ctx,
    ariaLabel,
    render: () => {
      const custom = leafRendererOf(renderers, ctx, leaf.kind);
      if (custom) return drawsBarForm(surface) ? withBarLabel(leaf, custom(ctx)) : custom(ctx);
      return renderBuiltin(ctx, ariaLabel, renderers, { selectionKey, surface, markPath: panelLeafKey(panelLeaf) });
    },
  };
}

/**
 * One row's leaves, rendered, with a leaf whose control is null left out. In
 * a row a leaf sharing it is named with the row's label ahead of its own; a
 * bar draws no row label, and names each by itself.
 */
export function rowCells(row: PanelRow, scope: PanelCellScope, surface: ControlForm = 'row'): RenderedCell[] {
  const qualified = !drawsBarForm(surface) && row.leaves.length > 1;
  return renderCells(
    row.leaves.map((panelLeaf) => ({
      ...leafCell(panelLeaf, qualified ? `${row.label} ${panelLeaf.leaf.name}` : panelLeaf.leaf.name, scope, surface),
      ...(row.pair !== undefined ? { pair: { key: row.pair, label: row.label } } : {}),
    })),
    scope.renderers,
  );
}

/** The paths of `leaves` a reset would change in some selected node, by the one reset policy (`resetPlan`). A leaf
 *  disabled by its own key resets nothing, though another leaf at its path is enabled. */
export function panelResets(leaves: readonly PanelLeaf[], scope: PanelCellScope): string[] {
  const live = leaves.filter((l) => !scope.disabled.has(panelLeafKey(l)));
  return sourceResetPlan(scope.source, [...new Set(live.map((l) => l.path))])
    .filter((w) => !resetHeld(w, scope.records)).map((w) => w.path);
}

/** Whether every record already holds what `write` stores in it: its value held to that record's bounds (`boundAt`),
 *  so a reset its bounds keep from reaching the default is not offered again. */
function resetHeld({ path, leaf, value }: ResetWrite, records: readonly PanelRecord[]): boolean {
  if (value === AUTO) return false;
  return records.every((record) => {
    const held = record.valueAt(path);
    return deepEqual(boundAt(leaf, recordAfter(record, path, value), value, held), held);
  });
}
