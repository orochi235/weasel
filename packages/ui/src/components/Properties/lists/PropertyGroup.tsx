import type { MouseEventHandler, ReactNode } from 'react';
import { type Motif, MotifFrame } from '../../MotifFrame';
import { drawn } from '../../MotifFrame/root';
import type { AppearanceProps } from '../../appearance';
import { type CollapseProps, foldTitle, foldTwisty, useTitledCollapse } from './collapse';
import s from '../Properties.module.css';
import { holdScope, useDisabled, type HoldProps } from '../../Disabled';
import { type PropertyListPack, PropertyNote } from './PropertyList';
import { type PropertyMetricProps, propertyMetricClass } from './metrics';

/** Props for `<PropertyGroup>`. */
export interface PropertyGroupProps extends PropertyMetricProps, AppearanceProps, CollapseProps, HoldProps {
  /** The group's title, which `motif` places. */
  title: ReactNode;
  /** How the group draws its title and edge (`motifs.stereo()`, `motifs.notch()`, …). Defaults to `rule()`, a title between two rules. */
  motif?: Motif;
  /** Before the title: a drag handle, an ordinal. Clicks here do not fold the group. */
  leading?: ReactNode;
  /** After the title: a summary of the group's value, a remove button. Clicks here do not fold the group. */
  actions?: ReactNode;
  /** Help text for the whole group, drawn under the title and above the
   *  rows. `<PropertyRow description>` covers the per-row case. */
  description?: ReactNode;
  /** When true the group renders nothing — useful for conditional sections. */
  hidden?: boolean;
  children: ReactNode;
  className?: string;
  /** Take the whole width of a packed grid, like `<PropertyRow span>`: a group
   *  lays its own rows out, so half a column leaves them overlapping. */
  span?: boolean;
  /** How rows pack into the 2-column grid — see `<PropertyList pack>`. */
  pack?: PropertyListPack;
  /** A right-click anywhere on the group. */
  onContextMenu?: MouseEventHandler;
}

/**
 * Visually-bordered group inside a PropertyList. Use to scope a set of
 * related rows under a heading.
 *
 * A collapsible group keeps its rows mounted and hides them, so a control's
 * local state survives being folded away. The appearance props work as on
 * `<PropertyPanel>`; in the default `rule` motif a tint also draws the group's leading edge, which is how a list
 * of like groups — effects, tails — tells its members apart.
 * `leading` and `actions` put a handle and controls in the title row, and the
 * groups of a `<PropertyList>` reorder with `useReorderDragList`.
 */
export function PropertyGroup(props: PropertyGroupProps) {
  const {
    title,
    motif,
    leading,
    actions,
    description,
    hidden,
    collapsible,
    defaultCollapsed,
    collapsed,
    onCollapsedChange,
    twisty,
    children,
    className,
    span,
    pack = 'auto-color',
    spacing,
    align,
    stance,
    grade,
    emphasis,
    tint,
    onContextMenu,
  } = props;
  // Its title dims while what it holds is disabled; what sits beside the title does not.
  const { disabled } = useDisabled(props);
  const fold = useTitledCollapse({ collapsible, defaultCollapsed, collapsed, onCollapsedChange, twisty }, title);
  if (hidden) return null;

  // On the body rather than the frame, so the packing rules can name the body's own children and no nested group's.
  const body = `${s.groupBody}${pack === 'pairs' ? ` ${s.groupPairs}` : pack === 'one-up' ? ` ${s.groupOneUp}` : ''}`;
  const cls = propertyMetricClass(span ? `${s.group} ${s.span}` : s.group, { spacing, align }, className);
  return (
    <MotifFrame
      title={foldTitle(title, fold, twisty)}
      motif={motif}
      leading={leading}
      actions={actions}
      twisty={foldTwisty(fold, title)}
      className={cls}
      disabled={disabled}
      stance={stance}
      grade={grade}
      emphasis={emphasis}
      tint={tint}
      onContextMenu={onContextMenu}
      attrs={{ 'data-collapsed': fold.folded ? 'true' : undefined }}
    >
      {drawn(description) && <PropertyNote>{description}</PropertyNote>}
      <div className={body} {...fold.body}>
        {holdScope(props, children)}
      </div>
    </MotifFrame>
  );
}
