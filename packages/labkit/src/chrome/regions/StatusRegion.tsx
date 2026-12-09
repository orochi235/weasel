import { Bar } from '@weasel-js/ui/components/Bar';
import { Fragment, type ReactNode } from 'react';
import type { RegionContribution, StatusReadout, TrialChromeContext } from '../types';
import { groupsOf, inRegion } from './groupsOf';

/** Props for `<StatusRegion>`. */
export interface StatusRegionProps<TCtx = TrialChromeContext> {
  contributions: readonly RegionContribution<NoInfer<TCtx>>[];
  ctx: TCtx;
  /** Which region's readouts to lay out; the lab's footer is `footer`. */
  region?: string;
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
  // A render that returns nothing leaves no cell, so the spacer goes before the first end readout that drew one.
  const cells = groupsOf(inRegion(contributions, region)).flatMap((g) =>
    g.entries.flatMap((c) => {
      const cell = cellOf(c, ctx);
      return cell ? [{ id: c.id, end: g.end, ...cell }] : [];
    }),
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

/** What one readout draws, or null where it draws nothing: a `render` returning null, or no item. */
function cellOf<TCtx>(
  c: RegionContribution<TCtx>,
  ctx: TCtx,
): { body: ReactNode; title?: string } | null {
  if (c.render) {
    const body = c.render(ctx);
    return body == null || body === false ? null : { body };
  }
  if (!c.item) return null;
  const item = c.item as StatusReadout;
  return { body: item.text, title: item.title };
}
