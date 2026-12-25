/**
 * A canvas's route table: every route its tools' bindings expand to, with the slot each owner sits in.
 * The slot is static; the scope the matcher sorts by (hotkey, active, ambient) depends on which tool is
 * active at dispatch time, so {@link ResolutionView} shows it.
 */
import { specificity } from '@weasel-js/core';
import { canonicalModifiers, formatPhaseAtom, type RegistryEntry } from '@weasel-js/core/routing';
import { phaseAtomsOf } from '@weasel-js/routing';
import { DataGrid, type DataGridColumn } from '@weasel-js/ui/components/DataGrid';
import { PropertyPanel } from '@weasel-js/ui/components/Properties';
import type { ReactElement } from 'react';
import { codeOrDash, panelClassFor, SPECIFICITY_HEADER, withUniqueIds } from './gridCells';
import { toolSlotOf, type ToolSlot, type ToolSlots } from './useToolReflection';
import s from './tables.module.css';

/** Props for {@link RouteTable}. */
export interface RouteTableProps {
  /** The routes, as `buildRouteRegistry` (`@weasel-js/core/routing`) lists them. */
  routes: readonly RegistryEntry[];
  slots: ToolSlots;
  className?: string;
}

/** The name a route row gives the root view, which `views` spells `null`. */
const ROOT_VIEW = '(root)';

/** A debug panel listing every route, sorted by owner, phase, gesture, argument, target, action and views. */
export function RouteTable({ routes, slots, className }: RouteTableProps): ReactElement {
  const projected = routes.map((r): Omit<RouteRow, 'id'> => {
    const mods = canonicalModifiers(r.modifiers);
    // The row's own atoms, not the collapsed phase: two bindings gated on different channels differ here.
    const phase = phaseAtomsOf(r).map(formatPhaseAtom).join(' ');
    const views = r.views === undefined ? undefined : r.views.map((v) => v ?? ROOT_VIEW).join(', ');
    return {
      key: [r.ownerId, phase, r.gesture, r.arg ?? '', r.target ?? '', mods, r.actionId, views ?? ''].join('|'),
      ownerId: r.ownerId,
      slot: toolSlotOf(slots, r.ownerId),
      phase,
      gesture: r.gesture,
      arg: r.arg,
      target: r.target,
      mods,
      actionId: r.actionId,
      views,
      specificity: specificity(r.spec).join(' · '),
    };
  });
  const rows = withUniqueIds(projected.sort((a, b) =>
    a.ownerId.localeCompare(b.ownerId)
    || a.phase.localeCompare(b.phase)
    || a.gesture.localeCompare(b.gesture)
    || (a.arg ?? '').localeCompare(b.arg ?? '')
    || (a.target ?? '').localeCompare(b.target ?? '')
    || a.actionId.localeCompare(b.actionId)
    || (a.views ?? '').localeCompare(b.views ?? '')));
  return (
    <PropertyPanel stance="debug" className={panelClassFor(className)} title={`Routes · ${routes.length}`}>
      <div className={s.scrollXY}>
        {rows.length === 0 ? (
          <p className={s.empty}>No routes (no tools mounted yet).</p>
        ) : (
          <DataGrid rows={rows} columns={ROUTE_COLUMNS} />
        )}
      </div>
    </PropertyPanel>
  );
}

interface RouteRow {
  id: string;
  key: string;
  ownerId: string;
  slot: ToolSlot;
  phase: string;
  gesture: string;
  arg: string | undefined;
  target: string | undefined;
  mods: string;
  actionId: string;
  /** The views the binding is live in, or undefined for every view. */
  views: string | undefined;
  specificity: string;
}

const ROUTE_COLUMNS: readonly DataGridColumn<RouteRow>[] = [
  { id: 'ownerId', header: 'Owner', render: (r) => <code>{r.ownerId}</code> },
  { id: 'slot', header: 'Slot' },
  { id: 'phase', header: 'Phase' },
  { id: 'gesture', header: 'Gesture' },
  { id: 'arg', header: 'Arg', render: (r) => codeOrDash(r.arg) },
  { id: 'target', header: 'Target', render: (r) => codeOrDash(r.target) },
  { id: 'mods', header: 'Mods', render: (r) => codeOrDash(r.mods) },
  { id: 'actionId', header: 'Action', render: (r) => <code>{r.actionId}</code> },
  { id: 'views', header: 'Views', render: (r) => codeOrDash(r.views) },
  { id: 'specificity', header: SPECIFICITY_HEADER, className: s.nowrap, render: (r) => <code>{r.specificity}</code> },
];
