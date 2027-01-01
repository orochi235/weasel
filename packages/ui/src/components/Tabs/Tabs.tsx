import {
  createContext, forwardRef, useCallback, useContext, useId, useLayoutEffect, useMemo, useRef, useState, type ContextType, type ReactElement, type ReactNode,
  type Ref, type RefAttributes,
} from 'react';
import {
  Tabs as RACTabs,
  TabList as RACTabList,
  Tab as RACTab,
  TabPanel as RACTabPanel,
  type TabsProps as RACTabsProps,
  type TabListProps as RACTabListProps,
  type TabProps as RACTabProps,
  type TabPanelProps as RACTabPanelProps,
  TabListStateContext,
  useLocale,
  type Key,
  type TabRenderProps,
} from 'react-aria-components';
import { freeKeyFrom, isHeldKey, StateProbe, useHeldAriaRef } from '../heldItem';
import { RowTip } from '../Tree/RowTip';
import { tooltipContent } from '../Tooltip/buttonTooltip';
import { RunScope, useRun } from '../Run';
import { createRunSlots, slotClass, slotStyle, useRunSlot, type RunSlots } from '../Along/runSlots';
import { TabListAlong } from './TabListAlong';
import { tabSlotKey } from './tabSlotKey';
import { relayRef } from '@weasel-js/react';
import { useFlowSignal } from '../../useFlowSignal';
import { TabLayoutContext, tabAxes, tabKeyHandler, type TabFlow } from './tabFlow';
import s from './Tabs.module.css';

/** The channel a tab list laid along a run hands its tabs their places on. A component that lays tabs along a run
 *  itself, like `PageTabs`, provides a held one above its `Tabs`, and the tab list inside joins it. */
export const TabSlotsContext = createContext<RunSlots | null>(null);

/** Props for {@link Tabs}, on top of React Aria's `Tabs` props. */
export type TabsProps = Omit<RACTabsProps, 'className' | 'children' | 'isDisabled'> & {
  children?: ReactNode;
  className?: string;
  /** No tab can be chosen. */
  disabled?: boolean;
  /** A controlled `selectedKey` may name a disabled tab without a warning. */
  allowDisabledSelected?: boolean;
};

/**
 * Tab set wrapping React Aria's Tabs, skinned against the `--wzl-*` tokens.
 * Holds a {@link TabList} and one {@link TabPanel} per tab. Tabs move between views rather than set a value, so a
 * `Disabled` scope around them leaves them usable, and every panel can still be read. The arrow keys land on a
 * disabled {@link Tab}, which shows its reason, and the user never chooses it.
 */
export function Tabs({ children, className, disabled, allowDisabledSelected, selectedKey, defaultSelectedKey, onSelectionChange, orientation = 'horizontal', ...rest }: TabsProps) {
  const outer = useContext(TabSlotsContext);
  const own = useMemo(() => createRunSlots(), []);
  const { shape } = useRun();
  const locale = useLocale().direction;
  const [flow, setFlow] = useState<TabFlow | null>(null);
  const report = useCallback((next: TabFlow) => {
    setFlow((was) => (was?.curved === next.curved && was.writingMode === next.writingMode && was.direction === next.direction ? was : next));
  }, []);
  const curved = flow?.curved ?? (outer?.held === true || (shape !== undefined && shape.kind !== 'line'));
  const axes = tabAxes(orientation, { curved, writingMode: flow?.writingMode ?? '', direction: flow?.direction ?? '' }, locale);
  const warnedVertical = useRef(false);
  useLayoutEffect(() => {
    if (!curved || orientation !== 'vertical' || warnedVertical.current) return;
    warnedVertical.current = true;
    console.warn('weasel: Tabs along a curve use horizontal orientation. Set orientation="horizontal" to match the curved layout.');
  }, [curved, orientation]);
  // Held here, so a disabled tab focus lands on is refused rather than chosen: React Aria selects on focus.
  const [ownKey, setOwnKey] = useState<Key | null>(defaultSelectedKey ?? null);
  const uncontrolled = selectedKey === undefined;
  // Uncontrolled, React Aria is never handed null, which it fills with its first tab after paint, disabled or not,
  // and reports as a choice; `KeepChosen` picks the tab instead.
  const shown = (uncontrolled ? (ownKey ?? NO_TAB) : selectedKey) as Key;
  const stateRef = useRef<ContextType<typeof TabListStateContext>>(null);
  const choose = (k: Key): void => {
    const state = stateRef.current;
    if (!state) return;
    const to = isHeldTab(state, k) ? (shown == null ? firstFreeTab(state) : null) : k;
    if (to === null) return;
    if (uncontrolled) setOwnKey(to);
    onSelectionChange?.(to);
  };
  return (
    <TabSlotsContext.Provider value={outer?.held ? outer : own}>
      <TabLayoutContext.Provider value={{ ...axes, report }}>
        <RACTabs {...rest} orientation={axes.keyboard} data-layout={axes.layout} selectedKey={shown} onSelectionChange={choose} isDisabled={disabled} className={[s.tabs, className].filter(Boolean).join(' ')}>
          <StateProbe context={TabListStateContext} intoRef={stateRef} />
          {uncontrolled && <KeepChosen chosen={ownKey} onFall={(k, moved) => {
            setOwnKey(k);
            if (moved && k !== null) onSelectionChange?.(k);
          }} />}
          {!uncontrolled && !allowDisabledSelected && <WarnHeldShown shown={selectedKey} />}
          {children}
        </RACTabs>
      </TabLayoutContext.Provider>
    </TabSlotsContext.Provider>
  );
}

/** The key an uncontrolled {@link Tabs} hands React Aria before any tab can be chosen, which names no tab. */
const NO_TAB = '\u0000weasel-no-tab';

type TabState = NonNullable<ContextType<typeof TabListStateContext>>;

/** Whether the tab at `k` cannot be chosen: disabled by its own prop, or named in the set's `disabledKeys`. */
function isHeldTab(state: TabState, k: Key): boolean {
  return state.disabledKeys.has(k) || isHeldKey(state.collection, k);
}

/** The first tab that can be chosen, or null. */
function firstFreeTab(state: TabState): Key | null {
  return freeKeyFrom(state.collection, state.collection.getFirstKey(), 1, state.disabledKeys);
}

/** Keeps an uncontrolled tab set on a tab that can be chosen, before paint: `onFall` gets the first one when `chosen`
 *  is unset, held or gone, or null when none is left, `moved` false until a tab has been chosen, so opening is not
 *  reported as a change. */
function KeepChosen({ chosen, onFall }: { chosen: Key | null; onFall(k: Key | null, moved: boolean): void }): null {
  const state = useContext(TabListStateContext);
  const settled = useRef(false);
  useLayoutEffect(() => {
    if (!state) return;
    if (chosen !== null && state.collection.getItem(chosen) && !isHeldTab(state, chosen)) {
      settled.current = true;
      return;
    }
    const free = firstFreeTab(state);
    if (free !== chosen) onFall(free, settled.current);
  });
  return null;
}

/** Warns once per key while it is present when a controlled tab set shows a disabled tab, which the user could not have chosen. */
function WarnHeldShown({ shown }: { shown: Key | null }): null {
  const state = useContext(TabListStateContext);
  const warned = useRef(new Set<Key>());
  useLayoutEffect(() => {
    if (!state) return;
    for (const key of warned.current) {
      if (!state.collection.getItem(key)) warned.current.delete(key);
    }
    if (shown === null || warned.current.has(shown) || !state.collection.getItem(shown) || !isHeldTab(state, shown)) return;
    warned.current.add(shown);
    console.warn(`weasel: Tabs' controlled selectedKey is "${String(shown)}", a disabled tab the user could not choose. Choose a tab that can be chosen, or pass \`allowDisabledSelected\` if showing it is meant.`);
  });
  return null;
}

/** Props for {@link TabList}, on top of React Aria's `TabList` props. */
export type TabListProps<T extends object> = Omit<RACTabListProps<T>, 'className'> & {
  className?: string;
};

/**
 * The row of tab buttons inside a {@link Tabs}. Inside an `Along` with a curved shape its tabs lie along the shape in
 * reading order, each tipped to its spot, and the rule under them follows it on the inside of the bend; such tabs need
 * an `id`.
 */
export const TabList = forwardRef(function TabList<T extends object>(
  { className, ...rest }: TabListProps<T>,
  ref: Ref<HTMLDivElement>,
) {
  const enclosing = useRun();
  const slots = useContext(TabSlotsContext);
  // React Aria renders a tab list twice: once to collect its tabs, with no state, and once for real.
  const real = useContext(TabListStateContext) !== null;
  const layout = useContext(TabLayoutContext);
  const root = useRef<HTMLDivElement | null>(null);
  const attach = useCallback((el: HTMLDivElement | null) => {
    root.current = el;
    return relayRef(ref, el, () => { root.current = null; });
  }, [ref]);
  const shape = enclosing.shape;
  const curved = slots?.held === true || (shape !== undefined && shape.kind !== 'line');
  useFlowSignal(root, (el) => {
    if (!real || !layout) return;
    const style = el.ownerDocument.defaultView?.getComputedStyle(el);
    layout.report({ curved, writingMode: style?.writingMode ?? '', direction: style?.direction ?? '' });
  }, '::after');
  if (slots?.held) return <RACTabList<T> {...rest} ref={attach} className={[s.list, s.joined, className].filter(Boolean).join(' ')} />;
  if (real && slots !== null && shape !== undefined && shape.kind !== 'line') {
    return <TabListAlong {...(rest as TabListProps<object>)} ref={attach} className={className} shape={shape} align={enclosing.align ?? 'center'} slots={slots} />;
  }
  const render: TabListProps<T>['render'] = layout && real && (layout.followsWriting || layout.reverse)
    ? (dom, state) => {
      const props = dom.onKeyDown ? { ...dom, onKeyDown: tabKeyHandler(dom.onKeyDown, layout) } : dom;
      return rest.render ? rest.render(props, state) : <div {...props} />;
    }
    : rest.render;
  return <RACTabList<T> {...rest} render={render} ref={attach} data-layout={layout?.layout} className={[s.list, className].filter(Boolean).join(' ')} />;

}) as <T extends object>(props: TabListProps<T> & RefAttributes<HTMLDivElement>) => ReactElement;

/** Props for {@link Tab}, on top of React Aria's `Tab` props. */
export type TabProps = Omit<RACTabProps, 'className' | 'children' | 'isDisabled'> & {
  children?: ReactNode;
  className?: string;
  inert?: boolean;
  /** The tab cannot be chosen. Arrow keys still land on it, as on a menu's or a listbox's disabled row. */
  disabled?: boolean;
  /** Why it cannot be chosen, shown after its name once keyboard focus or the pointer rests on it. */
  disabledReason?: string;
};

/** One tab button. Its `id` selects the {@link TabPanel} it reveals. */
export function Tab({ children, className, disabled, disabledReason, href, inert, ...rest }: TabProps) {
  const slot = useRunSlot(TabSlotsContext, rest.id === undefined ? undefined : tabSlotKey(rest.id));
  const el = useRef<HTMLElement | null>(null);
  // React Aria disables a tab only by passing over it; this marks it held, read back by `isHeldKey`.
  const markHeld = useHeldAriaRef(disabled, disabledReason, el);
  const held = disabled ? { 'aria-disabled': true } : {};
  const ref = useInertTabRef(inert, markHeld);
  const tipId = useId();
  const tip = disabled && disabledReason
    ? tooltipContent({ label: children, ariaLabel: rest['aria-label'], reason: disabledReason })
    : undefined;
  const body = ({ isFocusVisible, isHovered }: TabRenderProps): ReactNode => (
    <>
      {children}
      <RowTip rowId={tipId} why={isFocusVisible || isHovered ? tip : undefined} el={el} placement="top" />
    </>
  );
  if (slot === undefined) {
    return (
      <RACTab {...rest} href={disabled ? undefined : href} {...held} ref={ref} className={[s.tab, className].filter(Boolean).join(' ')}>
        {body}
      </RACTab>
    );
  }
  const { className: _, style: __, ...at } = slot;
  return (
    <RACTab {...rest} href={disabled ? undefined : href} {...held} ref={ref} {...at} className={slotClass(slot, [s.tab, className].filter(Boolean).join(' '))} style={slotStyle(slot, rest.style)}>
      {body}
    </RACTab>
  );
}

function useInertTabRef(inert: boolean | undefined, attach?: (node: HTMLElement | null) => void | (() => void)) {
  return useCallback((node: HTMLElement | null) => {
    if (node && node.inert !== (inert === true)) node.inert = inert === true;
    return attach?.(node);
  }, [attach, inert]);
}

/** Props for {@link TabPanel}, on top of React Aria's `TabPanel` props. */
export type TabPanelProps = Omit<RACTabPanelProps, 'className' | 'children'> & {
  children?: ReactNode;
  inert?: boolean;
  className?: string;
};

/** The content shown for the {@link Tab} whose `id` matches this panel's. */
export function TabPanel({ children, className, inert, ...rest }: TabPanelProps) {
  const ref = useInertTabRef(inert);
  return (
    <RACTabPanel {...rest} ref={ref} className={[s.panel, className].filter(Boolean).join(' ')}>
      <RunScope fresh>
        <TabSlotsContext.Provider value={null}>{children}</TabSlotsContext.Provider>
      </RunScope>
    </RACTabPanel>
  );
}
