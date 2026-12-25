import { useState, type ReactNode } from 'react';
import { Button as RACButton, DialogTrigger } from 'react-aria-components';
import { Popover, PopoverDialog } from '../Popover';
import { useOverlayPortal, type OverlayPortalProps } from '../../overlays/portalHost';
import f from '../Field/Field.module.css';
import { BarMarkContext } from './barOrder';
import { RunScope, useRun } from '../Run';
import { PopFace, popAttrs } from './popFace';
import s from './Bar.module.css';
import { holdScope, type HoldProps } from '../Disabled';
import { useRacHold } from '../Disabled/racHold';
import { FormScope } from '../ActionButton/controlForm';
import { useOverlayMark } from '../../overlays/overlayOwner';

/** Props for {@link BarPopover}. */
export interface BarPopoverProps extends OverlayPortalProps, HoldProps {
  /** What the button reads, and what names the popover. */
  label: string;
  /** A glyph before the label. */
  icon?: ReactNode;
  /** What the popover holds. */
  children: ReactNode;
  className?: string;
}

/**
 * A bar's cell for what one line cannot hold: a button reading a name, and a
 * popover under it holding the thing itself. A leaf whose value is made of
 * others draws this way in a bar, and so does a text area. Disabled, its button opens nothing; read-only, it
 * opens on controls that refuse changes.
 */
export function BarPopover(props: BarPopoverProps) {
  const overlayMark = useOverlayMark();
  const { label, icon, children, className, portalContainer } = props;
  const { anchor, provide, ready } = useOverlayPortal(portalContainer);
  const hold = useRacHold(props);
  const off = hold.access.state === 'disabled';
  const { side, orientation } = useRun();
  // Held open state, so a popover shut by its cell turning off stays shut when the cell turns back on.
  const [open, setOpen] = useState(false);
  if (off && open) setOpen(false);
  return (
    <DialogTrigger isOpen={open && !off} onOpenChange={setOpen}>
      {anchor}
      {hold.wrap(<RACButton
        isDisabled={hold.rac.isDisabled}
        aria-describedby={hold.rac['aria-describedby']}
        {...(off && hold.access.reachable ? { 'data-held': 'disabled' } : {})}
        {...hold.focus}
        className={[f.frame, s.popTrigger, className].filter(Boolean).join(' ')} {...popAttrs(icon, orientation)}>
        <PopFace icon={icon} label={label} />
      </RACButton>)}
      {/* `data-weasel-overlay`: see Select — the popover renders in a portal,
          outside the subtree the trigger sits in. */}
      {ready && holdScope(props, provide(
        <Popover className={s.popover} {...(side ? { placement: side } : {})} {...overlayMark}>
          <PopoverDialog className={s.popBody} aria-label={label}>
            {/* Context crosses the portal, and the bar's run is not the run of what opens from it. */}
            <RunScope fresh><BarMarkContext.Provider value={false}><FormScope form="popover">{children}</FormScope></BarMarkContext.Provider></RunScope>
          </PopoverDialog>
        </Popover>,
      ))}
    </DialogTrigger>
  );
}
