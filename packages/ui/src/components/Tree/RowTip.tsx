import { useEffect, useLayoutEffect, useRef, type ReactNode, type RefObject } from 'react';
import { drawsNothing } from '../../drawsNothing';
import { Tooltip, TooltipTrigger, type TooltipProps } from '../Tooltip';
import { useRowTip } from './useRowTip';

/** A collection row's tooltip, opened once the highlight rests on it, by pointer or by key: a menu row saying why it
 *  is disabled or what it does, or a disabled tab saying why. A `why` React draws nothing for is a row with nothing to say. The row is
 *  `el`, or else the element whose id is `rowId`. */
export function RowTip({ rowId, why, el, placement = 'right' }: {
  rowId: string;
  why: ReactNode | undefined;
  el?: RefObject<HTMLElement | null>;
  placement?: TooltipProps['placement'];
}) {
  const rowTip = useRowTip();
  const says = !drawsNothing(why);
  const last = useRef<{ rowId: string; at: HTMLElement | null } | null>(null);
  // Before paint, so a tooltip handed from one row to the next moves in the same frame rather than closing for one.
  // After every commit, since the row's element can be replaced under the same id. Not on a new `why`: an element
  // built in render is new every render, and would restart the rest each time.
  const follow = () => {
    const at = says ? (el?.current ?? document.getElementById(rowId)) : null;
    if (last.current?.rowId === rowId && last.current.at === at) return;
    last.current = { rowId, at };
    if (at) rowTip.rest('hover', rowId, at);
    else rowTip.clear();
  };
  useLayoutEffect(follow);
  // Again once every ref of the commit is attached: `el` read through an ancestor's ref (a row found from its panel,
  // in a shadow root) is null in this component's layout effect on the commit that mounts both.
  useEffect(follow);
  // Unmounting drops the rest, so an effect run again after it starts one anew.
  useLayoutEffect(() => () => { last.current = null; }, []);
  // Drawn while the tip still names the last row, too: the layout effect above moves it before paint, and closing it
  // for that one render would replay its fade.
  if (!rowTip.tip || !says) return null;
  return (
    <TooltipTrigger open>
      <Tooltip triggerRef={{ current: rowTip.tip.el }} placement={placement}>{why}</Tooltip>
    </TooltipTrigger>
  );
}
