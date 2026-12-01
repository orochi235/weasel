import type { ActionShortcut, Tool, ToolDef } from '@weasel-js/core';
import type { ToolShortcuts } from '@weasel-js/routing';
import { DataGrid, type DataGridColumn } from '@weasel-js/ui/components/DataGrid';
import { KeySequence } from '@weasel-js/ui/components/Keycaps';
import { keyLegendsFromShortcut } from '@weasel-js/gestures';
import { PropertyPanel } from '@weasel-js/ui/components/Properties';
import type { ReactElement } from 'react';
import s from '../ToolkitBuilder.module.css';
import { toolSlotOf, type ToolSlot, type ToolSlots } from './useToolReflection';
import { getOwn } from '@weasel-js/registry';

export function ToolsWidget({
  tools,
  slots,
  shortcuts,
}: {
  /** Every mounted tool, with a def or without. */
  tools: readonly Tool[];
  slots: ToolSlots;
  /** The canvas's own switch keys (`ToolsApi.shortcuts`), which fall back to the declared ones with no actions scope. */
  shortcuts: ToolShortcuts;
}): ReactElement {
  const rows: ToolRow[] = tools.map((t) => ({
    id: t.id,
    hookName: (t.def as ToolDef | undefined)?.hookName,
    slot: toolSlotOf(slots, t.id),
    shortcut: getOwn(shortcuts, t.id)?.[0],
  }));
  return (
    <PropertyPanel stance="debug" className={s.widget} title={`Tools · ${tools.length}`}>
      <div className={s.widgetBodyScrollY}>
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
