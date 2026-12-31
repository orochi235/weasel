import { BarFoldFocus } from './fold/BarFoldFocus';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactElement } from 'react';
import { runLength, type TrackShape } from '@weasel-js/geom';
import { screenDirection } from '../Along/rowRun';
import { useRowRun } from '../Along/useRowRun';
import type { RunAlign } from '../Along/alongContext';
import { RunScope } from '../Run';
import { useItemLengths, useRunGap } from '../Along/useItemLengths';
import { layoutWidth } from '../Along/layoutWidth';
import { hasLayoutBox } from '../Slider/useBoxes';
import { RunBand, RunEnds, runRoom, useRunRow } from '../Along/useRunRow';
import { positionAt } from '../Along/useRunScroll';
import { useRunSides } from './fold/useRunSides';
import { barKey, barLead, drawBarItem, type LineItem } from './line/barItems';
import { barRoot, type BarLineProps } from './line/BarLine';
import { useRovingTabIndex } from '../../useRovingTabIndex';
import { BarLane, BarOverflow } from './fold/BarOverflow';
import { BAR_ITEM, BAR_LANE, BAR_LEAD, BAR_MORE, foldMoved } from './reorder/barMarks';
import { useBarFold } from './fold/useBarFold';
import { useBarCells } from './fold/useBarCells';
import { closesMenu } from './menus/closesMenu';
import { BAR_ROOT } from './reorder/barOrder';
import { useBarReorder } from './reorder/useBarReorder';
import { useBarReorderKeys } from './reorder/useBarReorderKeys';
import { useBarLead } from './line/barLeadHandle';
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

const NO_ITEMS: readonly LineItem[] = [];

const LEAD_KEY = barKey('lead');
const MORE_KEY = barKey('more');

/** The key a child of a curved bar lies on its run under: its item key, else `BAR_MORE` or `BAR_LEAD`. */
const barKeyOf = (child: Element): string | null =>
  child.getAttribute(BAR_ITEM) ?? (child.hasAttribute(BAR_MORE) ? MORE_KEY : child.hasAttribute(BAR_LEAD) ? LEAD_KEY : null);

/** Everything of a curved bar's with a length to read: its children, and the items off its line, in its lane. */
const measuredOf = (root: HTMLElement): Iterable<Element> => [...root.children, ...root.querySelectorAll(`:scope > [${BAR_LANE}] > *`)];

/**
 * A bar whose items lie along a curved track shape, each centered on its spot and tipped to it, from the shape's own
 * start (its end under `rtl`) and standing upright. Each item draws as it would on a straight bar, a field on the run
 * itself. In `'menu'` mode what does not fit along the run opens from the More button at its far end, and a run the
 * More button and the lead alone overfill sits centered; in `'scroll'` mode the run scrolls along itself.
 */
export function BarAlong(props: BarAlongProps): ReactElement {
  const { items, rootAttrs, label, className, shape, align } = props;
  const { overflow = 'scroll', overflowLabel = 'More' } = props;
  const menu = overflow === 'menu';
  const rootRef = useRef<HTMLDivElement>(null);
  const run = useRowRun(rootRef, shape);
  const leading = useBarLead(barLead(props));
  const lengths = useItemLengths(rootRef, drawnKeys(items, leading != null, menu), barKeyOf, measuredOf);
  const gap = useRunGap(rootRef);

  // Its items lie along the run, not in its box, so the run is what they overflow. With a menu, labels shorten first and
  // cells fold after: the scope steps on every item, those folded included, and the fold waits for its last step.
  const fits = runRoom(run, gap);
  const fitsMenu = props.fit === true && menu;
  const keysKey = items.map((item) => item.key).join('\u0000');
  const known = useRef(lengths);
  useLayoutEffect(() => {
    known.current = lengths;
  });
  const overflows = useCallback(
    (el: HTMLElement) => (fitsMenu ? everyLength(el, keysKey === '' ? [] : keysKey.split('\u0000'), gap, known.current) : drawnLength(el, gap)) > fits,
    [gap, fits, fitsMenu, keysKey],
  );
  const moves = useCallback((record: MutationRecord) => foldMoved(record, rootRef.current), []);
  const menuState = useState(false);
  const fit = useFitScope(rootRef, fitsMenu ? { overflows, moves, still: menuState[0] } : { overflows });

  const leadLength = leading != null ? (lengths.get(LEAD_KEY) ?? 0) : 0;
  const room = { size: fits - (leadLength ? leadLength + gap : 0), gap };
  const fold = useBarFold(items, { on: menu, step: props.fit ? fit.step : 0, hold: fitsMenu && fit.last === false, menu: menuState }, { sizes: lengths, more: lengths.get(MORE_KEY) ?? 0, room });
  const { line, rest } = fold;
  const cells = useBarCells(menu ? items : NO_ITEMS);
  const more = rest.length > 0;

  const order = [...(leading != null ? [LEAD_KEY] : []), ...line.map((item) => item.key), ...(more ? [MORE_KEY] : [])];
  const spacerKeys = new Set(line.filter((item) => item.spacer).map((item) => item.key));
  const measured = order.map((key) => spacerKeys.has(key) ? 0 : (lengths.get(key) ?? 0));
  const space = spacerKeys.size === 0 ? 0
    : Math.max(0, run.length - runLength(measured, gap) - (run.closed ? gap : 0)) / spacerKeys.size;
  const along = useRunRow({ root: rootRef, keyOf: barKeyOf, keys: order, run, lengths: measured.map((length, i) => spacerKeys.has(order[i]!) ? space : length), gap, align, overflow: menu ? 'center' : 'scroll', modReorders: props.onReorder !== undefined,
    // A press on a dock's handle moves the bar, so it does not also scroll the run.
    ownsPress: (target) => leading?.handle === true && target.closest(`[${BAR_LEAD}]`) !== null });
  const sides = useRunSides(rootRef, run, order.map((_, i) => along.place(i).at));
  const place = (i: number) => {
    const spot = along.place(i);
    return { ...spot, className: `${s.item} ${spot.className}`, side: sides[i] };
  };
  const first = leading != null ? 1 : 0;
  /** Whether what comes after the item at `i` lies to its right in its own box: an item's own left to right runs along the
   *  run, unless the run reads right to left or stood the item upright. */
  const goesRight = (i: number): boolean => along.place(i).turned === (run.direction === 'rtl');
  useBarReorder({ root: rootRef, order: props.order, onReorder: props.onReorder, keysOf: props.keysOf, measure: (el, p, about) => positionAt(along.band.current ?? el, run, p, about),
    unitAt: (unit) => {
      const item = itemOf(rootRef.current, unit);
      const i = item === null ? -1 : order.indexOf(barKeyOf(item)!);
      if (item === null || i < 0) return undefined;
      return along.place(i).center + (goesRight(i) ? 1 : -1) * middleWithin(item, unit);
    },
    rightward: (unit) => {
      const i = itemOf(rootRef.current, unit) === unit ? order.indexOf(barKeyOf(unit)!) : -1;
      return i < 0 ? undefined : goesRight(i);
    } });
  const keys = useBarReorderKeys({ root: rootRef, order: props.order, onReorder: props.onReorder, keysOf: props.keysOf, unitsOf: props.unitsOf, reveal: along.reveal, vertical: false, dir: () => screenDirection(run, along.band.current), fold });
  const rove = useRovingTabIndex<HTMLDivElement>({ orientation: 'horizontal', itemSelector: props.rovingItems });
  const roveRef = rove.rootRef;
  const { role, status } = barRoot(props);
  const Root = status ? 'footer' : 'div';
  const dropped = [props.framed !== undefined && props.framed !== false && 'framed', props.wrap && 'wrap'].filter(Boolean).join(' and ');
  useEffect(() => {
    if (dropped) console.warn(`weasel: a Bar along a curve draws no strip and runs on one line, so its ${dropped} does nothing there.`);
  }, [dropped]);

  const runItems = (
    <>
      {leading != null && <span className={`${b.lead} ${place(0).className}`} {...leading.attrs} style={place(0).style} data-clipped={place(0).clipped}>{leading.content}</span>}
      {line.map((item, i) => drawBarItem(item, false, { place: place(first + i), ...(menu ? { attach: cells.attach } : {}) }))}
      {more && (
        <span className={`${b.cell} ${place(order.length - 1).className}`} {...{ [BAR_MORE]: '' }} style={place(order.length - 1).style}>
          <BarOverflow label={overflowLabel} open={fold.open} onOpenChange={fold.setOpen} side={place(order.length - 1).side} items={fold.menu} cells={cells} />
        </span>
      )}
      <BarLane items={fold.lane} vertical={false} cells={cells} />
      {menu && cells.draw(fold, (i) => sides[first + i])}
    </>
  );

  return (
    <Root
      {...rootAttrs}
      {...along.rootProps}
      onKeyDownCapture={keys.onKeyDownCapture}
      onKeyDown={(e) => {
        if (!closesMenu(e, fold) && props.roving) rove.onKeyDown(e, screenDirection(run, along.band.current));
      }}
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
        <BarFoldFocus root={rootRef} fold={fold} menuLayer={cells.layer}><RunScope fresh>{props.fit ? <FitScope value={fit}>{runItems}</FitScope> : runItems}</RunScope></BarFoldFocus>
      </DockBarContext.Provider>
      <RunEnds row={along} run={run} />
    </Root>
  );
}

/** The item of the bar at `root` that `unit` is or lies in. */
function itemOf(root: HTMLElement | null, unit: HTMLElement): HTMLElement | null {
  let at: HTMLElement | null = unit;
  while (at !== null && at.parentElement !== root) at = at.parentElement;
  return at !== null && barKeyOf(at) !== null ? at : null;
}

/** How far right of `item`'s middle `part`'s lies, before any transform. */
function middleWithin(item: HTMLElement, part: HTMLElement): number {
  if (part === item) return 0;
  let left = 0;
  for (let at: Element | null = part; at !== null && hasLayoutBox(at) && at !== item; at = at.offsetParent) left += at.offsetLeft;
  return left + (layoutWidth(part) - layoutWidth(item)) / 2;
}

/** The keys of what the bar holds, so its lengths are watched again when that set changes: its More button among them. */
function drawnKeys(items: readonly LineItem[], lead: boolean, menu: boolean): string[] {
  return [...(lead ? [LEAD_KEY] : []), ...items.map((item) => item.key), ...(menu ? [MORE_KEY] : [])];
}

/** The length every item of the curved bar at `root` takes laid end to end `gap` apart, its lead included, those in its
 *  lane too: read where drawn, else at `known`'s length, as one in the open menu. */
function everyLength(root: HTMLElement, keys: readonly string[], gap: number, known: ReadonlyMap<string, number>): number {
  const drawn = new Map<string, number>();
  for (const child of measuredOf(root)) {
    const key = barKeyOf(child);
    if (key !== null && key !== MORE_KEY && hasLayoutBox(child)) drawn.set(key, layoutWidth(child));
  }
  const lead = drawn.get(LEAD_KEY);
  const lengths = [...(lead === undefined ? [] : [lead]), ...keys.map((key) => drawn.get(key) ?? known.get(key) ?? 0)];
  return lengths.reduce((sum, length) => sum + length, 0) + gap * Math.max(0, lengths.length - 1);
}

/** The length a curved bar's items take laid end to end `gap` apart, read from what is drawn now. */
function drawnLength(root: HTMLElement, gap: number): number {
  const lengths = Array.from(root.children, (child) => (barKeyOf(child) !== null && hasLayoutBox(child) ? layoutWidth(child) : null))
    .filter((length) => length !== null);
  return lengths.reduce((sum, length) => sum + length, 0) + gap * Math.max(0, lengths.length - 1);
}
