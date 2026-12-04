import { type Action, actionBindings, type ActionItem, eligibleNow, type GestureSpec, keySpecShortcut, useOptionalDepRegistry } from '@weasel-js/core';
import { type ActionState, useActionStates } from '@weasel-js/ui/components/ActionBar';
import { Code } from '@weasel-js/ui/components/Code';
import { DataGrid, type DataGridColumn } from '@weasel-js/ui/components/DataGrid';
import { actionIcon } from '@weasel-js/ui/components/Icon';
import { KeySequence } from '@weasel-js/ui/components/Keycaps';
import { keyLegendsFromMods, keyLegendsFromShortcut, type LogicalModSpec } from '@weasel-js/gestures';
import { PropertyPanel } from '@weasel-js/ui/components/Properties';
import { type ReactElement, type ReactNode, useMemo } from 'react';
import { panelClassFor } from './gridCells';
import s from './tables.module.css';
import own from './ActionTable.module.css';

interface ActionRow { id: string; action: Action; state: ActionState; eligible: boolean }

/** Props for {@link ActionTable}. */
export interface ActionTableProps {
  /** The registered actions, as `useRegisteredActions` (`@weasel-js/ui/components/Prefs`) lists them. */
  actions: readonly Action[];
  className?: string;
}

/**
 * The registered actions: each one's icon, id, group, bindings, required deps, and whether it is enabled
 * now, asked of its predicates with the deps of the nearest `DepRegistryProvider`.
 */
export function ActionTable({ actions, className }: ActionTableProps): ReactElement {
  const items = useMemo(() => actions.map((action): ActionItem => ({ key: action.id, action, label: action.label ?? action.id, tags: action.tags ?? [] })), [actions]);
  const states = useActionStates(items);
  const ruleCtx = useOptionalDepRegistry()?.get('ruleCtx');
  const rows = actions.map((action, i): ActionRow => ({ id: action.id, action, state: states[i]!, eligible: eligibleNow(action, ruleCtx) }));
  return (
    <PropertyPanel stance="debug" className={panelClassFor(className)} title={`Actions · ${actions.length}`}>
      <div className={s.scrollY}>
        {actions.length === 0 ? (
          <p className={s.empty}>No actions registered. Mount an ActionsProvider upstream.</p>
        ) : (
          <DataGrid rows={rows} columns={ACTION_COLUMNS} defaultSort={{ columnId: 'id', direction: 'asc' }} />
        )}
      </div>
    </PropertyPanel>
  );
}

const ACTION_COLUMNS: readonly DataGridColumn<ActionRow>[] = [
  { id: 'icon', header: 'Icon', sortable: false, className: own.iconCell, render: ({ action: a }) => actionIcon(a.icon) },
  { id: 'id', header: 'ID', render: ({ action: a }) => <code>{a.id}</code> },
  { id: 'group', header: 'Group', accessor: ({ action: a }) => a.group, render: ({ action: a }) => a.group ?? <span className={s.empty}>—</span> },
  { id: 'binding', header: 'Binding', sortable: false, render: ({ action }) => renderBinding(action) },
  {
    id: 'requires',
    header: 'Requires',
    sortable: false,
    render: ({ action: a }) => {
      const requires = (a as Action & { requires?: readonly string[] }).requires;
      return requires && requires.length > 0
        ? <code>{requires.join(', ')}</code>
        : <span className={s.empty}>—</span>;
    },
  },
  { id: 'enabled', header: 'Enabled', sortable: false, className: s.nowrap, render: renderEnabled },
];

function renderBinding(action: Action): ReactNode {
  const bindings = actionBindings(action);
  if (bindings.length === 0) return <span className={s.empty}>—</span>;
  return (
    <span className={own.bindingList}>
      {bindings.map(({ spec }, i) => (
        <span key={i} className={own.bindingItem}>
          {i > 0 && <span className={own.bindingSep}>or</span>}
          {renderSpec(spec)}
        </span>
      ))}
    </span>
  );
}

const MOD_ORDER = ['mod', 'ctrl', 'meta', 'shift', 'alt'] as const;

function renderSpec(spec: GestureSpec): ReactNode {
  // The chip has no optional modifier, so a spec with one takes the long label.
  const shortcut = 'mods' in spec && spec.mods && Object.values(spec.mods).includes('optional') ? undefined : keySpecShortcut(spec);
  if (shortcut) return <KeySequence keys={keyLegendsFromShortcut(shortcut)} variant="inverse" />;
  const mods: LogicalModSpec[] = [];
  const forbidden: LogicalModSpec[] = [];
  if ('mods' in spec && spec.mods) {
    for (const name of MOD_ORDER) {
      const held = spec.mods[name];
      if (held === true) mods.push({ name });
      else if (held === 'optional') mods.push({ name, optional: true });
      else if (held === false) forbidden.push({ name });
    }
  }
  let label: string = spec.kind;
  if (spec.kind === 'drag' && spec.button && spec.button !== 'primary') label = `drag:${spec.button}`;
  if (spec.kind === 'key' || spec.kind === 'keyHeld') {
    label = `${label}(${[spec.key].flat().map((k) => (k === ' ' ? 'Space' : k)).join(' | ')})`;
  } else if ('target' in spec) {
    const t = spec.target;
    if (typeof t === 'string') label = `${label}(${t})`;
  } else if (spec.kind === 'multiTouch') {
    label = `multiTouch(${spec.fingers})`;
  }
  return (
    <>
      <Code size="sm">{label}</Code>
      {mods.length > 0 && (
        <>
          <span className={own.bindingSep}>+</span>
          <KeySequence keys={keyLegendsFromMods(mods)} variant="inverse" />
        </>
      )}
      {forbidden.length > 0 && (
        <>
          <span className={own.bindingSep}>without</span>
          <KeySequence keys={keyLegendsFromMods(forbidden)} variant="inverse" />
        </>
      )}
    </>
  );
}

function renderEnabled({ action, state, eligible }: ActionRow): ReactNode {
  if (state.disabled) return <span className={own.enabledNo}>{state.disabledReason || (eligible ? 'disabled' : 'ineligible')}</span>;
  if (!action.enabled && !action.eligible) return <span className={s.empty}>—</span>;
  return <span className={own.enabledOk}>yes</span>;
}
