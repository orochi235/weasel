import { Bar } from '@weasel-js/ui/components/Bar';
import { Fragment, type ReactNode } from 'react';
import type { RegionContribution, StatusReadout, TrialChromeContext } from '../types';
import { type DrawnEntry, drawnGroups, groupsOf, inRegion } from './groupsOf';

/** Props for `<StatusRegion>`. */
export interface StatusRegionProps<TCtx = TrialChromeContext> {
  contributions: readonly RegionContribution<NoInfer<TCtx>>[];
  ctx: TCtx;
  /** Which region's readouts to lay out: a trial's `status`, or the lab's `footer`. Only these hold readouts. */
  region?: 'status' | 'footer';
  className?: string;
}

/** Lays a bar's readouts out, grouped by their `group`. Groups marked `end`
 *  sit past one spacer at the far end. */
export function StatusRegion<TCtx = TrialChromeContext>({
  contributions,
  ctx,
  region = 'status',
  className,
}: StatusRegionProps<TCtx>) {
  // A render that draws nothing leaves no cell, so the spacer goes before the first end readout that drew one.
  const cells = drawnGroups(groupsOf(inRegion(contributions, region)), ctx).flatMap((g) =>
    g.entries.map((e) => ({ id: e.contribution.id, end: g.end, ...cellOf(e) })),
  );
  if (cells.length === 0) return null;
  const firstEnd = cells.find((c) => c.end);
  return (
    <Bar framed="status" divided className={className}>
      {cells.map((c) => (
        <Fragment key={c.id}>
          {c === firstEnd && <Bar.Spacer />}
          <Bar.Readout title={c.title}>{c.body}</Bar.Readout>
        </Fragment>
      ))}
    </Bar>
  );
}

/** What one drawn readout shows: its `render`'s body, or its item's text. */
function cellOf<TCtx>(e: DrawnEntry<RegionContribution<TCtx>>): {
  body: ReactNode;
  title?: string;
} {
  if (e.rendered) return { body: e.body };
  const item = e.contribution.item as StatusReadout;
  return { body: item.text, title: item.title };
}
