import { useLayoutEffect, useMemo, useState, type RefObject } from 'react';
import type { TrackRun, TrackShape } from '@weasel-js/geom';
import { inlineDirection, type RovingDirection } from '../../useRovingTabIndex';
import { useListenOn } from '@weasel-js/react';
import { listenForFlowSignal } from '../../useFlowSignal';
import { watchStyled } from '../../watchStyled';
import { rowRun } from './rowRun';
import './inlineDirection.module.css';

const FLOW = 'data-weasel-inline-flow';

/** Whether a direction change can start the signal's transition: jsdom has the logical colors and `TransitionEvent` but no animations. */
function runsFlowSignal(win: (Window & typeof globalThis) | null): boolean {
  return win?.Element.prototype.getAnimations !== undefined && win.CSS?.supports('border-inline-start-color', 'red');
}

/**
 * `root`'s computed `direction`, `'ltr'` until it has mounted. Read after every commit, before the paint, and again
 * whenever the generated flow signal sees the browser change direction.
 */
export function useInlineDirection(root: RefObject<HTMLElement | null>): RovingDirection {
  const [direction, setDirection] = useState<RovingDirection>('ltr');
  // eslint-disable-next-line react-hooks/exhaustive-deps -- an ancestor's `dir` can change with no prop here, so every commit rereads it
  useLayoutEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- computed direction is only readable from a committed layout; an equal value bails
    if (root.current) setDirection(inlineDirection(root.current));
  });
  useListenOn(root, (el) => {
    const read = (): void => setDirection(inlineDirection(el));
    if (!runsFlowSignal(el.ownerDocument.defaultView)) return watchStyled(el, read);
    el.setAttribute(FLOW, '');
    const stop = listenForFlowSignal(el, read, '::before');
    return () => {
      stop();
      el.removeAttribute(FLOW);
    };
  });
  return direction;
}

/** {@link rowRun} for a row under `root`, in `root`'s computed `direction`. */
export function useRowRun(root: RefObject<HTMLElement | null>, shape: TrackShape): TrackRun {
  const direction = useInlineDirection(root);
  return useMemo(() => rowRun(shape, direction), [shape, direction]);
}
