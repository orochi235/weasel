import { useCallback, useMemo, useRef, type PointerEvent as ReactPointerEvent, type ReactElement } from 'react';
import type { RunAlign, TrackShape } from '@weasel-js/geom';
import { useRowRun } from '../Along/useRowRun';
import type { ReorderLine } from '../../useReorderDragList';
import { RunScope } from '../Run';
import { createRunSlots, RUN_HOST, slotClass, useRunSlot, useRunSlotHost, type RunSlotHost } from '../Along/runSlots';
import { useRunGap } from '../Along/useItemLengths';
import { RunBand, RunEnds } from '../Along/useRunRow';
import { positionAt } from '../Along/useRunScroll';
import { TabList, Tabs } from '../Tabs';
import { TabSlotsContext } from '../Tabs/Tabs';
import { TabRule } from '../Tabs/TabRule';
import type { PageTabItem, PageTabsProps } from './PageTabs';
import { NONE, usePageTabs, type PageTabsParts } from './usePageTabs';
import t from '../Tabs/Tabs.module.css';
import s from './PageTabs.module.css';

/** The + button's key on the run: one no page id can be. */
const ADD = '\u0000add';

/** Props for {@link PageTabsAlong}: a page strip's, with the shape it lies along settled. */
export type PageTabsAlongProps<P extends PageTabItem> = PageTabsProps<P> & { shape: TrackShape; align: RunAlign };

/**
 * A page strip whose tabs lie along a curved track shape, the + button last on the run. A drag measures the tabs and
 * the pointer along the run and marks where the tab would land across it; a run too long for its shape scrolls from a
 * press between the tabs, the wheel, or focus.
 */
export function PageTabsAlong<P extends PageTabItem>(props: PageTabsAlongProps<P>): ReactElement {
  const { shape, align, pages, current } = props;
  const root = useRef<HTMLDivElement>(null);
  const frame = useRef<SVGSVGElement>(null);
  const run = useRowRun(root, shape);
  const slots = useMemo(() => createRunSlots(true), []);
  const gap = useRunGap(root);
  const host = useRunSlotHost({ slots, root, run, gap, align });
  const line = useMemo<ReorderLine>(() => ({
    row: (el) => {
      const length = el.offsetWidth;
      return { start: Number(el.getAttribute('data-run-at')) - length / 2, length };
    },
    pointer: (client, about) => positionAt(frame.current ?? root.current!, run, client, about),
  }), [run]);
  // Where the run heads left on screen, Left moves a tab on along it.
  const backward = useCallback((tab: Element) => {
    const at = Number(tab.getAttribute('data-run-at'));
    return run.length > 0 && Number.isFinite(at) && run.at(at / run.length).tangent.x < 0;
  }, [run]);
  const parts = usePageTabs(props, line, backward);
  const { targetIndex } = parts.drag.state;
  const drop = dropAt(targetIndex, pages, host, run.length, gap);

  const onPointerDownCapture = (e: ReactPointerEvent): void => {
    parts.onPointerDownCapture();
    const target = e.target as Element;
    // A tab that moves takes a drag along the run as its own, and a rename field a drag across its text; the run
    // scrolls from a press between the tabs.
    if (target.closest('input')) return;
    if (props.onMove && !parts.hold.refuses && target.closest('[role="tab"]')) return;
    host.rootProps.onPointerDownCapture(e);
  };

  return (
    <div
      ref={root}
      {...{ [RUN_HOST]: '' }}
      {...host.rootProps}
      onPointerDownCapture={onPointerDownCapture}
      onKeyDownCapture={parts.onKeyDownCapture}
      className={[t.along, s.along, props.className].filter(Boolean).join(' ')}
      data-shape={shape.kind}
      data-held={parts.hold.held}
    >
      <RunBand row={host} shape={shape} />
      <TabRule run={run} host={host} selected={current} drop={drop} ref={frame} />
      <TabSlotsContext.Provider value={slots}>
        <RunScope fresh>
          <Tabs className={s.tabs} selectedKey={current ?? NONE} onSelectionChange={parts.onSelectionChange}>
            <TabList aria-label={props['aria-label'] ?? 'Pages'} ref={parts.bindList}>
              {parts.tabs}
            </TabList>
          </Tabs>
          {props.onAdd && parts.hold.wrap(<AddOnRun add={parts.add} />)}
        </RunScope>
      </TabSlotsContext.Provider>
      <RunEnds row={host} run={run} />
      {parts.ghost}
    </div>
  );
}

/** The + button, in its place on the run. */
function AddOnRun({ add }: { add: PageTabsParts['add'] }): ReactElement {
  const slot = useRunSlot(TabSlotsContext, ADD);
  return (
    <button type="button" {...slot} className={slotClass(slot, s.add)} aria-label="Add page" title="Add page" {...add}>+</button>
  );
}

/** Px along the run where a tab dropped at `target`, an index into `pages`, would land: midway across the gap there. */
function dropAt(
  target: number | null, pages: readonly PageTabItem[], host: RunSlotHost, length: number, gap: number,
): number | null {
  if (target === null || pages.length === 0) return null;
  const before = target < pages.length;
  const page = pages[before ? target : pages.length - 1]!;
  const place = host.placeOf(page.id);
  if (place === undefined) return null;
  const reach = host.lengthOf(page.id) / 2 + gap / 2;
  return place.at * length + (before ? -reach : reach);
}
