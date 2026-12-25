import { getOwn, setOwn as setOwnKey } from '@weasel-js/registry';
import {
  type ReactNode,
  type RefCallback,
  useCallback,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { asNodeId, stripStrategy } from 'windease';
import { Panel, Provider, StrategyRegistryProvider, useLayoutForSelf, Zone } from 'windease/react';
import type {
  RegionContribution,
  SidebarSection,
  SidebarSlotContext,
  TrialChromeContext,
} from '../types';
import { isDocked } from './docked';
import { drawnGroups, groupsOf, inRegion } from './groupsOf';
import { useContentHeight } from './paneContent';
import { type StackState, seamOwnerOf, seamWrites } from './paneSeams';
import { Section, type SidebarRegionProps, sectionProps, undockButton } from './SidebarRegion';

const STRATEGIES = { strip: stripStrategy as never };
const CONFIG = { axis: 'y', resizable: true, fill: true };
/** How short a drag may make an open section. */
const FLOOR = 96;
const UNCAPPED = 1e6;
/** How far past its bar a seam drags a folded section before the section opens. */
const UNFOLD_SLOP = 4;
/** A section bar's height until one is on the page to measure. */
const BAR = 32;

/** What a pane's node id starts with, before its contribution's id. */
const PANE = 'lk-pane-';

/** A bar's height in layout pixels, which the strip lays out in: its offset height, which an ancestor's transform does
 *  not scale as it does the client rect. 0 where nothing lays out, as in jsdom. */
const layoutHeight = (el: Element) => Math.round((el as HTMLElement).offsetHeight || 0);

/**
 * The section bars' height, and the ref each bar takes. A bar is watched from the commit that mounts it to the one
 * that removes it: windease remounts panels on renders of its own, and an observer left on a removed bar reports
 * it shrinking to nothing, which Chrome raises as a ResizeObserver loop error.
 */
function useBarHeight(): [number, RefCallback<HTMLDivElement>] {
  const [bar, setBar] = useState(BAR);
  const [observer] = useState(() =>
    typeof ResizeObserver === 'undefined'
      ? null
      : new ResizeObserver((entries) => {
          const target = entries.at(-1)?.target;
          const h = target ? layoutHeight(target) : 0;
          if (h) setBar(h);
        }),
  );
  const ref = useCallback(
    (el: HTMLDivElement | null) => {
      if (!el) return;
      const h = layoutHeight(el);
      if (h) setBar(h);
      observer?.observe(el);
      return () => observer?.unobserve(el);
    },
    [observer],
  );
  return [bar, ref];
}

const sectionScroller = (root: HTMLElement) =>
  root.querySelector<HTMLElement>(':scope > .lk-sidebar-section__body');
const freeScroller = (root: HTMLElement) => root;

/** One contribution as a pane of the stack. */
function Pane<TCtx extends SidebarSlotContext>({
  contribution: c,
  body,
  ctx,
  order,
  bar,
  barRef,
  collapsed,
  fills,
  sizesByContent,
  height,
  rendered,
  onProposal,
}: {
  contribution: RegionContribution<TCtx>;
  /** What its `render` drew, for a contribution that draws itself. */
  body: ReactNode;
  ctx: TCtx;
  order: number;
  bar: number;
  barRef: RefCallback<HTMLDivElement>;
  collapsed: boolean;
  /** Takes the height the other panes leave, whatever a seam last gave it. */
  fills: boolean;
  /** Starts at its content height until a seam sizes it, beside a section that declares fill. */
  sizesByContent: boolean;
  height: number | undefined;
  /** Where the pane records the height it is laid out at, for the stack's seam handler to read. */
  rendered: Map<string, number>;
  /** The stack's one seam handler: the strip's proposed height for this pane, and the affordance that proposed it. */
  onProposal: (id: string, height: number, affordanceId: string) => void;
}) {
  const id = asNodeId(`${PANE}${c.id}`);
  const [root, setRoot] = useState<HTMLElement | null>(null);
  const titled = !c.render && c.item !== undefined;
  const content = useContentHeight(
    root,
    titled ? sectionScroller : freeScroller,
    sizesByContent && !collapsed && !fills && height === undefined,
  );
  const h = collapsed
    ? bar
    : fills
      ? undefined
      : height !== undefined
        ? Math.max(FLOOR, height)
        : content !== undefined
          ? Math.max(FLOOR, content)
          : undefined;
  // Held steady between renders: the preset reconciles a new object into the store.
  const placement = useMemo(() => ({ size: h === undefined ? {} : { h } }), [h]);
  // A folded pane may grow, so a seam beside it can drag it open; its placement holds it at its bar until then.
  const hints = useMemo(
    () => ({ minSize: { w: 0, h: collapsed ? bar : FLOOR }, maxSize: { w: 0, h: UNCAPPED } }),
    [collapsed, bar],
  );
  const laidOut = useLayoutForSelf(id)?.h;
  useLayoutEffect(() => {
    if (laidOut === undefined) rendered.delete(c.id);
    else rendered.set(c.id, laidOut);
  }, [rendered, c.id, laidOut]);
  const item = c.item as SidebarSection | undefined;
  // Names the pane, and through it the seam under it.
  const meta = useMemo(() => ({ title: item?.title }), [item?.title]);
  const propose = (next: Readonly<Record<string, unknown>>, change: { affordanceId: string }) => {
    const proposed = (next.size as { h?: number } | undefined)?.h;
    if (typeof proposed === 'number') onProposal(c.id, proposed, change.affordanceId);
  };
  // The section's own box, measured for its content height through the bar it holds.
  const sectionRef = useCallback(
    (el: HTMLDivElement | null) => {
      setRoot(el?.parentElement ?? null);
      return barRef(el);
    },
    [barRef],
  );
  if (!titled || !item) {
    return (
      <Panel id={id} order={order} placement={placement} hints={hints} onPlacementChange={propose}>
        <div ref={setRoot} className="lk-sidebar-panes__free">
          {body}
        </div>
      </Panel>
    );
  }
  return (
    <Panel
      id={id}
      order={order}
      meta={meta}
      placement={placement}
      hints={hints}
      onPlacementChange={propose}
    >
      <Section
        barRef={sectionRef}
        {...sectionProps(item)}
        collapsed={collapsed}
        onCollapsedChange={(next) => ctx.setSectionCollapsed(c.id, next)}
        trailing={undockButton(ctx, c.id, item)}
      >
        {item.body}
      </Section>
    </Panel>
  );
}

/** Props for `<SidebarPanes>`. */
export interface SidebarPanesProps<TCtx extends SidebarSlotContext = TrialChromeContext>
  extends SidebarRegionProps<TCtx> {
  /** The height in pixels a seam has given each section, by contribution id. Omit it and the stack keeps the heights
   *  itself, still reporting each through `onHeightChange`. */
  heights?: Readonly<Record<string, number>>;
  /** Fires through a seam's drag with each section it moved and that section's new height. Two sections can report
   *  before the next render, so the owner merges each into its latest value rather than into `heights`, as
   *  `setHeights((prev) => ({ ...prev, [id]: height }))` does. */
  onHeightChange?: (id: string, height: number) => void;
  /**
   * Fixed extent. Omit in an app — the stack measures its own box. Supply it
   * where nothing measures, notably jsdom, or every pane lays out at zero.
   */
  viewport?: { w: number; h: number };
}

const NO_HEIGHTS: Readonly<Record<string, number>> = {};

/**
 * Lays a region's sections out as a stack of panes that share the height of the
 * pane holding them, with a draggable seam between each two. A section's bar
 * stays put and its body scrolls under it; a folded section is as tall as its
 * bar. The first open section that fills, else the last open one, takes whatever height the others leave. Beside a
 * section that declares fill, a section no seam has sized starts at its content height.
 */
export function SidebarPanes<TCtx extends SidebarSlotContext = TrialChromeContext>({
  contributions,
  ctx,
  region = 'sidebar',
  heights: held,
  onHeightChange,
  viewport,
}: SidebarPanesProps<TCtx>) {
  // Measured as it changes: a density switch resizes the bars without rendering this.
  const [bar, barRef] = useBarHeight();
  // The heights the stack keeps where its owner keeps none.
  const [own, setOwn] = useState(NO_HEIGHTS);
  const heights = held ?? own;
  const [rendered] = useState(() => new Map<string, number>());
  // One seam movement reaches every pane it changed, one call each and before any render: each call merges into what
  // the movement has written so far, and a render of new heights starts the next movement afresh.
  const movement = useRef<{
    base: Readonly<Record<string, number>>;
    heights: Record<string, number>;
  } | null>(null);

  const drawn = drawnGroups(groupsOf(inRegion(contributions, region)), ctx)
    .flatMap((g) => g.entries)
    .filter((e) => isDocked(e.contribution, ctx.undockedPanels));
  const shown = drawn.map((e) => e.contribution);
  if (shown.length === 0) return null;
  const folded = (c: RegionContribution<TCtx>) =>
    !c.render &&
    (getOwn(ctx.collapsedSections, c.id) ?? (c.item as SidebarSection).defaultCollapsed ?? false);
  const open = shown.filter((c) => !c.render && !folded(c));
  const declared = open.find((c) => (c.item as SidebarSection).fill);
  const filler = (declared ?? open.at(-1))?.id;
  const stack: StackState = {
    panes: shown.map((c) => ({ id: c.id, folded: folded(c) })),
    filler,
    rendered: (id) => rendered.get(id),
    bar,
    floor: FLOOR,
    slop: UNFOLD_SLOP,
  };

  const onProposal = (id: string, proposed: number, affordanceId: string) => {
    const writes = seamWrites(stack, id, proposed, seamOwnerOf(affordanceId, PANE));
    const prior = movement.current?.base === heights ? movement.current.heights : heights;
    const next = { ...prior };
    const changed: [string, number][] = [];
    for (const [key, h] of writes.heights) {
      if (getOwn(next, key) === h) continue;
      setOwnKey(next, key, h);
      changed.push([key, h]);
    }
    movement.current = { base: heights, heights: next };
    for (const key of writes.unfold) ctx.setSectionCollapsed(key, false);
    if (changed.length === 0) return;
    if (held === undefined) setOwn(next);
    for (const [key, h] of changed) onHeightChange?.(key, h);
  };

  return (
    <div className="lk-sidebar-panes">
      <Provider>
        <StrategyRegistryProvider strategies={STRATEGIES}>
          <Zone
            id={asNodeId(`lk-panes-${region}`)}
            strategyId="strip"
            config={CONFIG}
            className="lk-sidebar-panes__zone windease-zone"
            affordances
            viewport={viewport}
          >
            {shown.map((c, order) => (
              <Pane
                key={c.id}
                contribution={c}
                body={drawn[order]?.body}
                ctx={ctx}
                order={order}
                bar={bar}
                barRef={barRef}
                collapsed={folded(c)}
                fills={c.id === filler}
                sizesByContent={declared !== undefined}
                height={getOwn(heights, c.id)}
                rendered={rendered}
                onProposal={onProposal}
              />
            ))}
          </Zone>
        </StrategyRegistryProvider>
      </Provider>
    </div>
  );
}
