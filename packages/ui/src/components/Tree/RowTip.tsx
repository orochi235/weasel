import { useEffect, type ReactNode, type RefObject } from 'react';
import { Tooltip, TooltipTrigger, type TooltipProps } from '../Tooltip';
import { useRowTip } from './useRowTip';

/** A collection row's tooltip, opened once the highlight rests on it, by pointer or by key: a menu row saying why it
 *  is disabled or what it does, or a disabled tab saying why. `why` undefined is a row with nothing to say. The row is
 *  `el`, or else the element whose id is `rowId`. */
export function RowTip({ rowId, why, el, placement = 'right' }: {
  rowId: string;
  why: ReactNode | undefined;
  el?: RefObject<HTMLElement | null>;
  placement?: TooltipProps['placement'];
}) {
  const rowTip = useRowTip();
  const says = why !== undefined;
  useEffect(() => {
    const at = says ? (el?.current ?? document.getElementById(rowId)) : null;
    if (at) rowTip.rest(rowId, at);
    else rowTip.clear();
    // `rowTip` is new every render. Keyed on which row has something to say, not on `why` itself: an element built in
    // render is new every render, and would restart the rest each time.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rowId, says]);
  if (!rowTip.tip || why === undefined || rowTip.tip.id !== rowId) return null;
  return (
    <TooltipTrigger open>
      <Tooltip triggerRef={{ current: rowTip.tip.el }} placement={placement}>{why}</Tooltip>
    </TooltipTrigger>
  );
}
