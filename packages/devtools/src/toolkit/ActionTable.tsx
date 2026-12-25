import { type Action, actionBindings, type ActionItem, type GestureSpec } from '@weasel-js/core';
import { buildRouteRegistry, getGestureDescriptor } from '@weasel-js/core/routing';
import { keySpecShortcuts } from '@weasel-js/routing';
import { type ActionState, useActionStates } from '@weasel-js/ui/components/ActionBar';
import { Code } from '@weasel-js/ui/components/Code';
import { DataGrid, type DataGridColumn } from '@weasel-js/ui/components/DataGrid';
import { actionIcon } from '@weasel-js/ui/components/Icon';
import { KeySequence } from '@weasel-js/ui/components/Keycaps';
import { keyLegendsFromMods, keyLegendsFromShortcut, keyRouteName, type LogicalModSpec } from '@weasel-js/gestures';
import { PropertyPanel } from '@weasel-js/ui/components/Properties';
import { type ReactElement, type ReactNode, useMemo } from 'react';
import { panelClassFor } from './gridCells';
import s from './tables.module.css';
import own from './ActionTable.module.css';

interface ActionRow { id: string; action: Action; state: ActionState }

/** Props for {@link ActionTable}. */
export interface ActionTableProps {
  /** The registered actions, as `useRegisteredActions` (`@weasel-js/ui/components/Prefs`) lists them. */
  actions: readonly Action[];
  className?: string;
}

/**
 * The registered actions: each one's icon, id, group, bindings, required deps, and whether it is enabled
 * now, as `useActionStates` asks it: where the actions registry in scope would run it, its active scope, else
 * through the nearest `DepRegistryProvider`. Its verdict says whether eligibility or the predicate refused.
 */
export function ActionTable({ actions, className }: ActionTableProps): ReactElement {
  const items = useMemo(() => actions.map((action): ActionItem => ({ key: action.id, action, label: action.label ?? action.id, tags: action.tags ?? [] })), [actions]);
  const states = useActionStates(items);
  const rows = actions.map((action, i): ActionRow => ({ id: action.id, action, state: states[i]! }));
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
  const optional = 'mods' in spec && spec.mods !== undefined && Object.values(spec.mods).includes('optional');
  const chips = optional ? [] : keySpecShortcuts(spec);
  if (chips.length > 0) {
    return (
      <>
        {spec.kind === 'keyHeld' && <Code size="sm">held</Code>}
        {chips.map((chip, i) => (
          <span key={i} className={own.bindingItem}>
            {i > 0 && <span className={own.bindingSep}>or</span>}
            <KeySequence keys={keyLegendsFromShortcut(chip)} variant="inverse" />
          </span>
        ))}
      </>
    );
  }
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
  return (
    <>
      <Code size="sm">{specLabel(spec)}</Code>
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

/**
 * A spec's label from routing's projection of it onto gesture, arg and target, so every filter that decides a match
 * shows: a key binding's keys (`key(Delete | Backspace)`), any other arg that is not its gesture's default
 * (`drag:middle`, `wheel:up`, `hover:leave`, `multiTouch:3`), a target (`(empty)`), and a hover's held button.
 */
function specLabel(spec: GestureSpec): string {
  const [row] = buildRouteRegistry([{ id: '', eligibility: { always: true }, bindings: [{ spec, actionId: '' }] }]);
  if (!row) return spec.kind;
  const args = row.argAlternatives ?? (row.arg === undefined ? [] : [row.arg]);
  if (spec.kind === 'key' || spec.kind === 'keyHeld') return `${spec.kind}(${args.map(keyRouteName).join(' | ')})`;
  const fallback = getGestureDescriptor(row.gesture).arg?.default;
  const arg = args.filter((a) => a !== fallback).join(' | ');
  const held = spec.kind === 'hover' && spec.held !== undefined ? (spec.held === true ? ' held' : ' held?') : '';
  return `${spec.kind}${arg ? `:${arg}` : ''}${row.target !== undefined ? `(${row.target})` : ''}${held}`;
}

function renderEnabled({ action, state }: ActionRow): ReactNode {
  if (state.disabled) return <span className={own.enabledNo}>{state.disabledReason || (state.ineligible ? 'ineligible' : 'disabled')}</span>;
  if (!action.enabled && !action.eligible) return <span className={s.empty}>—</span>;
  return <span className={own.enabledOk}>yes</span>;
}
