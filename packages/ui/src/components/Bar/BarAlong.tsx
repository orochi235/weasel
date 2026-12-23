import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactElement } from 'react';
import type { TrackShape } from '@weasel-js/geom';
import { screenDirection } from '../Along/rowRun';
import { useRowRun } from '../Along/useRowRun';
import type { RunAlign } from '../Along/alongContext';
import { RunScope } from '../Run';
import { useItemLengths, useRunGap } from '../Along/useItemLengths';
import { RUN_SLACK, RunBand, RunEnds, useRunRow } from '../Along/useRunRow';
import { positionAt } from '../Along/useRunScroll';
import { sideAtRun } from './barSide';
import { barLead, drawBarItem, inBarMenu, splitBarItems, type LineItem } from './barItems';
import { barRoot, type BarLineProps } from './BarLine';
import { useRovingTabIndex } from '../../useRovingTabIndex';
import { BarOverflow } from './BarOverflow';
import { BAR_ITEM, BAR_LEAD, BAR_MORE, fitting } from './useBarOverflow';
import { BAR_ROOT } from './barOrder';
import { useBarReorder } from './useBarReorder';
import { useBarReorderKeys } from './useBarReorderKeys';
import { useBarLead } from './barLeadHandle';
import { DockBarContext } from '../ToolbarDock/dockContext';
import { FitScope, useFitScope } from '../FitLabel/FitLabel';
import b from './Bar.module.css';
import f from './barFrames.module.css';
import s from './BarAlong.module.css';

/** Props for {@link BarAlong}: a bar's, with the shape it lies along settled. */
export interface BarAlongProps extends BarLineProps {
  shape: TrackShape;
  align: RunAlign;
}

/** The key a child of a curved bar lies on its run under: its item key, else `BAR_MORE` or `BAR_LEAD`. */
const barKeyOf = (child: Element): string | null =>
  child.getAttribute(BAR_ITEM) ?? (child.hasAttribute(BAR_MORE) ? BAR_MORE : child.hasAttribute(BAR_LEAD) ? BAR_LEAD : null);

/**
 * A bar whose items lie along a curved track shape, each centered on its spot and tipped to it, from the shape's own
 * start (its end under `rtl`) and standing upright. Every leaf but an action opens from a button. In `'menu'` mode what does not fit along the
 * run opens from the More button at its far end, and a run the More button and the lead alone overfill sits
 * centered; in `'scroll'` mode the run scrolls along itself.
 */
export function BarAlong(props: BarAlongProps): ReactElement {
  const { items, rootAttrs, label, className, shape, align } = props;
  const { overflow = 'scroll', overflowLabel = 'More' } = props;
  const menu = overflow === 'menu';
  const rootRef = useRef<HTMLDivElement>(null);
  const run = useRowRun(rootRef, shape);
  const leading = useBarLead(barLead(props));
  const lengths = useItemLengths(rootRef, drawnKeys(items, leading != null, menu), barKeyOf);
  const gap = useRunGap(rootRef);

  const leadLength = leading != null ? (lengths.get(BAR_LEAD) ?? 0) : 0;
  const room = { size: run.length + RUN_SLACK - (leadLength ? leadLength + gap : 0), gap };
  const kept = menu ? Math.min(items.length, fitting(items.map((item) => item.key), lengths, lengths.get(BAR_MORE) ?? 0, room)) : items.length;
  const { line, rest } = splitBarItems(items, kept);
  // Measuring an item it has never seen draws every item; a bar that had folded some keeps its More button meanwhile,
  // so a menu open from it stays open.
  const unknown = menu && items.some((item) => !lengths.has(item.key));
  const [folded, setFolded] = useState(false);
  useLayoutEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- follows what the last measured layout folded
    if (!unknown) setFolded(rest.length > 0);
  }, [unknown, rest.length]);
  const more = rest.length > 0 || (unknown && folded);

  const order = [...(leading != null ? [BAR_LEAD] : []), ...line.map((item) => item.key), ...(more ? [BAR_MORE] : [])];
  const along = useRunRow({ root: rootRef, keyOf: barKeyOf, keys: order, run, lengths: order.map((key) => lengths.get(key) ?? 0), gap, align, overflow: menu ? 'center' : 'scroll', modReorders: props.onReorder !== undefined,
    // A press on a dock's handle moves the bar, so it does not also scroll the run.
    ownsPress: (target) => leading?.handle === true && target.closest(`[${BAR_LEAD}]`) !== null });
  const place = (i: number) => {
    const spot = along.place(i);
    return { ...spot, className: `${s.item} ${spot.className}`, side: sideAtRun(run, spot.at) };
  };
  const first = leading != null ? 1 : 0;
  useBarReorder({ root: rootRef, order: props.order, onReorder: props.onReorder, keysOf: props.keysOf, measure: (el, p, about) => positionAt(along.band.current ?? el, run, p, about) });
  const keys = useBarReorderKeys({ root: rootRef, order: props.order, onReorder: props.onReorder, keysOf: props.keysOf, vertical: false, dir: () => screenDirection(run, along.band.current) });
  const rove = useRovingTabIndex<HTMLDivElement>({ orientation: 'horizontal', itemSelector: props.rovingItems });
  const roveRef = rove.rootRef;
  const { role, status } = barRoot(props);
  const Root = status ? 'footer' : 'div';
  const dropped = [props.framed !== undefined && props.framed !== false && 'framed', props.wrap && 'wrap'].filter(Boolean).join(' and ');
  useEffect(() => {
    if (dropped) console.warn(`weasel: a Bar along a curve draws no strip and runs on one line, so its ${dropped} does nothing there.`);
  }, [dropped]);
  // Its items lie along the run, not in its box, so the run is what they overflow.
  const runLength = run.length;
  const overflows = useCallback((el: HTMLElement) => drawnLength(el, gap) > runLength + RUN_SLACK, [gap, runLength]);
  const fit = useFitScope(rootRef, { overflows });

  const runItems = (
    <>
      {leading != null && <span className={`${b.lead} ${place(0).className}`} {...leading.attrs} style={place(0).style} data-clipped={place(0).clipped}>{leading.content}</span>}
      {line.map((item, i) => drawBarItem(item, false, place(first + i)))}
      {more && (
        <span className={`${b.cell} ${place(order.length - 1).className}`} {...{ [BAR_MORE]: '' }} style={place(order.length - 1).style}>
          <BarOverflow label={overflowLabel} side={place(order.length - 1).side}>{rest.map((item) => drawBarItem(inBarMenu(item), true))}</BarOverflow>
        </span>
      )}
    </>
  );

  return (
    <Root
      {...rootAttrs}
      {...along.rootProps}
      onKeyDownCapture={keys.onKeyDownCapture}
      onKeyDown={props.roving ? (e) => rove.onKeyDown(e, screenDirection(run, along.band.current)) : undefined}
      ref={(el: HTMLElement | null) => {
        rootRef.current = el as HTMLDivElement | null;
        roveRef.current = props.roving ? (el as HTMLDivElement | null) : null;
      }}
      className={[s.root, props.sm && f.sm, className].filter(Boolean).join(' ')}
      {...{ [BAR_ROOT]: props.onReorder && '' }}
      data-shape={shape.kind}
      data-overflow={menu ? 'menu' : undefined}
      role={role}
      aria-label={label}
    >
      <RunBand row={along} run={run} />
      {props.onReorder && <span aria-live="polite" aria-atomic="true" data-bar-announce="" className={b.status}>{keys.announcement}</span>}
      <DockBarContext.Provider value={null}>
        <RunScope fresh>{props.fit ? <FitScope value={fit}>{runItems}</FitScope> : runItems}</RunScope>
      </DockBarContext.Provider>
      <RunEnds row={along} run={run} />
    </Root>
  );
}

/** The keys of what the bar holds, so its lengths are watched again when that set changes: its More button among them. */
function drawnKeys(items: readonly LineItem[], lead: boolean, menu: boolean): string[] {
  return [...(lead ? [BAR_LEAD] : []), ...items.map((item) => item.key), ...(menu ? [BAR_MORE] : [])];
}

/** The length a curved bar's items take laid end to end `gap` apart, read from what is drawn now. */
function drawnLength(root: HTMLElement, gap: number): number {
  const lengths = Array.from(root.children, (child) => (barKeyOf(child) !== null && child instanceof HTMLElement ? child.offsetWidth : null))
    .filter((length) => length !== null);
  return lengths.reduce((sum, length) => sum + length, 0) + gap * Math.max(0, lengths.length - 1);
}
