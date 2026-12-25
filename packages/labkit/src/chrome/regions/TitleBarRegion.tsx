import { formatShortcut } from '@weasel-js/gestures';
import { Button } from '@weasel-js/ui/components/Button';
import { Icon } from '@weasel-js/ui/components/Icon';
import type { MouseEvent, PointerEvent, ReactNode } from 'react';
import type { ToolbarItem, TrialChromeContext, TrialContribution } from '../types';
import { type DrawnEntry, drawnGroups, groupsOf, inRegion } from './groupsOf';

/** Which end of the title bar a `<TitleBarRegion>` lays out: `'lead'` renders
 *  the groups none of whose contributions set `end`, before the title;
 *  `'actions'` renders the rest, after everything else. */
export type TitleBarPlacement = 'lead' | 'actions';

/** Props for `<TitleBarRegion>`. */
export interface TitleBarRegionProps {
  contributions: readonly TrialContribution[];
  ctx: TrialChromeContext;
  /** Defaults to `'actions'`, where the built-ins live. */
  placement?: TitleBarPlacement;
}

function renderEntry(
  { contribution: c, rendered, body }: DrawnEntry<TrialContribution>,
  ctx: TrialChromeContext,
): ReactNode {
  if (rendered) return <span key={c.id}>{body}</span>;
  // Already this region's; the check narrows `item` to a title-bar command.
  if (c.region !== 'titlebar' || !c.item) return null;
  return <TitleBarButton key={c.id} item={c.item} ctx={ctx} />;
}

/** One title-bar command as the title bar draws it, for a `render` contribution that has to hold state of its own. */
export function TitleBarButton({ item, ctx }: { item: ToolbarItem; ctx: TrialChromeContext }) {
  const {
    icon,
    label,
    shortcut,
    disabled,
    disabledReason,
    danger,
    pressed,
    showLabel,
    onActivate,
  } = item;
  const glyph = <Icon name={icon} size={16} />;
  const keys = formatShortcut(shortcut);
  const common = {
    size: 'xs',
    variant: 'ghost',
    emphasis: 'low',
    grade: danger ? 'danger' : undefined,
    pressed,
    disabled,
    disabledReason,
    shortcut: keys,
    onClick: () => onActivate(ctx),
  } as const;
  return showLabel ? (
    <Button {...common} leadingIcon={glyph}>
      {label}
    </Button>
  ) : (
    <Button {...common} iconOnly aria-label={label} tooltip={keys ? undefined : label}>
      {glyph}
    </Button>
  );
}

// The bar behind these buttons is the tile's drag surface, so a press that lands on them must not also start a
// drag. Stopped here rather than on each button, since a button held for a reason drops its own press handlers.
const keepPress = {
  onPointerDown: (e: PointerEvent) => e.stopPropagation(),
  onMouseDown: (e: MouseEvent) => e.stopPropagation(),
};

/** Lays a trial's `titlebar` contributions out at one end of the bar; it draws no other region's. */
export function TitleBarRegion({ contributions, ctx, placement = 'actions' }: TitleBarRegionProps) {
  const wanted = placement === 'actions';
  // A contribution that draws nothing takes no cell: no gap among the controls, and no span stopping a drag.
  const mine = drawnGroups(groupsOf(inRegion(contributions, 'titlebar')), ctx)
    .filter((g) => g.end === wanted)
    .flatMap((g) => g.entries);
  if (mine.length === 0) return null;
  return (
    <span
      className={wanted ? 'lk-trial__titlebar-actions' : 'lk-trial__titlebar-lead'}
      {...keepPress}
    >
      {mine.map((c) => renderEntry(c, ctx))}
    </span>
  );
}
