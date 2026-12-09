import { formatShortcut } from '@weasel-js/gestures';
import { ActionButton } from '@weasel-js/ui/components/ActionButton';
import { Bar } from '@weasel-js/ui/components/Bar';
import { Icon } from '@weasel-js/ui/components/Icon';
import { MenuButton } from '@weasel-js/ui/components/MenuButton';
import type { ReactNode } from 'react';
import type {
  RegionContribution,
  ToolbarEntry,
  ToolbarMenuItem,
  TrialChromeContext,
} from '../types';
import { groupsOf, inRegion } from './groupsOf';

/** Props for `<ToolbarRegion>`. */
export interface ToolbarRegionProps<TCtx = TrialChromeContext> {
  contributions: readonly RegionContribution<NoInfer<TCtx>>[];
  ctx: TCtx;
  /** Which region's items to lay out; the lab's action bar is `header`. */
  region?: string;
  /** The bar's accessible name. */
  label?: string;
}

function renderMenu<TCtx>(id: string, item: ToolbarMenuItem<TCtx>, ctx: TCtx): ReactNode {
  const { icon, label, showLabel, shortcut, disabled, disabledReason, entries } = item;
  const glyph = icon === undefined ? null : <Icon name={icon} size={16} />;
  const iconOnly = glyph !== null && !showLabel;
  const keys = formatShortcut(shortcut);
  return (
    <MenuButton
      key={id}
      aria-label={label}
      tooltip={iconOnly && !keys ? label : undefined}
      label={
        iconOnly ? (
          glyph
        ) : (
          <>
            {glyph}
            {label}
          </>
        )
      }
      shortcut={keys}
      disabled={disabled}
      disabledReason={disabledReason}
      entries={typeof entries === 'function' ? () => entries(ctx) : entries}
    />
  );
}

function renderEntry<TCtx>(c: RegionContribution<TCtx>, ctx: TCtx): ReactNode {
  if (c.render) return <span key={c.id}>{c.render(ctx)}</span>;
  if (!c.item) return null;
  const item = c.item as ToolbarEntry<TCtx>;
  if (item.kind === 'menu') return renderMenu(c.id, item, ctx);
  const {
    icon,
    label,
    shortcut,
    disabled,
    disabledReason,
    danger,
    showLabel,
    pressed,
    onActivate,
  } = item;
  return (
    <ActionButton
      key={c.id}
      icon={<Icon name={icon} size={16} />}
      label={label}
      labeled={showLabel}
      grade={danger ? 'danger' : undefined}
      disabled={disabled}
      disabledReason={disabledReason}
      active={pressed}
      shortcut={formatShortcut(shortcut)}
      onPress={() => onActivate(ctx)}
    />
  );
}

/** Lays a bar's contributions out, grouped by their `group`. Groups marked `end` sit past one spacer at the far end. */
export function ToolbarRegion<TCtx = TrialChromeContext>({
  contributions,
  ctx,
  region = 'toolbar',
  label = 'Trial actions',
}: ToolbarRegionProps<TCtx>) {
  const mine = inRegion(contributions, region);
  if (mine.length === 0) return null;
  const groups = groupsOf(mine);
  // One spacer before the end groups, so they sit together at the far end rather than spread across the bar.
  const firstEnd = groups.find((g) => g.end);
  // A trial's bar is a compact strip of its own; the lab's sits in the shell header, which draws the strip.
  const strip = region !== 'header';
  return (
    <Bar label={label} roving size={strip ? 'sm' : undefined} framed={strip ? 'band' : undefined}>
      {groups.map((g) => (
        <Bar.Group key={g.id} end={g === firstEnd} aria-label={g.named ? g.key : undefined}>
          {g.entries.map((c) => renderEntry(c, ctx))}
        </Bar.Group>
      ))}
    </Bar>
  );
}
