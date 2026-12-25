/**
 * A canvas's binding conflicts: the same phase, gesture, target and modifiers claimed by more than one
 * binding, as a tie, or as a shadow, where the first owner is a hotkey-tier action that wins and the rest
 * fire only when it declines.
 */
import { canonicalModifiers, type Conflict } from '@weasel-js/core/routing';
import { conflictRoute } from '@weasel-js/routing';
import { DataGrid, type DataGridColumn } from '@weasel-js/ui/components/DataGrid';
import { PropertyPanel } from '@weasel-js/ui/components/Properties';
import type { ReactElement } from 'react';
import { codeOrDash, panelClassFor, withUniqueIds } from './gridCells';
import s from './tables.module.css';

/** Props for {@link ConflictTable}. */
export interface ConflictTableProps {
  /** The conflicts, as `reportRouteConflicts` (`@weasel-js/routing`) finds them. */
  conflicts: readonly Conflict[];
  className?: string;
}

/** A debug panel listing the route conflicts and shadows in a bundle of tools and actions. */
export function ConflictTable({ conflicts, className }: ConflictTableProps): ReactElement {
  return (
    <PropertyPanel stance="debug" className={panelClassFor(className)} title={`Conflicts · ${conflicts.length}`}>
      {conflicts.length === 0 ? (
        <p className={s.empty}>No route conflicts or shadows in this bundle.</p>
      ) : (
        <DataGrid
          rows={withUniqueIds(conflicts.map((c) => {
            // Spelled as the console warning spells it, with the channels each binding is gated on; the modifiers
            // have their own column.
            const route = conflictRoute(c, { modifiers: false });
            const mods = canonicalModifiers(c.modifiers);
            return {
              key: `${route}|${mods}`, route, mods, ownerIds: c.ownerIds.join(', '),
              kind: c.shadows ? ('shadow' as const) : ('tie' as const),
            };
          }))}
          columns={CONFLICT_COLUMNS}
        />
      )}
    </PropertyPanel>
  );
}

interface ConflictRow { id: string; route: string; mods: string; ownerIds: string; kind: 'tie' | 'shadow' }

const CONFLICT_COLUMNS: readonly DataGridColumn<ConflictRow>[] = [
  { id: 'route', header: 'Route', render: (r) => <code>{r.route}</code> },
  { id: 'mods', header: 'Mods', render: (r) => codeOrDash(r.mods) },
  { id: 'kind', header: 'Kind' },
  { id: 'ownerIds', header: 'Claimed by', render: (r) => <code>{r.ownerIds}</code> },
];
