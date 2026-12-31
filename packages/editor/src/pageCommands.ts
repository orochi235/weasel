import { ActionDisabledReason } from '@weasel-js/routing';
import { useCommand } from '@weasel-js/routing/react';
import { pref } from '@weasel-js/prefs';
import { menuRun, type MenuRuns } from './menuBar';
import type { DocPages } from './usePages';
import type { MenuDef } from '@weasel-js/routing';

/**
 * The params the page commands read under their default ids (`PAGE_COMMANDS`), merged into routing's
 * `ActionParamSchema` so a binding or a trigger naming them is typed. An app registering them under a prefix of its
 * own declares its ids the same way.
 */
declare module '@weasel-js/routing' {
  interface ActionParamSchema {
    /** The page's id; the shown page when absent. */
    'page.delete': { page?: string };
    /** The page's id; the shown page when absent. */
    'page.setup': { page?: string };
  }
}

/** The ids the page commands register under, and the page tab's context menu's. */
export interface PageCommandIds {
  readonly add: string;
  readonly remove: string;
  readonly setup: string;
  readonly next: string;
  readonly previous: string;
  /** The context menu a page tab opens. */
  readonly tabMenu: string;
}

/** The page commands' ids under `prefix`: `<prefix>.add`, `.delete`, `.setup`, `.next`, `.previous`, and the tab
 *  menu `<prefix>.tab`. An app picks its own prefix, so two editors' page commands can sit in one registry. */
export function pageCommandsFor(prefix: string): PageCommandIds {
  return {
    add: `${prefix}.add`,
    remove: `${prefix}.delete`,
    setup: `${prefix}.setup`,
    next: `${prefix}.next`,
    previous: `${prefix}.previous`,
    tabMenu: `${prefix}.tab`,
  };
}

/** The page commands' ids under the default prefix, `page`. */
export const PAGE_COMMANDS: PageCommandIds = pageCommandsFor('page');

/** Which page commands a menu lists beyond add, delete, next and previous. */
export interface PageMenuOptions {
  /** List Page Setup, registered by `usePageSetupCommand`. */
  setup?: boolean;
}

/** A page tab's context menu: Page Setup when `setup`, then Delete Page. Its items are handed the tab's page as
 *  `params.page`. */
export function pageTabMenusFor(ids: PageCommandIds = PAGE_COMMANDS, options: PageMenuOptions = {}): readonly MenuDef[] {
  const remove = pref.group('', { remove: pref.action(ids.remove) });
  return [{
    id: ids.tabMenu,
    menu: pref.group('', options.setup ? { setup: pref.group('', { setup: pref.action(ids.setup) }), remove } : { remove }),
  }];
}

/** A Page menu for the menu bar's `page` title: Page Setup when `setup`, then add and delete, then previous and next. */
export function pageMenuFor(ids: PageCommandIds = PAGE_COMMANDS, options: PageMenuOptions = {}): MenuRuns {
  const runs: MenuRuns = {};
  if (options.setup) runs.setup = menuRun({ setup: ids.setup });
  runs.edit = menuRun({ add: ids.add, remove: ids.remove });
  runs.go = menuRun({ previous: ids.previous, next: ids.next });
  return runs;
}

/** What {@link usePageCommands} takes. */
export interface PageCommandOptions {
  /** The ids to register under. Default {@link PAGE_COMMANDS}. */
  ids?: PageCommandIds;
  /** Runs Add Page in place of adding a blank page after the shown one, such as opening a dialog of page kinds. */
  add?: () => void;
  /** Add Page's label. Default "Add Page". */
  addLabel?: string;
  /** Runs before Delete Page takes page `id`, once the delete is sure to happen: leaving an open mode, say, so it
   *  keeps its work in an undo entry of its own. */
  beforeRemove?: (id: string) => void;
}

/** The page a command acts on: the tab it was opened from (`params.page`), else the shown page. */
function targetOf(pages: DocPages, params?: Readonly<Record<string, unknown>>): string | null {
  const page = params?.page;
  return typeof page === 'string' ? page : pages.shown?.id ?? null;
}

/**
 * Register the page commands on the nearest `<ActionsProvider>`: Add Page, Delete Page (of `params.page`, else the
 * shown page), and Next and Previous Page on Page Down and Page Up.
 */
export function usePageCommands(pages: DocPages, options: PageCommandOptions = {}): void {
  const { ids = PAGE_COMMANDS, add, addLabel = 'Add Page', beforeRemove } = options;
  useCommand(ids.add, addLabel, () => { if (add) add(); else pages.add(); });
  useCommand(ids.remove, 'Delete Page', (params) => {
    const id = targetOf(pages, params);
    if (id === null || pages.removable(id) !== true) return;
    beforeRemove?.(id);
    pages.remove(id);
  }, { enabled: (params) => {
    const id = targetOf(pages, params);
    return id === null ? ActionDisabledReason.NotApplicable : pages.removable(id);
  } });
  useCommand(ids.next, 'Next Page', () => pages.step(1), { keys: { spec: { kind: 'key', key: 'PageDown' }, opts: { id: `${ids.next}.key` } } });
  useCommand(ids.previous, 'Previous Page', () => pages.step(-1), { keys: { spec: { kind: 'key', key: 'PageUp' }, opts: { id: `${ids.previous}.key` } } });
}

/** Register Page Setup…, which runs `open` on `params.page`, else the shown page. `NotApplicable`, and `open` is not
 *  run, when that page is no longer in the document. */
export function usePageSetupCommand(pages: DocPages, open: (id: string) => void, ids: PageCommandIds = PAGE_COMMANDS): void {
  const present = (params?: Readonly<Record<string, unknown>>): string | null => {
    const id = targetOf(pages, params);
    return pages.placed.some((page) => page.id === id) ? id : null;
  };
  useCommand(ids.setup, 'Page Setup…', (params) => {
    const id = present(params);
    if (id !== null) open(id);
  }, { enabled: (params) => (present(params) === null ? ActionDisabledReason.NotApplicable : true) });
}
