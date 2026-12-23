import { DOUBLE_CLICK_MAX_MS, DOUBLE_CLICK_MAX_PX } from '@weasel-js/gestures';
import { useKitSetting } from '@weasel-js/react';
import { movedIndex, nudgeOf } from '@weasel-js/ui-input';
import { useCallback, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactElement } from 'react';
import type { Key } from 'react-aria-components';
import { useReorderDragList, type ReorderDragHandlers, type ReorderLine } from '../../useReorderDragList';
import { inlineDirection } from '../../useRovingTabIndex';
import { useControlHold, type ButtonHoldAttrs, type ControlHold } from '../Disabled/controlHold';
import { DragGhost } from '../DragGhost';
import { Tab } from '../Tabs';
import type { PageTabItem, PageTabsProps } from './PageTabs';
import { RenameField } from './RenameField';
import s from './PageTabs.module.css';

/** Lit when no page is current: a key no tab has, so React Aria does not light the first. */
const isActivation = (e: KeyboardEvent): boolean =>
  (e.key === 'Enter' || e.key === ' ') && !e.repeat && !e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey;

export const NONE = '\u0000none';


/** What a page strip draws from, straight or along a run. */
export interface PageTabsParts {
  drag: ReorderDragHandlers;
  bindList: (el: HTMLDivElement | null) => void;
  onSelectionChange: (key: Key | null) => void;
  onKeyDownCapture: (e: KeyboardEvent) => void;
  onPointerDownCapture: () => void;
  tabs: ReactElement[];
  ghost: ReactElement | null;
  /** The strip's hold. Its `wrap` goes around the + button, the one control it refuses outright. */
  hold: ControlHold;
  /** Spread onto the + button. */
  add: ButtonHoldAttrs & { 'aria-describedby'?: string; onClick(): void };
}

/** Whether Left moves `tab` later in the order: by default, in a right-to-left strip. */
const readsBackward = (tab: Element): boolean => inlineDirection(tab) === 'rtl';

function useRenamePress(renames: boolean) {
  const lastPress = useRef<{ id: string; at: number; x: number; y: number } | null>(null);
  useLayoutEffect(() => { if (!renames) lastPress.current = null; }, [renames]);
  const pressPoint = useRef({ x: 0, y: 0 });
  const doubleMs = useKitSetting('gestures.doubleClickMs') ?? DOUBLE_CLICK_MAX_MS;
  const doublePx = useKitSetting('gestures.doubleClickPx') ?? DOUBLE_CLICK_MAX_PX;
  const isRenamePress = useCallback((id: string): boolean => {
    if (!renames) return false;
    const prev = lastPress.current;
    const now = performance.now();
    const { x, y } = pressPoint.current;
    if (prev?.id === id && now - prev.at < doubleMs && Math.hypot(x - prev.x, y - prev.y) < doublePx) {
      lastPress.current = null;
      return true;
    }
    lastPress.current = { id, at: now, x, y };
    return false;
  }, [renames, doubleMs, doublePx]);
  return { pressPoint, isRenamePress };
}

/**
 * The behavior every page strip shares, whatever its tabs lie along: a press goes to a page and a double press renames
 * it, a drag or Alt+arrow moves it. `line`, when given, is what a drag measures the tabs and the pointer along, and
 * `backward` says where the tabs run right to left on screen, which Alt+arrow follows.
 */
export function usePageTabs<P extends PageTabItem>(
  props: PageTabsProps<P>, line?: ReorderLine, backward: (tab: Element) => boolean = readsBackward,
): PageTabsParts {
  // Tabs move between views, which no hold stops.
  const { pages, current, onSelect, onTabContextMenu } = props;
  const hold = useControlHold(props, { readonlyRole: false });
  const edits = hold.callbacks({ onRename: props.onRename, onMove: props.onMove, onAdd: props.onAdd });
  // Without them a held tab opens no rename field and leaves its press to what is around it.
  const onRename = hold.refuses ? undefined : edits.onRename;
  const onMove = hold.refuses ? undefined : edits.onMove;
  const renames = onRename !== undefined;
  const { labelOf } = props;
  const [editing, setEditing] = useState<string | null>(null);
  // A hold ends a rename under way, as does its page leaving; lifting the hold or the page returning must not reopen it.
  if (editing !== null && (!onRename || !pages.some((p) => p.id === editing))) setEditing(null);
  const { pressPoint, isRenamePress } = useRenamePress(renames);
  /** The tab React Aria selected during the press under way, which the press must not report again. */
  const selectedByPress = useRef<string | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  usePanelNamed(listRef, props.panelId);

  const onPress = useCallback((id: string) => {
    if (isRenamePress(id)) {
      setEditing(id);
      return;
    }
    if (selectedByPress.current !== id) onSelect(id);
    selectedByPress.current = null;
  }, [isRenamePress, onSelect]);

  const items = pages.map((p, i) => ({ id: p.id, label: labelOf(p, i) }));
  const drag = useReorderDragList({
    items,
    reorderRefused: onMove === undefined,
    selectedIds: [],
    axis: 'x',
    line,
    rowSelector: '[role="tab"]',
    onReorder: (ids, target) => {
      const id = ids[0]!;
      const from = items.findIndex((it) => it.id === id);
      onMove?.(id, movedIndex([from], target, items.length));
    },
    onPress,
  });
  const bindContainer = drag.containerProps.ref;
  const bindList = useCallback((el: HTMLDivElement | null) => {
    listRef.current = el;
    bindContainer(el);
  }, [bindContainer]);
  const { draggedIds, targetIndex, ghost } = drag.state;

  const commit = (id: string, name: string | null) => {
    setEditing(null);
    if (name !== null) onRename?.(id, name);
  };
  // React Aria selects on a pointer's press and on the keyboard; the drag's `onPress` reports the
  // rest, a press on the lit tab.
  const onSelectionChange = (key: Key | null) => {
    if (key === null || key === current || key === NONE) return;
    selectedByPress.current = String(key);
    onSelect(String(key));
  };

  const onKeyDownCapture = createKeyCapture(pages, current, onSelect, onMove ? drag.nudge : undefined, backward);

  const tabs = pages.map((page, i) => {
    const cls = [s.tab];
    if (draggedIds?.includes(page.id)) cls.push(s.dragging);
    if (targetIndex === i) cls.push(s.dropBefore);
    if (targetIndex === pages.length && i === pages.length - 1) cls.push(s.dropAfter);
    return (
      <Tab
        key={page.id}
        id={page.id}
        className={cls.join(' ')}
        onPointerDown={(e) => {
          if (editing === page.id) return;
          pressPoint.current = { x: e.clientX, y: e.clientY };
          if (onMove) drag.rowProps(page.id, i).onPointerDown(e);
        }}
        // A tab that cannot move leaves its press to whatever is around it, such as a run that scrolls from it.
        onClick={onMove || editing === page.id ? undefined : () => onPress(page.id)}
        onContextMenu={(e) => onTabContextMenu?.(page.id, e)}
      >
        {editing === page.id && onRename
          ? <RenameField initial={page.name ?? labelOf(page, i)} onDone={(name) => commit(page.id, name)} />
          : labelOf(page, i)}
      </Tab>
    );
  });

  return {
    drag,
    bindList,
    onSelectionChange,
    onKeyDownCapture,
    onPointerDownCapture: () => { selectedByPress.current = null; },
    tabs,
    hold,
    add: {
      ...hold.button(true),
      'aria-describedby': hold.focus['aria-describedby'],
      onClick: () => edits.onAdd?.(),
    },
    ghost: ghost && listRef.current
      ? (
        <DragGhost at={ghost} from={listRef.current}>
          <span className={s.ghost}>{items.find((it) => ghost.ids.includes(it.id))?.label}</span>
        </DragGhost>
      )
      : null,
  };
}

/** Captured ahead of the tab list, which would take Alt+arrow as a plain arrow and move focus. */
function createKeyCapture(
  pages: readonly PageTabItem[],
  current: string | null,
  onSelect: (id: string) => void,
  nudge: ((id: string, at: number, by: -1 | 1) => unknown) | undefined,
  backward: (tab: Element) => boolean,
): (e: KeyboardEvent) => void {
  return (e) => {
    const tab = (e.target as Element).closest('[role="tab"]');
    const [back, on] = tab && backward(tab) ? ['ArrowRight', 'ArrowLeft'] : ['ArrowLeft', 'ArrowRight'];
    const by = nudge ? nudgeOf(e, back, on) : null;
    const at = tab ? Array.from(tab.parentElement?.children ?? []).indexOf(tab) : -1;
    // React Aria selects nothing for the lit tab, so choosing it from the keyboard is reported here.
    if (e.target === tab && current !== null && pages[at]?.id === current && isActivation(e)) return onSelect(current);
    // Keys inside the rename field are the field's: Alt+arrow moves its caret by a word.
    if (by === null || !nudge || e.target !== tab || pages[at] === undefined) return;
    e.preventDefault();
    e.stopPropagation();
    nudge(pages[at].id, at, by);
  };
}

/**
 * Points the lit tab's `aria-controls` at `panelId`, or no tab's at anything without one. React Aria names its own
 * panel's id on the lit tab whether a panel is drawn or not, takes no override, and fills its tabs in on renders of its
 * own, so the list is watched and set right after each change.
 */
function usePanelNamed(list: { current: HTMLElement | null }, panelId: string | undefined): void {
  useLayoutEffect(() => {
    const el = list.current;
    if (el === null) return;
    const apply = (): void => {
      for (const tab of el.querySelectorAll('[role="tab"]')) {
        const want = panelId !== undefined && tab.getAttribute('aria-selected') === 'true' ? panelId : null;
        if (tab.getAttribute('aria-controls') === want) continue;
        if (want === null) tab.removeAttribute('aria-controls');
        else tab.setAttribute('aria-controls', want);
      }
    };
    apply();
    const observer = new MutationObserver(apply);
    observer.observe(el, { subtree: true, childList: true, attributes: true, attributeFilter: ['aria-controls', 'aria-selected'] });
    return () => observer.disconnect();
  }, [list, panelId]);
}
