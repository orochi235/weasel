import { type ReactElement, type ReactNode } from 'react';
import type { ControlAccess } from '@weasel-js/ui-logic';
import type { HoldProps } from '../Disabled';
import { useControlHold } from '../Disabled/controlHold';
import type { HeldCallbacks } from '../Disabled/heldCallbacks';

/** What a held thumb takes beyond its usual attributes. */
export interface ThumbHoldAttrs {
  tabIndex: 0 | -1;
  'aria-disabled'?: true;
  'aria-readonly'?: true;
  'aria-describedby'?: string;
}

/** What {@link useSliderHold} gives a slider. */
export interface SliderHold {
  access: ControlAccess;
  /** The slider's callbacks, refused as it is held. */
  callbacks: HeldCallbacks;
  /** Disabled or read-only. */
  refuses: boolean;
  /** Spread onto each thumb. A thumb held with no reason leaves the tab order. */
  thumb: ThumbHoldAttrs;
  /** On the root, for the stylesheet. */
  held: 'disabled' | 'readOnly' | undefined;
  /** Follows the slider with its reason's description and tooltip. */
  wrap(node: ReactNode): ReactElement;
}

/** A slider's hold, from its own props and the scopes around it. */
export function useSliderHold(own: HoldProps): SliderHold {
  const hold = useControlHold(own);
  const { access, refuses } = hold;
  const thumb: ThumbHoldAttrs = { tabIndex: access.reachable ? 0 : -1, ...hold.focus };
  return {
    access,
    callbacks: hold.callbacks,
    refuses,
    thumb,
    held: hold.held,
    wrap: hold.wrap,
  };
}
