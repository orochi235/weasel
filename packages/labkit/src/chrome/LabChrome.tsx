import { actionShortcuts, type Action } from '@weasel-js/routing';
import { useActionsRegistry } from '@weasel-js/routing/react';
import { setOwn } from '@weasel-js/registry';
import { useCallback, useContext, useMemo, useSyncExternalStore } from 'react';
import { useStore } from 'zustand/react';
import { useLabContext } from '../lab/LabContext';
import { LabStoreContext } from '../state/context';
import { usePersistedState } from '../state/usePersistedState';
import { resolveLabTool } from '../tools/labTool';
import type { TrialTool } from '../tools/types';
import {
  type LabChromeContext,
  type LabContribution,
  type LabHeaderItem,
  type LabRegion,
  labItemCommandId,
} from './labTypes';
import { mergeContributions } from './merge';
import { inRegion } from './regions/groupsOf';
import { SidebarPanes } from './regions/SidebarPanes';
import { StatusRegion } from './regions/StatusRegion';
import { ToolbarRegion } from './regions/ToolbarRegion';

/** The lab's chrome context: the lab itself, plus the lab's tool slot. Throws
 *  outside a `<Lab>`. */
export function useLabChromeContext(): LabChromeContext {
  const lab = useLabContext();
  const storeCtx = useContext(LabStoreContext);
  if (!storeCtx) throw new Error('[labkit] lab chrome requires <LabStoreProvider>');
  const slot = useStore(storeCtx.store, (s) => s.activeToolId);
  const storeInstruments = useStore(storeCtx.store, (s) => s.instruments);
  const activeToolId = resolveLabTool(slot, storeInstruments ?? lab.instruments);
  const setLabTool = useStore(storeCtx.store, (s) => s.setLabTool);
  return useMemo(
    () => ({ ...lab, activeToolId, setActiveTool: setLabTool }),
    [lab, activeToolId, setLabTool],
  );
}

/** The lab's contributions for one region, in declaration order. */
export function contributionsIn<TCtx = LabChromeContext>(
  contributions: readonly LabContribution<TCtx>[],
  region: LabRegion,
): LabContribution<TCtx>[] {
  return inRegion(contributions, region);
}

/** The palette contributions a lab's `tools` stand for. Declaring a tool is
 *  shorthand for contributing a palette item that writes the lab's tool
 *  slot. */
export function toolContributions(tools: readonly TrialTool[]): LabContribution[] {
  return tools.map((t) => ({
    id: t.id,
    region: 'palette' as const,
    ...(t.group === undefined ? {} : { group: t.group }),
    item: {
      icon: t.icon,
      label: t.label,
      ...(t.shortcut === undefined ? {} : { shortcut: t.shortcut }),
      ...(t.disabled === undefined ? {} : { disabled: t.disabled }),
      ...(t.disabledReason === undefined ? {} : { disabledReason: t.disabledReason }),
    },
  }));
}

/** Everything the lab's chrome renders, from both of the ways a lab declares
 *  it. Tools and contributions share one id namespace, so a tool colliding
 *  with a contribution throws here rather than one of them silently losing. */
export function labContributions(
  tools: readonly TrialTool[] | undefined,
  chrome: readonly LabContribution[] | undefined,
): LabContribution[] {
  return mergeContributions<LabContribution>(toolContributions(tools ?? []), [...(chrome ?? [])]);
}

/** Props shared by the lab's region mounts. Each takes the lab's whole
 *  contribution list and lays out the part addressed to it. */
export interface LabRegionProps {
  contributions: readonly LabContribution[];
}

/** The lab's action bar, in the shell header beside the title. */
export function LabHeaderRegion({ contributions }: LabRegionProps) {
  const ctx = useLabChromeContext();
  return (
    <ToolbarRegion
      region="header"
      label="Lab actions"
      contributions={useBoundShortcuts(contributionsIn(contributions, 'header'))}
      ctx={ctx}
    />
  );
}

const NO_ACTIONS: readonly Action[] = [];
const noSubscribe = () => () => {};

/** `header` with each item that binds `keys` showing the key its command answers to now, so a rebind reaches it.
 *  An item whose command is not registered, outside an `<ActionsProvider>` or before it mounts, keeps the
 *  `shortcut` it declares. */
export function withBoundShortcuts(
  header: readonly LabContribution[],
  actions: readonly Action[],
): LabContribution[] {
  return header.map((c) => {
    if (!c.item || (c.item as { kind?: string }).kind === 'menu') return c;
    const item = c.item as LabHeaderItem;
    if (item.keys === undefined) return c;
    const action = actions.find((a) => a.id === labItemCommandId(c.id));
    if (!action) return c;
    const { shortcut: _declared, ...rest } = item;
    const bound = actionShortcuts(action)[0];
    return { ...c, item: bound ? { ...rest, shortcut: bound } : rest } as LabContribution;
  });
}

/** `header` as {@link withBoundShortcuts} shows it, kept current as commands register. On a server, where no
 *  command has registered, each item keeps the `shortcut` it declares. */
export function useBoundShortcuts(header: LabContribution[]): LabContribution[] {
  const registry = useActionsRegistry();
  const listed = () => registry?.list() ?? NO_ACTIONS;
  const actions = useSyncExternalStore(
    registry ? registry.subscribe : noSubscribe,
    listed,
    () => NO_ACTIONS,
  );
  return useMemo(() => withBoundShortcuts(header, actions), [header, actions]);
}

/** A lab region laid out as foldable sections. */
export type LabSectionRegion = 'sidebar' | 'aside';

function useLabSectionFolds(region: LabSectionRegion) {
  const [collapsedSections, setFolds] = usePersistedState<Record<string, boolean>>(
    `lk-lab-${region}-folds`,
    {},
    { scope: 'lab' },
  );
  const setSectionCollapsed = useCallback(
    (key: string, collapsed: boolean) => setFolds((folds) => withOwn(folds, key, collapsed)),
    [setFolds],
  );
  return { collapsedSections, setSectionCollapsed };
}

/** Sets the persisted fold of a section by its contribution ID in the current lab. */
export function useSetLabSectionCollapsed(
  region: LabSectionRegion,
): (key: string, collapsed: boolean) => void {
  return useLabSectionFolds(region).setSectionCollapsed;
}

function LabSections({ contributions, region }: LabRegionProps & { region: LabSectionRegion }) {
  const lab = useLabChromeContext();
  const { collapsedSections, setSectionCollapsed } = useLabSectionFolds(region);
  const ctx = useMemo(
    () => ({ ...lab, collapsedSections, setSectionCollapsed }),
    [lab, collapsedSections, setSectionCollapsed],
  );
  const [heights, setHeights] = usePersistedState<Record<string, number>>(
    `lk-lab-${region}-heights`,
    {},
    { scope: 'lab' },
  );
  return (
    <SidebarPanes
      contributions={contributionsIn(contributions, region)}
      ctx={ctx}
      region={region}
      heights={heights}
      onHeightChange={(id, h) => setHeights((prev) => withOwn(prev, id, h))}
    />
  );
}

/** `record` with `key` set to `value`, as a key of its own whatever it is named, `__proto__` included. */
function withOwn<T>(record: Readonly<Record<string, T>>, key: string, value: T): Record<string, T> {
  const next = { ...record };
  setOwn(next, key, value);
  return next;
}

/** The lab's sidebar sections. Fold state is a lab-scoped persisted value, so it
 *  survives a reload in a stored lab and lasts the session in an unstored one. */
export function LabSidebarRegion({ contributions }: LabRegionProps) {
  return <LabSections contributions={contributions} region="sidebar" />;
}

/** The lab's aside sections, on the far side of the workspace from the sidebar.
 *  Fold state persists the way the sidebar's does. */
export function LabAsideRegion({ contributions }: LabRegionProps) {
  return <LabSections contributions={contributions} region="aside" />;
}

/** The lab's readouts, in the shell footer below the workspace. */
export function LabFooterRegion({ contributions }: LabRegionProps) {
  const ctx = useLabChromeContext();
  return (
    <StatusRegion
      region="footer"
      contributions={contributionsIn(contributions, 'footer')}
      ctx={ctx}
    />
  );
}
