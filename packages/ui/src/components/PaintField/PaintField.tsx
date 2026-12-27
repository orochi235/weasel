import { type ReactElement } from 'react';
import {
  Button as RACButton,
  DialogTrigger,
} from 'react-aria-components';
import { usePaintKind } from '@weasel-js/paint-kinds/react';
import type { PaintKind } from '@weasel-js/paint-kinds';
import type { PaintInherit } from '../PaintInput';
import { useOverlayPortal, type OverlayPortalProps } from '../../overlays/portalHost';
import { INHERIT, type Inherit, type Paint } from '@weasel-js/paint';
import { PaintEditorPopover } from './PaintEditorPopover';
import { ownPaint } from '../PaintInput/PaintInput';
import { paintSwatchStyle } from '../PaintInput/paintSwatch';
import { MIXED_HINT } from '../Field/mixedHint';
import s from './PaintField.module.css';
import type { HoldProps } from '../Disabled';
import { useRacHold } from '../Disabled/racHold';

/** Props for {@link PaintField}. `onInput` fires throughout a gesture inside
 *  the popover and `onChange` once at its end. */
export interface PaintFieldProps extends OverlayPortalProps, HoldProps {
  /** The paint being edited. `null` is an explicit "no paint"; `undefined` is
   *  no value to show; `'inherit'` takes the enclosing container's. */
  value: Paint | Inherit | null | undefined;
  /** Present, "Inherit" is offered; its `paint` is the swatch an inheriting
   *  field shows. */
  inherit?: PaintInherit;
  /** Indeterminate presentation: the trigger says "Mixed" and the editor
   *  lights no kind. */
  mixed?: boolean;
  /** Dim the trigger — a value is in effect but was never chosen. */
  unset?: boolean;
  /** Restrict the editor's kind bar. Default: every registered kind. */
  kinds?: readonly PaintKind[];
  /** Offer "None" in the editor. Default `true`. */
  allowNone?: boolean;
  /** Offer an opacity control in the editor. Default `true`. Off, a paint keeps the opacity it has. */
  alpha?: boolean;
  /** What the control is pointed at: a selection key, a node id. Switching
   *  kinds brings back the paint last seen for that kind, and that memory is
   *  dropped when this changes, so one subject is never offered another's
   *  paints. Leave it off for a control that only ever edits one thing. */
  subject?: string | number;
  onInput?: (next: Paint | null) => void;
  /** Once per gesture. Return the paint actually applied when it differs, and a
   *  solid's recent color records that paint's color instead. */
  onChange: (next: Paint | null) => Paint | null | void;
  /** An edit inside the popover was abandoned, after `onInput` got its starting paint back. */
  onCancel?: () => void;
  /** Names the paint this field edits — `Fill`, `Color`. */
  'aria-label'?: string;
  className?: string;
}

/** What the trigger says it is holding. */
function kindLabel(paint: Paint | Inherit | null | undefined, mixed: boolean, label: string | undefined): string {
  if (mixed) return MIXED_HINT;
  if (paint === INHERIT) return 'Inherit';
  if (paint === null) return 'None';
  if (paint === undefined) return '—';
  return label ?? (paint.kind ?? 'solid');
}

/**
 * A whole `Paint` in one control slot: a swatch that says which kind it
 * holds, and a popover holding {@link PaintInput}.
 *
 * `PaintInput` itself is a kind bar over a body — a segment per registered
 * paint kind and a stop editor — which a property row's control column cannot hold. This is the
 * shape for a narrow slot, and the difference that matters is fidelity: a
 * `ColorField` in that slot reads a gradient's first stop and writes a solid
 * back, so touching the control loses the paint.
 */
export function PaintField(props: PaintFieldProps): ReactElement {
  const {
    value, mixed = false, unset = false, kinds, allowNone = true, alpha = true,
    onInput, onChange, onCancel, className, portalContainer,
  } = props;
  const ariaLabel = props['aria-label'];
  // Disabled or read-only, the trigger shows the paint and opens nothing.
  const hold = useRacHold(props);
  const held = hold.access.state !== 'enabled';
  const { anchor, provide, ready } = useOverlayPortal(portalContainer);
  const shown = value === INHERIT ? props.inherit?.paint : value;
  const preview = mixed ? undefined : paintSwatchStyle(shown);
  const label = usePaintKind(ownPaint(value)?.kind)?.label;

  return (
    <DialogTrigger {...(held ? { isOpen: false } : {})}>
      {anchor}
      {hold.wrap(<RACButton
        className={[s.trigger, className].filter(Boolean).join(' ')}
        aria-label={ariaLabel}
        isDisabled={hold.rac.isDisabled}
        aria-describedby={hold.rac['aria-describedby']}
        {...(hold.access.state === 'disabled' && hold.access.reachable ? { 'data-held': 'disabled' } : {})}
        {...hold.focus}
        {...(unset ? { 'data-unset': '' } : {})}
        {...(mixed ? { 'data-mixed': '' } : {})}
      >
        <span
          className={s.swatch}
          aria-hidden="true"
          {...(preview ? { style: preview } : { 'data-empty': '' })}
        />
        <span className={s.label}>{kindLabel(value, mixed, label)}</span>
      </RACButton>)}
      {ready && provide(
        <PaintEditorPopover
          subject={props.subject}
          value={value}
          mixed={mixed}
          unset={unset}
          kinds={kinds}
          allowNone={allowNone}
          alpha={alpha}
          inherit={props.inherit}
          onInput={onInput}
          onChange={onChange}
          onCancel={onCancel}
          aria-label={ariaLabel}
        />,
      )}
    </DialogTrigger>
  );
}
