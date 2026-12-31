import { BarFoldFocus } from '../fold/BarFoldFocus';
import { useCallback, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { barLead, drawBarItem, type LineItem } from './barItems';
import { BarLane, BarOverflow } from '../fold/BarOverflow';
import { BAR_ROOT, type KeysOf } from '../reorder/barOrder';
import { useBarCells } from '../fold/useBarCells';
import { closesMenu } from '../menus/closesMenu';
import { useBarReorder } from '../reorder/useBarReorder';
import { useBarReorderKeys } from '../reorder/useBarReorderKeys';
import { BAR_MORE, foldMoved } from '../reorder/barMarks';
import { lineOverflows, useBarOverflow } from '../fold/useBarOverflow';
import { useStrandedDividers } from '../fold/useStrandedDividers';
import { useBarLead } from './barLeadHandle';
import { useBarCell } from './barCell';
import { DockBarContext, useReportDockLeast } from '../../ToolbarDock/dockContext';
import { RunScope } from '../../Run';
import { FitScope, useFitScope } from '../../FitLabel/FitLabel';
import { inlineDirection, useRovingTabIndex } from '../../../useRovingTabIndex';
import { lineFrame, wrappedPosition } from '../fold/barLines';
import type { BarProps } from '../Bar';
import s from '../Bar.module.css';
import f from '../barFrames.module.css';

/** A bar's props with its children read into the items of its line. */
export type BarLineProps = Omit<BarProps, 'children'> & {
  items: readonly LineItem[];
  sm: boolean;
  /** The units of each container among the bar's own children, in line order, those folded off it included. */
  unitsOf?: KeysOf;
};

/** The class a bar's frame draws. */
export function frameClass(framed: BarProps['framed']): string | undefined {
  if (framed === undefined || framed === false) return undefined;
  return { true: s.framed, segmented: s.segmented, band: f.band, status: f.footer }[String(framed) as 'true'];
}

/** The element and role a bar draws as: a status strip is a footer of readouts, any other named bar a toolbar. */
export function barRoot({ framed, label }: Pick<BarProps, 'framed' | 'label'>): { status: boolean; role?: 'toolbar' } {
  if (framed === 'status') return { status: true };
  return label === undefined ? { status: false } : { status: false, role: 'toolbar' };
}

const NO_ITEMS: readonly LineItem[] = [];

/** A bar on a straight line, across or down. */
export function BarLine(props: BarLineProps) {
  const { items, orientation = 'horizontal', rootAttrs, label, framed, className } = props;
  const { overflow = 'scroll', overflowLabel = 'More' } = props;
  const vertical = orientation === 'vertical';
  const leading = useBarLead(barLead(props));
  const leadCell = useBarCell(orientation);

  const menu = overflow === 'menu';
  const barRef = useRef<HTMLDivElement | null>(null);
  // With a menu, labels shorten first and cells fold after: the scope steps on every item against the room, those
  // folded included, and the fold waits for its last step. Moving cells into the lane changes no label's length.
  const known = useRef<ReadonlyMap<string, number>>(undefined);
  const keysKey = items.map((item) => item.key).join('\u0000');
  const fitsMenu = props.fit === true && menu;
  const overflows = useCallback(
    (el: HTMLElement) => lineOverflows(el, vertical, keysKey === '' ? [] : keysKey.split('\u0000'), known.current),
    [vertical, keysKey],
  );
  const moves = useCallback((record: MutationRecord) => foldMoved(record, barRef.current), []);
  const menuState = useState(false);
  const fit = useFitScope(barRef, { axis: vertical ? 'block' : 'inline', ...(fitsMenu ? { overflows, moves, still: menuState[0] } : {}) });
  const fold = useBarOverflow(menu, items, vertical, leading != null, { bar: barRef, hold: fitsMenu && fit.last === false, step: props.fit ? fit.step : 0, menu: menuState });
  const { line, rest, natural, least } = fold;
  const cells = useBarCells(menu ? items : NO_ITEMS);
  useLayoutEffect(() => {
    known.current = fold.sizes;
  });
  useReportDockLeast(least);
  const rove = useRovingTabIndex<HTMLDivElement>({ orientation, itemSelector: props.rovingItems });
  const roveRef = rove.rootRef;
  // The pointer and every unit's middle are read in the bar's own frame, along its line, so a rotated ancestor maps back.
  const frameRef = useRef<SVGSVGElement>(null);
  useBarReorder({ root: barRef, order: props.order, onReorder: props.onReorder, keysOf: props.keysOf, measure: (el, p) => {
    const toLine = lineFrame(frameRef.current);
    const at = toLine(p.clientX, p.clientY);
    if (at === null) return null;
    return props.wrap ? wrappedPosition(el, at, toLine, vertical, inlineDirection(el) === 'rtl') : vertical ? at.y : at.x;
  } });
  const divides = items.some((item) => item.divider);
  const wrapsDividers = props.wrap === true && divides;
  useStrandedDividers(wrapsDividers, barRef, frameRef, vertical, keysKey);
  const keys = useBarReorderKeys({ root: barRef, order: props.order, onReorder: props.onReorder, keysOf: props.keysOf, unitsOf: props.unitsOf, vertical, fold });
  const root = barRoot({ framed, label });
  const Root = root.status ? 'footer' : 'div';

  const content: ReactNode = (
    <RunScope orientation={orientation}>
      {props.onReorder && <span aria-live="polite" aria-atomic="true" data-bar-announce="" className={s.status}>{keys.announcement}</span>}
      {leading && <span {...leading.attrs} {...leadCell(s.lead)}>{leading.content}</span>}
      {line.map((item) => drawBarItem(item, vertical, menu ? { attach: cells.attach } : undefined))}
      {rest.length > 0 && (
        <span className={s.cell} {...{ [BAR_MORE]: '' }}>
          <BarOverflow label={overflowLabel} open={fold.open} onOpenChange={fold.setOpen} items={fold.menu} cells={cells} />
        </span>
      )}
      <BarLane items={fold.lane} vertical={vertical} cells={cells} />
      {menu && cells.draw(fold)}
      {(props.onReorder || wrapsDividers) && <svg ref={frameRef} className={s.frame} aria-hidden="true" focusable="false" />}
    </RunScope>
  );
  return (
    <Root
      {...rootAttrs}
      ref={(el: HTMLElement | null) => {
        barRef.current = el as HTMLDivElement | null;
        roveRef.current = props.roving ? (el as HTMLDivElement | null) : null;
      }}
      onKeyDownCapture={keys.onKeyDownCapture}
      onKeyDown={(e) => {
        if (!closesMenu(e, fold) && props.roving) rove.onKeyDown(e);
      }}
      className={[s.bar, s.lineSizes, frameClass(framed), (framed === true || framed === 'band' || framed === 'segmented') && !menu && f.scrollStrip, props.sm && f.sm, props.wrap && f.wrap, className].filter(Boolean).join(' ')}
      {...{ [BAR_ROOT]: props.onReorder && '' }}
      data-orientation={orientation}
      data-overflow={menu ? 'menu' : undefined}
      data-divided={divides ? '' : undefined}
      style={natural === undefined ? undefined : ({ '--bar-natural': `${natural}px` } as CSSProperties)}
      role={root.role}
      aria-label={label}
      aria-orientation={root.role === undefined ? undefined : orientation}
    >
      <DockBarContext.Provider value={null}><BarFoldFocus root={barRef} fold={fold} menuLayer={cells.layer}>{props.fit ? <FitScope value={fit}>{content}</FitScope> : content}</BarFoldFocus></DockBarContext.Provider>
    </Root>
  );
}
