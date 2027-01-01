import { createContext, type ReactNode, useContext } from 'react';
import type { AppearanceProps } from '../../appearance';
import { type Motif, MotifFrame } from '../../MotifFrame';
import { drawn } from '../../MotifFrame/root';
import { type CollapseProps, foldTitle, foldTwisty, useTitledCollapse } from '../lists/collapse';
import { type PropertyMetricProps, propertyMetricClass } from '../lists/metrics';
import s from '../Properties.module.css';
import { holdScope, type HoldProps } from '../../Disabled';

/** Props for `<PropertyPanel>`. */
export interface PropertyPanelProps extends PropertyMetricProps, AppearanceProps, CollapseProps, HoldProps {
  title?: ReactNode;
  /** How the panel draws its title and edge. Defaults to the `panel` `<DefaultMotif>`, `sheet()` unless one is set. */
  motif?: Motif;
  /** Controls on the trailing edge of the title row — a switch, a clear
   *  button. They sit outside the heading, so they neither take its type nor
   *  join its accessible name. */
  actions?: ReactNode;
  /**
   * Lets text inside the panel be selected and copied. A panel is chrome by
   * default, so a drag across it moves a slider rather than painting a
   * selection; a `debug` panel defaults to selectable, since what it shows —
   * ids, keys, traces — is there to be copied. Unset, a panel nested in
   * another takes the outer one's; set either way, it decides for its own
   * contents.
   */
  selectable?: boolean;
  children: ReactNode;
  className?: string;
}

const PanelNesting = createContext(false);

/** Explicit either way, or a debug panel's default; unset, a panel inherits from the one around it. */
function selectableAttr(selectable: boolean | undefined, stance: PropertyPanelProps['stance']): 'true' | 'false' | undefined {
  if (selectable !== undefined) return selectable ? 'true' : 'false';
  return stance === 'debug' ? 'true' : undefined;
}

/**
 * A titled panel holding property rows — the sidebar container the rest of
 * this module's components fill. It draws in a motif, `sheet()` unless told
 * otherwise; a titled panel is a group named by its title.
 *
 * `stance` says what kind of content it holds, `grade` how serious it is, `emphasis` how loudly it reads,
 * and `tint` which of its peers it is; the theme's `--wzl-panel-*` and `--wzl-stance-*` slots decide how each looks,
 * in whatever motif the panel draws. A stanced panel's title takes the row-label recipe rather than the display title.
 */
export function PropertyPanel(props: PropertyPanelProps) {
  const {
    title,
    motif,
    actions,
    selectable,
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
    twisty: twistyShown,
  } = props;
  const nested = useContext(PanelNesting);
  const fold = useTitledCollapse({ collapsible, defaultCollapsed, collapsed, onCollapsedChange, twisty: twistyShown }, title);
  // Hidden while open, a titled panel's twisty trails the header: the title sits where it does with no twisty.
  // Beside actions it keeps its room after them, so showing it covers and moves none of them.
  const trailing = twistyShown === 'folded' && drawn(title);
  const twistyClassName = trailing ? (drawn(actions) ? `${s.foldTwistyTrailing} ${s.foldTwistyBesideActions}` : s.foldTwistyTrailing) : undefined;
  const body = <PanelNesting.Provider value>{holdScope(props, children)}</PanelNesting.Provider>;
  return (
    <MotifFrame
      kind="panel"
      title={title == null ? undefined : foldTitle(title, fold, twistyShown)}
      motif={motif}
      actions={actions}
      twistyAt={trailing ? 'end' : 'start'}
      twisty={foldTwisty(fold, title, 'this panel', twistyClassName)}
      className={propertyMetricClass(s.panel, { spacing, align }, className)}
      attrs={{
        'data-nested': nested ? 'true' : undefined,
        'data-selectable': selectableAttr(selectable, stance),
        'data-collapsed': fold.folded ? 'true' : undefined,
      }}
      stance={stance}
      grade={grade}
      emphasis={emphasis}
      tint={tint}
    >
      {/* Folded contents stay mounted, so a control's local state survives. The body is always wrapped, so turning
          disclosure on or off keeps its children's identity too. */}
      <div className={s.panelBody} {...fold.body}>
        {body}
      </div>
    </MotifFrame>
  );
}
