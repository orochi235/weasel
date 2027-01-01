import type { ReactNode } from 'react';
import { type Motif, MotifFrame } from '../../MotifFrame';
import { drawn } from '../../MotifFrame/root';
import type { AppearanceProps } from '../../appearance';
import { type CollapseProps, foldTitle, foldTwisty, useTitledCollapse } from '../lists/collapse';
import s from '../Properties.module.css';
import { holdScope, useDisabled, type HoldProps } from '../../Disabled';
import { type PropertyMetricProps, propertyMetricClass } from '../lists/metrics';
import { type PropertyListPack, PropertyNote } from '../lists/PropertyList';

const bodyClass = (pack: PropertyListPack | undefined): string =>
  pack === 'one-up'
    ? `${s.subpanelBody} ${s.subpanelOneUp}`
    : pack === 'auto-color'
      ? `${s.subpanelBody} ${s.subpanelAutoColor}`
      : s.subpanelBody;

/** Props for `<Subpanel>`. */
export interface SubpanelProps extends PropertyMetricProps, AppearanceProps, CollapseProps, HoldProps {
  title: ReactNode;
  /** How the subpanel draws its title and edge. Defaults to the `subpanel` `<DefaultMotif>`, `divider()` unless one is set. */
  motif?: Motif;
  /** Before the title: a drag handle, an ordinal. */
  leading?: ReactNode;
  /** After the title: a summary of the rows' value, a reset button. */
  actions?: ReactNode;
  /** Help text for the whole subpanel, drawn under the title and above the rows, as on `<PropertyGroup>`. */
  description?: ReactNode;
  /** How rows pack into the 2-column grid — see `<PropertyList pack>`. Unset, every row takes one column. */
  pack?: PropertyListPack;
  children: ReactNode;
  className?: string;
}

/** A divider inside a property list: in the default `divider` motif, a small
 *  title trailed by a rule. Use `<PropertyGroup>` for a bordered section. A
 *  stance, grade, or tint colors the title and rule. */
export function Subpanel(props: SubpanelProps) {
  const {
    title,
    motif,
    leading,
    actions,
    description,
    pack,
    children,
    className,
    spacing,
    align,
    stance,
    grade,
    emphasis,
    tint,
    collapsible,
    defaultCollapsed,
    collapsed,
    onCollapsedChange,
    twisty,
  } = props;
  // Its title dims while what it holds is disabled; what sits beside the title does not.
  const { disabled } = useDisabled(props);
  const fold = useTitledCollapse({ collapsible, defaultCollapsed, collapsed, onCollapsedChange, twisty }, title);
  return (
    <MotifFrame
      kind="subpanel"
      title={foldTitle(title, fold, twisty)}
      motif={motif}
      leading={leading}
      actions={actions}
      twisty={foldTwisty(fold, title)}
      className={propertyMetricClass(s.subpanel, { spacing, align }, className)}
      disabled={disabled}
      stance={stance}
      grade={grade}
      emphasis={emphasis}
      tint={tint}
      attrs={{ 'data-collapsed': fold.folded ? 'true' : undefined }}
    >
      {drawn(description) && <PropertyNote>{description}</PropertyNote>}
      <div className={bodyClass(pack)} {...fold.body}>
        {holdScope(props, children)}
      </div>
    </MotifFrame>
  );
}
