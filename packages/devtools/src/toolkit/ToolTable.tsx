/** A canvas's mounted tools: each one's id, the hook that made it, the slot it sits in and the key that switches to it. */
import type { ActionShortcut, Tool, ToolDef } from '@weasel-js/core';
import type { ToolShortcuts } from '@weasel-js/routing';
import { DataGrid, type DataGridColumn } from '@weasel-js/ui/components/DataGrid';
import { KeySequence } from '@weasel-js/ui/components/Keycaps';
import { keyLegendsFromShortcut } from '@weasel-js/gestures';
import { PropertyPanel } from '@weasel-js/ui/components/Properties';
import { getOwn } from '@weasel-js/registry';
import type { ReactElement } from 'react';
import { panelClassFor } from './gridCells';
import { toolSlotOf, type ToolSlot, type ToolSlots } from './useToolReflection';
import s from './tables.module.css';

/** Props for {@link ToolTable}. */
export interface ToolTableProps {
  /** Every mounted tool, with a def or without. */
  tools: readonly Tool[];
  slots: ToolSlots;
  /** The canvas's own switch keys (`ToolsApi.shortcuts`), which fall back to the declared ones with no actions scope. */
  shortcuts: ToolShortcuts;
  className?: string;
}

/** A debug panel listing each mounted tool with its hook, its slot, and the key that switches to it. */
export function ToolTable({ tools, slots, shortcuts, className }: ToolTableProps): ReactElement {
  const rows: ToolRow[] = tools.map((t) => ({
    id: t.id,
    hookName: (t.def as ToolDef | undefined)?.hookName,
    slot: toolSlotOf(slots, t.id),
    shortcut: getOwn(shortcuts, t.id)?.[0],
  }));
  return (
    <PropertyPanel stance="debug" className={panelClassFor(className)} title={`Tools · ${tools.length}`}>
      <div className={s.scrollY}>
        {rows.length === 0 ? (
          <p className={s.empty}>No tools yet (canvas still mounting).</p>
        ) : (
          <DataGrid rows={rows} columns={TOOL_COLUMNS} defaultSort={{ columnId: 'id', direction: 'asc' }} />
        )}
      </div>
    </PropertyPanel>
  );
}

interface ToolRow {
  id: string;
  hookName: string | undefined;
  slot: ToolSlot;
  shortcut: ActionShortcut | undefined;
}

const TOOL_COLUMNS: readonly DataGridColumn<ToolRow>[] = [
  { id: 'id', header: 'ID', render: (r) => <code>{r.id}</code> },
  { id: 'hookName', header: 'Hook', render: (r) => r.hookName ?? <span className={s.empty}>—</span> },
  { id: 'slot', header: 'Slot' },
  {
    id: 'shortcut',
    header: 'Switch',
    sortable: false,
    render: (r) => <KeySequence keys={keyLegendsFromShortcut(r.shortcut)} variant="inverse" />,
  },
];
