import { forwardRef, useContext, useLayoutEffect, useRef, type Ref } from 'react';
import { TabList as RACTabList, TabListStateContext, TabsContext, useSlottedContext, type TabListProps as RACTabListProps } from 'react-aria-components';
import type { RunAlign, TrackShape } from '@weasel-js/geom';
import { useRowRun } from '../Along/useRowRun';
import { RunScope } from '../Run';
import { useRunGap } from '../Along/useItemLengths';
import { RunBand, RunEnds } from '../Along/useRunRow';
import { RUN_HOST, useRunSlotHost, type RunSlots } from '../Along/runSlots';
import type { TabListProps } from './Tabs';
import { TabRule } from './TabRule';
import { tabSlotKey } from './tabSlotKey';
import s from './Tabs.module.css';

/** Props for {@link TabListAlong}: a tab list's, with the shape it lies along settled and the channel its tabs read. */
export type TabListAlongProps = TabListProps<object> & { shape: TrackShape; align: RunAlign; slots: RunSlots };

/**
 * A tab list whose tabs lie along a curved track shape from its own start, on a rule drawn along the inside of the
 * bend. A row too long for the run scrolls along it, as a curved bar's does.
 */
export const TabListAlong = forwardRef(function TabListAlong(
  { className, shape, align, slots, ...rest }: TabListAlongProps,
  ref: Ref<HTMLDivElement>,
) {
  const root = useRef<HTMLDivElement>(null);
  const run = useRowRun(root, shape);
  const gap = useRunGap(root);
  const host = useRunSlotHost({ slots, root, run, gap, align });
  const state = useContext(TabListStateContext);
  const tabs = useSlottedContext(TabsContext);
  const warnedVertical = useRef(false);
  useLayoutEffect(() => {
    if (tabs?.orientation !== 'vertical' || warnedVertical.current) return;
    warnedVertical.current = true;
    console.warn('weasel: Tabs along a curve use horizontal orientation. Set orientation="horizontal" to match the curved layout.');
  }, [tabs?.orientation]);
  const selected = state?.selectedKey == null ? null : tabSlotKey(state.selectedKey);
  return (
    <div ref={root} {...{ [RUN_HOST]: '' }} {...host.rootProps} className={s.along} data-shape={shape.kind}>
      <RunBand row={host} run={run} />
      <TabRule run={run} host={host} selected={selected} />
      <RunScope fresh>
        <TabsContext.Provider value={{ ...tabs, orientation: 'horizontal' }}>
          <RACTabList {...(rest as RACTabListProps<object>)} ref={ref} className={[s.list, s.joined, className].filter(Boolean).join(' ')} />
        </TabsContext.Provider>
      </RunScope>
      <RunEnds row={host} run={run} />
    </div>
  );
});
