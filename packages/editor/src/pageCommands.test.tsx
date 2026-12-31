import { act, renderHook } from '@testing-library/react';
import { createPageRun, createScene, pagesOf, type RectPose } from '@weasel-js/core';
import { ActionDisabledReason, dynamicActionId, type ActionsRegistry } from '@weasel-js/routing';
import { ActionsProvider, DepRegistryProvider, useActionsRegistry } from '@weasel-js/routing/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import {
  PAGE_COMMANDS, pageCommandsFor, pageMenuFor, pageTabMenusFor, usePageCommands, usePageSetupCommand,
  type PageCommandOptions,
} from './pageCommands';
import { usePages } from './usePages';

const VIEW = { x: 0, y: 0, scale: { x: 1, y: 1 } };
const DIMS = { width: 800, height: 600 };
const wrapper = ({ children }: { children: ReactNode }) => (
  <DepRegistryProvider><ActionsProvider>{children}</ActionsProvider></DepRegistryProvider>
);

function setup(options: PageCommandOptions = {}, open?: (id: string) => void) {
  const scene = createScene<object, 'main', RectPose>({ systemLayers: [{ id: 'main' }] });
  createPageRun(scene, [{ id: 'a', width: 100, height: 100 }, { id: 'b', width: 100, height: 100 }]);
  let registry: ActionsRegistry | null = null;
  function Commands({ withSetup }: { withSetup: boolean }) {
    const pages = usePages(scene, VIEW, DIMS, () => {});
    usePageCommands(pages, options);
    registry = useActionsRegistry();
    return withSetup && open ? <SetupCommand pages={pages} /> : null;
  }
  function SetupCommand({ pages }: { pages: ReturnType<typeof usePages> }) {
    usePageSetupCommand(pages, open!, options.ids);
    return null;
  }
  renderHook(() => null, { wrapper: ({ children }) => wrapper({ children: <><Commands withSetup={open !== undefined} />{children}</> }) });
  const reg = () => registry as unknown as ActionsRegistry;
  const trigger = (id: string, params?: Record<string, unknown>) => act(() => { reg().trigger(dynamicActionId(id), params); });
  const ids = () => pagesOf(scene)!.pages.map((p) => p.id);
  return { scene, reg, trigger, ids };
}

describe('page commands', () => {
  it('delete the tab’s page, else the shown one, as one undo entry', () => {
    const { scene, trigger, ids } = setup();
    trigger(PAGE_COMMANDS.remove, { page: 'b' });
    expect(ids()).toEqual(['a']);
    act(() => { scene.undo(); });
    expect(ids()).toEqual(['a', 'b']);
    trigger(PAGE_COMMANDS.remove);
    expect(ids()).toEqual(['b']);
  });

  it('run beforeRemove on the page before deleting it, and not when the delete is refused', () => {
    const seen: string[][] = [];
    const { scene, trigger, ids } = setup({ beforeRemove: (id) => { seen.push([id, ...pagesOf(scene)!.pages.map((p) => p.id)]); } });
    trigger(PAGE_COMMANDS.remove, { page: 'a' });
    expect(seen).toEqual([['a', 'a', 'b']]);
    trigger(PAGE_COMMANDS.remove, { page: 'b' });
    expect(seen).toHaveLength(1);
    expect(ids()).toEqual(['b']);
  });

  it('add a page after the shown one, or run the host’s add under its own label', () => {
    const plain = setup();
    plain.trigger(PAGE_COMMANDS.add);
    expect(plain.ids()).toHaveLength(3);
    const add = vi.fn();
    const custom = setup({ add, addLabel: 'Add Page…' });
    custom.trigger(PAGE_COMMANDS.add);
    expect(add).toHaveBeenCalledOnce();
    expect(custom.ids()).toHaveLength(2);
    expect(custom.reg().list().find((a) => a.id === PAGE_COMMANDS.add)?.label).toBe('Add Page…');
  });

  it('register under the app’s prefix, Page Setup only where it is asked for', () => {
    const ids = pageCommandsFor('chart.page');
    const open = vi.fn();
    const { reg, trigger } = setup({ ids }, open);
    const listed = reg().list().map((a) => a.id).filter((id) => id.startsWith('chart.page.'));
    expect(listed.sort()).toEqual(['chart.page.add', 'chart.page.delete', 'chart.page.next', 'chart.page.previous', 'chart.page.setup']);
    trigger(ids.setup, { page: 'b' });
    expect(open).toHaveBeenCalledWith('b');
    expect(setup().reg().list().some((a) => a.id === PAGE_COMMANDS.setup)).toBe(false);
  });

  it('refuse Page Setup of a page deleted since its menu opened, rather than setting up the shown one', () => {
    const open = vi.fn();
    const { reg, trigger, ids } = setup({}, open);
    const enabled = (page: string) => reg().list().find((a) => a.id === PAGE_COMMANDS.setup)!.enabled!({} as never, undefined, undefined, { page });
    expect(enabled('b')).toBe(true);
    trigger(PAGE_COMMANDS.remove, { page: 'b' });
    expect(ids()).toEqual(['a']);
    expect(enabled('b')).toBe(ActionDisabledReason.NotApplicable);
    trigger(PAGE_COMMANDS.setup, { page: 'b' });
    expect(open).not.toHaveBeenCalled();
    trigger(PAGE_COMMANDS.setup);
    expect(open).toHaveBeenCalledWith('a');
  });

  it('list Page Setup in the menus only when asked', () => {
    expect(Object.keys(pageMenuFor())).toEqual(['edit', 'go']);
    expect(Object.keys(pageMenuFor(PAGE_COMMANDS, { setup: true }))).toEqual(['setup', 'edit', 'go']);
    const [plain] = pageTabMenusFor();
    const [withSetup] = pageTabMenusFor(pageCommandsFor('chart.page'), { setup: true });
    expect(plain!.id).toBe('page.tab');
    expect(Object.keys(plain!.menu.children)).toEqual(['remove']);
    expect(withSetup!.id).toBe('chart.page.tab');
    expect(Object.keys(withSetup!.menu.children)).toEqual(['setup', 'remove']);
  });
});
