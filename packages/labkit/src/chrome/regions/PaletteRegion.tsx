import { ToolRail, type ToolRailItem } from '@weasel-js/ui/components/ToolRail';
import type { RailItem, RegionContribution, ToolSlotContext, TrialChromeContext } from '../types';
import { drawnGroups, groupsOf, inRegion } from './groupsOf';

/** Props for `<PaletteRegion>`. */
export interface PaletteRegionProps<TCtx extends ToolSlotContext = TrialChromeContext> {
  contributions: readonly RegionContribution<NoInfer<TCtx>>[];
  ctx: TCtx;
  /** Which region's items to lay out. The lab's rail names the same box
   *  `palette` too, so this only moves for a chrome that does not. */
  region?: string;
}

/** A rail of tools and commands: a trial's, or the lab's. Selection lives in
 *  whichever tool slot the context carries; this region only reflects it. A
 *  command presses, and latches only while it is `pressed`. */
export function PaletteRegion<TCtx extends ToolSlotContext = TrialChromeContext>({
  contributions,
  ctx,
  region = 'palette',
}: PaletteRegionProps<TCtx>) {
  const drawn = drawnGroups(groupsOf(inRegion(contributions, region)), ctx).flatMap(
    (g) => g.entries,
  );
  if (drawn.length === 0) return null;
  const items = drawn.map(({ contribution: c, rendered, body }): ToolRailItem => {
    if (rendered) return { id: c.id, group: c.group, render: () => body };
    const item = c.item as RailItem<TCtx>;
    const command = 'onActivate' in item ? item : null;
    return {
      id: c.id,
      group: c.group,
      icon: item.icon,
      label: item.label,
      shortcut: item.shortcut,
      disabled: item.disabled,
      disabledReason: item.disabledReason,
      active: command ? command.pressed === true : ctx.activeToolId === c.id,
      onPress: command ? () => command.onActivate(ctx) : () => ctx.setActiveTool(c.id),
    };
  });
  return <ToolRail items={items} className="lk-palette-region" iconSize={16} />;
}
