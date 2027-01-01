import { Fragment, type ReactElement, type ReactNode, useId, useMemo } from 'react';
import { holdScope, useDisabled, type DisableableProps } from '../Disabled';
import { ReasonTold } from '../Disabled/Disabled';
import { HiddenBadge } from '../Prefs/schemaReads/hidden';
import { ResetControl } from '../Properties/rowParts/ResetControl';
import { InsideRow, useRowState } from '../Properties/rowParts/rowScope';
import type { RenderedCell } from './cells';
import s from './PanelCells.module.css';

/** Props for {@link LabeledRow}. Its reset comes from the `<RowScope>` around it. */
export interface LabeledRowProps extends DisableableProps {
  label: ReactNode;
  /** The label's tooltip. */
  title?: string;
  /** The row carries its own hidden mark, drawn as a badge after the label. */
  marked: boolean;
  /** The selection and hidden attributes the row's element carries. */
  attrs: Record<string, string | boolean | undefined>;
  /** Whether disabling the row disables the controls inside it. Default `true`; `false` dims the label alone. */
  holds?: boolean;
  children: ReactNode;
}

/** A panel row: its label in the label column, its controls beside it. Disabled, its reason is read after `title`
 *  in the label's tooltip. */
export function LabeledRow(props: LabeledRowProps): ReactElement {
  const { label, title, marked, attrs, holds = true, children } = props;
  const { disabled, reason: why } = useDisabled(props);
  const whyId = useId();
  const state = useRowState();
  const { onReset } = state;
  const scope = useMemo(() => ({ ...state, label }), [state, label]);
  return (
    <div className={s.row} {...attrs} {...(disabled ? { 'data-disabled': '' } : {})}>
      <span className={s.rowLabel} title={why ? (title ? `${title}\n${why}` : why) : title}>{label}{marked && <HiddenBadge />}{onReset && <ResetControl name={typeof label === 'string' ? label : 'this setting'} onReset={onReset} disabled={disabled} />}</span>
      <span className={s.rowControls}>
        <InsideRow scope={scope}><ReasonTold reason={why} by={whyId}>{holdScope(holds ? props : { ...props, disabled: false }, children)}</ReasonTold></InsideRow>
      </span>
      {why && <span id={whyId} hidden>{why}</span>}
    </div>
  );
}

/**
 * A row's cells as the controls of a {@link LabeledRow} that holds none itself (`holds={false}`): each in the row's
 * disabled scope, but a cell whose controls each say whether they are disabled, which a disabled row would wrongly
 * disable whole.
 */
export function heldControls(cells: ReadonlyArray<Pick<RenderedCell, 'key' | 'content' | 'selfHeld'>>, row: DisableableProps): ReactNode[] {
  return cells.map(({ key, content, selfHeld }) => <Fragment key={key}>{selfHeld === true ? content : holdScope(row, content)}</Fragment>);
}
