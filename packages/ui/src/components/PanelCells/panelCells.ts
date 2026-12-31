/**
 * A panel row's leaves as cells: each leaf's context over the selected nodes,
 * and the control it draws in a row or in a bar.
 */
import { withBarLabel } from '../Bar/fields/renderBarLeaf';
import { drawsBarForm, type ControlForm } from '../ActionButton/controlForm';
import { AUTO, sharedReading, sourceResetPlan, type PrefAliasTargets, type ResetWrite, type SelectionSource } from '@weasel-js/prefs';
import { sourceLeafContext } from '../PrefsSource/leafContext';
import { deepEqual, getOwn } from '@weasel-js/registry';
import { leafRendererOf } from '../PrefsSource/rendererOf';
import { aliasDisabledAt } from '../Prefs/schemaReads/aliasDisabledAt';
import type { LiveControl } from '../Prefs/form/commitPolicy';
import type { EntryAt } from '../Prefs/entries/entry';
import type { PrefFieldChoice } from '../Prefs/schemaReads/schema';
import { renderCells, type LeafCell, type RenderedCell } from './cells';
import { panelLeafKey, panelLeafPlace, type PanelLeaf, type PanelPaintAbove, type PanelRecord, type PanelRow } from './model';
import { boundWrites, leafAcross } from './nodeBounds';
import type { PanelInherit, LeafContext, LeafRenderer } from './renderContext';
import { INHERIT, paintsEqual, type Paint } from '@weasel-js/paint';
import { renderBuiltin } from './renderLeaf';

/** What every leaf of one panel reads, whichever row it sits in. */
export interface PanelCellScope {
  /** The records the panel edits, in selection order. */
  records: readonly PanelRecord[];
  /** The records an edit can reach, which decide whether a reset is offered (a locked node's never changes).
   *  Default: `records`. */
  editable?: readonly PanelRecord[];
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
  // Paints that paint the same agree, whatever defaults each leaves out.
  const shared = sharedReading(
    records.map((r) => r.paintAbove!()[field]?.paint ?? null),
    (a, b) => paintsEqual(a as Paint | null, b as Paint | null),
  );
  return {
    paint: shared.mixed ? undefined : (shared.value as PanelInherit['paint']),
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
    ...eachEditable(records, scope.editable),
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

/** Which of `records` an edit reaches, where `editable` leaves any out. */
function eachEditable(records: readonly PanelRecord[], editable: readonly PanelRecord[] | undefined): Pick<LeafContext, 'eachEditable'> {
  if (editable === undefined || editable.length === records.length) return {};
  const reached = new Set(editable);
  return { eachEditable: records.map((r) => reached.has(r)) };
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
  return renderCells(rowLeafCells(row, scope, surface), scope.renderers);
}

/** One row's leaves as cells, none rendered yet. */
export function rowLeafCells(row: PanelRow, scope: PanelCellScope, surface: ControlForm = 'row'): LeafCell[] {
  const qualified = !drawsBarForm(surface) && row.leaves.length > 1;
  return row.leaves.map((panelLeaf) => ({
    ...leafCell(panelLeaf, qualified ? `${row.label} ${panelLeaf.leaf.name}` : panelLeaf.leaf.name, scope, surface),
    ...(row.pair !== undefined ? { pair: { key: row.pair, label: row.label } } : {}),
  }));
}

/** The paths of `leaves` a reset would change in some selected node, by the one reset policy (`resetPlan`): every
 *  leaf it reaches, since one leaf's reset moves the bounds of another, and none where every record already holds
 *  what the whole reset stores. A leaf disabled by its own key resets nothing, though another leaf at its path is
 *  enabled. */
export function panelResets(leaves: readonly PanelLeaf[], scope: PanelCellScope): string[] {
  const keyed = resetKeys(leaves, scope.disabled);
  const plan = sourceResetPlan(scope.source, [...keyed.keys()]);
  return resetHeld(plan, keyed, scope.editable ?? scope.records) ? [] : plan.map((w) => w.path);
}

/** The leaves a reset of `leaves` writes, by key: one a storage path, the leaf drawn there itself over an alias of it. */
function resetKeys(leaves: readonly PanelLeaf[], disabled: ReadonlySet<string>): Map<string, PanelLeaf> {
  const byPath = new Map<string, PanelLeaf>();
  for (const l of leaves) {
    if (disabled.has(panelLeafKey(l))) continue;
    const at = byPath.get(l.path);
    if (at === undefined || (at.own !== undefined && l.own === undefined)) byPath.set(l.path, l);
  }
  return new Map([...byPath.values()].map((l) => [panelLeafKey(l), l]));
}

/** Where the write a reset plans at `key` (a leaf's key, or a path under one) lands in a record. */
function storedAt(key: string, keyed: ReadonlyMap<string, PanelLeaf>): string {
  for (const [at, leaf] of keyed) {
    if (key === at || key.startsWith(`${at}.`)) return leaf.path + key.slice(at.length);
  }
  return key;
}

/** Whether every record already holds what `plan` stores in it, its writes held together to that record's bounds
 *  (`boundWrites`), so a reset its bounds keep from reaching the default is not offered again. */
function resetHeld(plan: readonly ResetWrite[], keyed: ReadonlyMap<string, PanelLeaf>, records: readonly PanelRecord[]): boolean {
  if (plan.length === 0) return true;
  if (plan.some((w) => w.value === AUTO)) return false;
  return records.every((record) => {
    const writes = plan.map(({ path, leaf, value }) => {
      const at = storedAt(path, keyed);
      return { path: at, leaf, value, held: record.valueAt(at) };
    });
    return boundWrites(record, writes).every((stored, i) => deepEqual(stored, writes[i]!.held));
  });
}
