import { getOwn } from '@weasel-js/registry';
import type { AppearanceProps } from '@weasel-js/ui/appearance';
import { SidebarPanel } from '@weasel-js/ui/components/SidebarPanel';
import { type ReactNode, type Ref, useContext, useLayoutEffect, useRef } from 'react';
import type {
  RegionContribution,
  SidebarSection,
  SidebarSlotContext,
  TrialChromeContext,
} from '../types';
import { canUndock, isDocked } from './docked';
import { DockFocusContext } from './dockFocus';
import { drawnGroups, groupsOf, inRegion } from './groupsOf';

/** Props for `<SidebarRegion>`. */
export interface SidebarRegionProps<TCtx extends SidebarSlotContext = TrialChromeContext> {
  contributions: readonly RegionContribution<NoInfer<TCtx>>[];
  ctx: TCtx;
  /** Which region's sections to lay out: a trial's or the lab's `sidebar`, or the lab's `aside`. Only these hold
   *  sections. */
  region?: 'sidebar' | 'aside';
}

/** A section's undock or dock control, for the trailing edge of its bar. */
export function DockButton({
  title,
  dock,
  sectionId,
  onPress,
}: {
  title: string;
  dock: boolean;
  /** The section's contribution id, which hands focus to its control on the other side of the move. */
  sectionId?: string;
  onPress: () => void;
}) {
  const label = `${dock ? 'Dock' : 'Undock'} ${title}`;
  const handoff = useContext(DockFocusContext);
  const button = useRef<HTMLButtonElement | null>(null);
  useLayoutEffect(() => {
    if (handoff && sectionId !== undefined && button.current)
      handoff.claim(sectionId, dock ? 'dock' : 'undock', button.current);
  }, [handoff, sectionId, dock]);
  return (
    <button
      ref={button}
      type="button"
      className="lk-sidebar-section__dock"
      aria-label={label}
      title={label}
      onClick={() => {
        if (sectionId !== undefined) handoff?.moved(sectionId, dock ? 'undock' : 'dock');
        onPress();
      }}
    >
      {dock ? '⇤' : '⧉'}
    </button>
  );
}

/** One titled section: its bar, and its body while it is open. Given no
 *  `onCollapsedChange`, it does not fold. */
export function Section({
  title,
  collapsed = false,
  onCollapsedChange,
  trailing,
  actions,
  fill,
  children,
  barRef,
  ...appearance
}: AppearanceProps & {
  title: string;
  barRef?: Ref<HTMLDivElement>;
  actions?: ReactNode;
  trailing?: ReactNode;
  fill?: boolean;
  collapsed?: boolean;
  onCollapsedChange?: (collapsed: boolean) => void;
  children: ReactNode;
}) {
  return (
    <SidebarPanel
      {...appearance}
      className="lk-sidebar-section"
      headerClassName="lk-sidebar-section__bar"
      titleClassName="lk-sidebar-section__head"
      bodyClassName="lk-sidebar-section__body"
      headerRef={barRef}
      // Held to one line, as the bar is held to one height; the tooltip reads a title the ellipsis cuts.
      title={
        <span className="lk-sidebar-section__title" title={title}>
          {title}
        </span>
      }
      collapsible={onCollapsedChange !== undefined}
      collapsed={collapsed}
      onCollapsedChange={onCollapsedChange}
      actions={actions && !collapsed ? actions : undefined}
      trailing={trailing}
      fill={fill}
    >
      {children}
    </SidebarPanel>
  );
}

/** The props a {@link Section} takes from a sidebar section, docked or torn out. */
export function sectionProps(item: SidebarSection) {
  return {
    title: item.title,
    stance: item.stance,
    grade: item.grade,
    emphasis: item.emphasis,
    tint: item.tint,
    actions: item.actions,
    fill: item.fill,
  };
}

/** A docked section's undock control, or nothing where the context offers no tear-out. */
export function undockButton(ctx: SidebarSlotContext, id: string, item: SidebarSection): ReactNode {
  const { undockPanel } = ctx;
  if (!undockPanel || !canUndock({ id, item })) return undefined;
  return (
    <DockButton
      title={item.title}
      dock={false}
      sectionId={id}
      onPress={() => undockPanel(id, item.undockAs ?? 'tile')}
    />
  );
}

/** Lays `sidebar` contributions out as titled, collapsible sections — a
 *  trial's, or the lab's. A section the trial has torn out is not rendered
 *  here — `Trial` portals its body into the workspace instead. A context with
 *  no `undockPanel` offers no tear-out. */
export function SidebarRegion<TCtx extends SidebarSlotContext = TrialChromeContext>({
  contributions,
  ctx,
  region = 'sidebar',
}: SidebarRegionProps<TCtx>) {
  const mine = drawnGroups(groupsOf(inRegion(contributions, region)), ctx)
    .flatMap((g) => g.entries)
    .filter((e) => isDocked(e.contribution, ctx.undockedPanels));
  if (mine.length === 0) return null;
  return (
    <>
      {mine.map(({ contribution: c, rendered, body }) => {
        if (rendered) return <div key={c.id}>{body}</div>;
        const item = c.item as SidebarSection;
        return (
          <Section
            key={c.id}
            {...sectionProps(item)}
            collapsed={getOwn(ctx.collapsedSections, c.id) ?? item.defaultCollapsed ?? false}
            onCollapsedChange={(next) => ctx.setSectionCollapsed(c.id, next)}
            trailing={undockButton(ctx, c.id, item)}
          >
            {item.body}
          </Section>
        );
      })}
    </>
  );
}
