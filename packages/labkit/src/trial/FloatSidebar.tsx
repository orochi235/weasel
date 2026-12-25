import { Button } from '@weasel-js/ui/components/Button';
import { Icon } from '@weasel-js/ui/components/Icon';
import { Popover } from '@weasel-js/ui/components/Popover';
import { useOverlayMark } from '@weasel-js/ui/portal-host';
import {
  createContext,
  type ReactNode,
  useContext,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { Dialog as RACDialog } from 'react-aria-components';
import type { TrialContribution } from '../chrome/types';
import { icon } from '../icons.gen';

/** What the toggle opens: the trial's sidebar sections, and the trial they belong to. */
export interface FloatSidebarValue {
  title: string;
  sections: ReactNode;
}

export const FloatSidebarContext = createContext<FloatSidebarValue | null>(null);

/** The id of the title bar's toggle for a floating sidebar. */
export const FLOAT_TOGGLE_ID = 'panel';

/** The title bar's toggle for a trial whose sidebar floats, first among the bar's trailing buttons. The bar's
 *  `TitleBarRegion` keeps a press on it from dragging the tile. */
export const floatToggle: TrialContribution = {
  id: FLOAT_TOGGLE_ID,
  region: 'titlebar',
  end: true,
  render: () => <FloatSidebar />,
};

/**
 * A titlebar button opening the trial's sidebar sections in a dialog over its body, centered under the button. The body keeps its whole box
 * while the dialog is open; Escape or a press outside closes it, and focus goes back to the button.
 */
function FloatSidebar() {
  const overlayMark = useOverlayMark();
  const value = useContext(FloatSidebarContext);
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const body = useRef<HTMLElement | null>(null);
  // Undocking a section takes its focused button out of the panel, leaving focus on <body>, where the panel's
  // Escape never hears it. Only lost focus is pulled back, so a select's menu outside the panel keeps its own.
  useLayoutEffect(() => {
    const page = body.current?.ownerDocument;
    if (open && page && page.activeElement === page.body) body.current?.focus();
  });
  if (!value) return null;
  return (
    <>
      <Button
        ref={trigger}
        size="xs"
        variant="ghost"
        emphasis="low"
        iconOnly
        aria-label="Trial settings"
        tooltip="Trial settings"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((was) => !was)}
      >
        <Icon name={icon('ui:settings')} size={16} />
      </Button>
      <Popover
        triggerRef={trigger}
        open={open}
        onOpenChange={setOpen}
        // A press on the toggle is its own to answer; closing here as well would reopen it on the click.
        shouldCloseOnInteractOutside={(el) => !trigger.current?.contains(el)}
        placement="bottom"
        offset={4}
        className="lk-float-sidebar"
        {...overlayMark}
      >
        <RACDialog
          ref={body}
          className="lk-float-sidebar__body"
          aria-label={`${value.title} settings`}
        >
          {value.sections}
        </RACDialog>
      </Popover>
    </>
  );
}
