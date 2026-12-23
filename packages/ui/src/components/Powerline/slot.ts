import { createContext, useContext, useLayoutEffect, useRef } from 'react';
import { resolveEdge, type EdgeCap, type EdgePoint } from '../Badge/bases/edgeProfiles';
import { DEFAULT_POWERLINE_DEPTH } from '../Badge/bases/Powerline';
import { finiteOr } from '@weasel-js/registry';
import type { BadgeSize, BadgeVariant } from '../Badge/types';

/** What a {@link Powerline} row tells every segment in it. */
export interface PowerlineRow {
  /** The cap each segment reported for its end edge, by position. */
  caps: readonly (EdgeCap | undefined)[];
  startCap: EdgeCap;
  depth?: number;
  variant?: BadgeVariant;
  size?: BadgeSize;
  segmentClassName: string;
  /** Records a segment's end cap at `index`, or withdraws it with `undefined`. */
  report: (index: number, cap: EdgeCap | undefined) => void;
}

/** One child's place in a {@link Powerline}. */
export interface PowerlineSlot {
  index: number;
  row: PowerlineRow;
}

export const PowerlineSlotContext = createContext<PowerlineSlot | null>(null);

/** How a segment draws inside a {@link Powerline}: its two edge caps, and the row's defaults. */
export interface PowerlineSegmentShape {
  /** The start edge in the row’s reading direction. */
  leftEdge: EdgeCap;
  /** The end edge in the row’s reading direction. */
  rightEdge: EdgeCap;
  depth?: number;
  variant?: BadgeVariant;
  size?: BadgeSize;
  className: string;
}

/**
 * Reads this child's place in the nearest {@link Powerline} and reports its own
 * end cap there, so the next child can take it as its start edge. Null
 * outside a powerline. A `Badge` calls it; a custom segment can too.
 */
export function usePowerlineSegment(endCap: EdgeCap = 'flat'): PowerlineSegmentShape | null {
  const slot = useContext(PowerlineSlotContext);
  const index = slot?.index;
  const report = slot?.row.report;
  const depth = finiteOr(slot?.row.depth, DEFAULT_POWERLINE_DEPTH);
  const previous = useRef<{ depth: number; shape: EdgeCap | EdgePoint[] } | undefined>(undefined);
  useLayoutEffect(() => {
    if (report === undefined || index === undefined) return;
    return () => {
      previous.current = undefined;
      report(index, undefined);
    };
  }, [report, index]);
  useLayoutEffect(() => {
    if (report === undefined || index === undefined) return;
    const shape = typeof endCap === 'function' ? resolveEdge(endCap)(depth, 1) : endCap;
    const last = previous.current?.depth === depth ? previous.current.shape : undefined;
    if (shape === last || (Array.isArray(shape) && Array.isArray(last)
      && shape.every((point, i) => Object.is(point.x, last[i]?.x)))) return;
    previous.current = { depth, shape };
    report(index, endCap);
  });
  if (!slot) return null;
  const { row } = slot;
  return {
    leftEdge: slot.index === 0 ? row.startCap : (row.caps[slot.index - 1] ?? 'flat'),
    rightEdge: endCap,
    depth: row.depth,
    variant: row.variant,
    size: row.size,
    className: row.segmentClassName,
  };
}
