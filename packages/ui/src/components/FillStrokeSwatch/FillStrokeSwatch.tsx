import { useRef, useState, type ReactElement } from 'react';
import { paintPreviewCss, type PaintSlot, type Paint } from '@weasel-js/paint';
import { Button } from '../Button';
import type { HoldProps } from '../Disabled';
import { useControlHold, type ButtonHoldAttrs } from '../Disabled/controlHold';
import { imageSwatchOpacity } from '../PaintInput/paintSwatch';
import { PaintEditorPopover } from '../PaintField/PaintEditorPopover';
import { useOverlayPortal, type OverlayPortalProps } from '../../overlays/portalHost';
import s from './FillStrokeSwatch.module.css';

/** Props for {@link FillStrokeSwatch}. Disabled, by its own props or a scope, it takes no press; read-only, its chips
 *  still pick the target and every paint change is refused. */
export interface FillStrokeSwatchProps extends OverlayPortalProps, HoldProps {
  /** `null` is an explicit "no paint". */
  fill: Paint | null | undefined;
  stroke: Paint | null | undefined;
  /** The slot that edits aimed at "the current paint" land on — the None
   *  button, a palette click, a keyboard shortcut the app binds. */
  target: PaintSlot;
  onTargetChange: (slot: PaintSlot) => void;
  /** What the control is pointed at: a selection key, a node id. Switching
   *  kinds brings back the paint last seen for that kind, and that memory is
   *  dropped when this changes, so one subject is never offered another's
   *  paints. Leave it off for a control that only ever edits one thing. */
  subject?: string | number;
  /** Every tick of an edit in a chip's paint editor. `null` is no paint. */
  onInput?: (slot: PaintSlot, paint: Paint | null) => void;
  /** Once per edit in a chip's paint editor. Return the paint actually
   *  applied when it differs from the editor's, and the recent colors record
   *  its color instead. */
  onChange: (slot: PaintSlot, paint: Paint | null) => Paint | null | void;
  /** An edit in a chip's paint editor ended with nothing to keep, after `onInput` got its starting paint back. */
  onCancel?: (slot: PaintSlot) => void;
  /** Toggle a slot between no paint and a paint. Given, it adds the None
   *  button (acting on `target`) and shift-click on a chip. */
  onToggleNone?: (slot: PaintSlot) => void;
  /** Given, adds a Swap button that exchanges the two paints. */
  onSwap?: () => void;
  /** Given, adds a Default button that restores the app's default pair. */
  onReset?: () => void;
  /** Key hints for the buttons' tooltips. The app binds the keys itself. */
  shortcuts?: { none?: string; swap?: string; reset?: string };
  'aria-label'?: string;
  className?: string;
}

const SLOT_LABEL: Record<PaintSlot, string> = { fill: 'Fill', stroke: 'Stroke' };

function Chip(props: {
  slot: PaintSlot;
  paint: Paint | null | undefined;
  targeted: boolean;
  subject?: FillStrokeSwatchProps['subject'];
  portalContainer?: Element | null;
  onTargetChange: (slot: PaintSlot) => void;
  onInput?: (slot: PaintSlot, paint: Paint | null) => void;
  onChange: (slot: PaintSlot, paint: Paint | null) => Paint | null | void;
  onCancel?: (slot: PaintSlot) => void;
  onToggleNone?: (slot: PaintSlot) => void;
  /** The swatch's hold, as the trigger's attributes and whether its editor may open. */
  held: { attrs: ButtonHoldAttrs & { 'aria-describedby'?: string }; refuses: boolean };
}): ReactElement {
  const { slot, paint, targeted, held } = props;
  const trigger = useRef<HTMLButtonElement>(null);
  // A pointer press focuses the chip before it clicks it: what the focus reported, the click does not repeat.
  const press = useRef<'none' | 'down' | 'reported'>('none');
  const [open, setOpen] = useState(false);
  // Held, an open editor shuts, which cancels its edit.
  if (open && held.refuses) setOpen(false);
  const { anchor, provide, ready } = useOverlayPortal(props.portalContainer);
  const none = paint === null;
  const preview = paintPreviewCss(paint);

  return (
    <span
      className={s.chip}
      data-slot={slot}
      {...(targeted ? { 'data-target': '' } : {})}
      {...(none ? { 'data-none': '' } : {})}
    >
      {anchor}
      <span className={s.well} aria-hidden="true">
        {preview && <span className={s.paint} style={{ background: preview, opacity: imageSwatchOpacity(paint) }} />}
      </span>
      <button
        ref={trigger}
        type="button"
        className={s.trigger}
        aria-label={SLOT_LABEL[slot]}
        aria-current={targeted ? 'true' : undefined}
        aria-haspopup="dialog"
        aria-expanded={open}
        {...held.attrs}
        onPointerDown={() => { press.current = 'down'; }}
        onFocus={() => {
          props.onTargetChange(slot);
          if (press.current === 'down') press.current = 'reported';
        }}
        onClick={(e) => {
          const reported = e.detail > 0 && press.current === 'reported';
          press.current = 'none';
          if (!reported) props.onTargetChange(slot);
          // Shift-click is the none toggle, and leaves the editor shut.
          if (e.shiftKey && props.onToggleNone) {
            setOpen(false);
            props.onToggleNone(slot);
            return;
          }
          if (!held.refuses) setOpen(true);
        }}
      />
      {ready && provide(
        <PaintEditorPopover
          subject={props.subject}
          triggerRef={trigger}
          open={open}
          onOpenChange={setOpen}
          value={paint}
          aria-label={SLOT_LABEL[slot]}
          onInput={(next) => props.onInput?.(slot, next)}
          onChange={(next) => props.onChange(slot, next)}
          onCancel={() => props.onCancel?.(slot)}
        />,
      )}
    </span>
  );
}

/**
 * The active fill and stroke as one overlapping pair, the way drawing apps
 * show the paint the next shape gets: fill a solid square behind, stroke a
 * frame in front of it. Each chip opens the whole paint editor, so a gradient
 * or a pattern is edited as itself; the target chip is what the None button —
 * and whatever the app binds — acts on.
 *
 * Holds no state of its own: the paints and the target slot are props, and
 * the chips report each `Paint` through `onInput`/`onChange` for the app to route —
 * into its own active-paint state, into the selection through
 * `useOngoingAction`, or both.
 */
export function FillStrokeSwatch(props: FillStrokeSwatchProps): ReactElement {
  const {
    fill, stroke, target, shortcuts, className, portalContainer,
    disabled, disabledReason, readOnly, readOnlyReason,
  } = props;
  const hold = useControlHold({ disabled, disabledReason, readOnly, readOnlyReason }, { readonlyRole: false });
  const {
    onTargetChange, onInput, onChange, onCancel, onToggleNone, onSwap, onReset,
  } = hold.callbacks(props, { looks: ['onTargetChange'] });
  const held = {
    // Read-only still takes the press that picks the target, so only disabled marks the trigger.
    attrs: { ...hold.button(false), 'aria-describedby': hold.focus['aria-describedby'] },
    refuses: hold.refuses,
  };
  const targetPaint = target === 'fill' ? fill : stroke;
  const chip = { onTargetChange, onInput, onChange, onCancel, onToggleNone, portalContainer, held, subject: props.subject };
  const anyButton = onToggleNone || onSwap || onReset;
  // Read-only refuses Swap and Default as it does the None toggle, which follows it by being pressed.
  const readOnlyButton = hold.access.state === 'readOnly'
    ? { disabled: true, disabledReason: hold.access.reason }
    : {};

  return hold.wrap(
    <div
      className={[s.root, className].filter(Boolean).join(' ')}
      role="group"
      aria-label={props['aria-label'] ?? 'Fill and stroke'}
    >
      <div className={s.pair}>
        <Chip slot="fill" paint={fill} targeted={target === 'fill'} {...chip} />
        <Chip slot="stroke" paint={stroke} targeted={target === 'stroke'} {...chip} />
      </div>
      {anyButton && hold.scope(
        <div className={s.buttons}>
          {onToggleNone && (
            <Button
              variant="ghost"
              size="sm"
              pressed={targetPaint === null}
              onClick={() => onToggleNone(target)}
              shortcut={shortcuts?.none}
            >
              None
            </Button>
          )}
          {onSwap && (
            <Button variant="ghost" size="sm" {...readOnlyButton} onClick={onSwap} shortcut={shortcuts?.swap}>
              Swap
            </Button>
          )}
          {onReset && (
            <Button variant="ghost" size="sm" {...readOnlyButton} onClick={onReset} shortcut={shortcuts?.reset}>
              Default
            </Button>
          )}
        </div>,
      )}
    </div>,
  );
}
