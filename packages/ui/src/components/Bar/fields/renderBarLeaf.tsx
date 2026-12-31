import type { ReactNode } from 'react';
import { prefIsCompound, type PrefAction, type PrefActions, type PrefLeaf } from '@weasel-js/prefs';
import { resolveIcon } from '../../Icon/resolveIcon';
import { shows } from '../../Field/fieldSemantics';
import type { PropertyControlProps } from '../../Properties/PropertyField';
import { ActionLeaf } from '../../Prefs/leafKinds/ActionLeaf';
import type { ActionSource } from '../../Prefs/leafKinds/useLeafAction';
import { ActionsLeaf } from '../../Prefs/leafKinds/ActionsLeaf';
import { BarField, BarLabel, barLabels } from './BarField';
import { BarPopover } from '../menus/BarPopover';
import { BarCell } from '../line/barCell';
import s from '../Bar.module.css';

/** A leaf to draw in a bar, as either dispatcher hands it over. */
export interface BarLeaf {
  leaf: PrefLeaf;
  /** The path the leaf sits at, which an action is told. */
  path: string;
  /** The accessible name the leaf's control carries. */
  name: string;
  /** The leaf as one control's props, with the surface's own values and
   *  writers. Null for a leaf that is not one control. */
  field: PropertyControlProps | null;
  /** The leaf takes no input. `field` and `row` carry it already; this reaches an action's button. */
  disabled?: boolean;
  /** An action leaf's `activeIf` holds: its button is drawn pressed. */
  active?: boolean;
  /** The surface's values, which an action's `run` reads and writes. */
  source?: ActionSource;
  /** Identifies the current selection: a paint's kind memory is scratch for one, so its field remounts when it changes. */
  selectionKey?: string;
  /** The leaf's row form: what a popover holds for a leaf whose value is made
   *  of others, and what a kind with no bar form draws. */
  row: () => ReactNode;
}

/**
 * A leaf's bar form: the one place a kind's control in a bar is decided, for
 * a bar in a form and a bar over a selection alike.
 */
export function renderBarLeaf({ leaf, path, name, field, disabled, active, source, selectionKey, row }: BarLeaf): ReactNode {
  if (field !== null) {
    // A flag's icon is already its button's face.
    const icon = field.kind === 'boolean' ? undefined : resolveIcon(leaf.icon);
    return <BarField key={field.kind === 'paint' ? selectionKey : undefined} {...field} name={name} short={leaf.short} icon={icon} />;
  }
  if (leaf.kind === 'action') return <ActionLeaf leaf={leaf as PrefAction} path={path} disabled={disabled} active={active} source={source} />;
  if (leaf.kind === 'actions') return <ActionsLeaf leaf={leaf as PrefActions} path={path} disabled={disabled} />;
  if (leaf.kind === 'label') return <BarCell><span className={s.words}>{leaf.name}</span></BarCell>;
  const body = row();
  if (!shows(body) || !prefIsCompound(leaf)) return body;
  return (
    <BarPopover label={leaf.name} icon={resolveIcon(leaf.icon)} disabled={disabled} disabledReason={leaf.disabledReason}>
      {body}
    </BarPopover>
  );
}

/**
 * A control with the words a bar sets before it, for one a renderer other
 * than {@link renderBarLeaf} drew. Null where the control is nothing.
 */
export function withBarLabel(leaf: PrefLeaf, control: ReactNode): ReactNode {
  if (!shows(control)) return null;
  if (!barLabels(leaf.kind)) return control;
  return (
    <BarCell>
      <BarLabel name={leaf.name} short={leaf.short} icon={resolveIcon(leaf.icon)} />
      {control}
    </BarCell>
  );
}
