import type { ScaleFit } from '../FitLabel/fitScale';
import { pickSpelling } from './legendFit';
import { cssPx } from '@weasel-js/react';

/** The spelling a bank member prints, and the largest scale it fits at. A two-line spelling sizes itself rather than
 *  sharing the bank's scale. */
export interface LegendPick extends ScaleFit {
  readonly label: string;
}

export const samePick = (a: LegendPick, b: LegendPick) =>
  a.label === b.label && a.shared === b.shared && Math.abs(a.scale - b.scale) < 0.001;

interface Room {
  iconSide: number;
  width: number;
  height: number;
}

/** Everything a fit reads from the page, read in one go so a pass over many
 *  keys lays the page out once. Null for a key with no box, as a hidden one, which a bank leaves out of its shared
 *  scale. A drawn key whose padding uses up its box has a room of 0. */
export function readRoom(kbd: HTMLElement): Room | null {
  const cs = getComputedStyle(kbd);
  const size = cssPx(cs.fontSize);
  // Client sizes already leave out the borders, the thicker bottom one included.
  const { clientWidth, clientHeight } = kbd;
  if (!size || (!clientWidth && !clientHeight)) return null;
  return {
    iconSide: size * (cssPx(cs.getPropertyValue('--key-legend-icon-scale')) || 1),
    width: Math.max(0, clientWidth - cssPx(cs.paddingLeft) - cssPx(cs.paddingRight)),
    height: Math.max(0, clientHeight - cssPx(cs.paddingTop) - cssPx(cs.paddingBottom)),
  };
}

/** Reads the natural size of each spelling in the stage's batched read phase. */
export function measureLegend(
  kbd: HTMLElement,
  probes: readonly HTMLElement[],
  { wrap, minScale, isIcon }: {
    wrap: boolean;
    minScale: number;
    isIcon: (label: string) => boolean;
  },
): LegendPick | null {
  const room = readRoom(kbd);
  if (!room || !probes.length) return null;
  const forms = probes.map((probe) => {
    const label = probe.dataset.legend!;
    const icon = isIcon(label);
    const width = icon ? room.iconSide : probe.offsetWidth;
    const height = icon ? room.iconSide : probe.offsetHeight;
    const lines = label.split('\n').length;
    const scale = Math.min(width ? room.width / width : Infinity, height ? room.height / height : Infinity);
    return { label, width, lines, scale };
  });
  const best = pickSpelling(forms, { wrap, minScale });
  return { label: best.label, shared: best.lines === 1, scale: best.scale };
}
