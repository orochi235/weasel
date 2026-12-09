import { pref, type PrefGroup } from '@weasel-js/prefs';
import { getOwn, setOwn } from '@weasel-js/registry';

/** A menu's runs: each is a group of items, set off from the next by a separator. */
export type MenuRuns = Record<string, PrefGroup>;

/** What each menu title holds, by the title's key. A title with no entry is left off the bar unless it is `always`. */
export type MenuContributions = Readonly<Record<string, MenuRuns | undefined>>;

/** A title on the menu bar. */
export interface MenuTitle {
  /** The key its contribution is filed under; not an array index such as `'2026'`. */
  key: string;
  title: string;
  /** The access letter that opens it. */
  access?: string;
  /** Shown even when nothing is contributed to it. */
  always?: boolean;
}

/** File and Edit, always shown; then View, Format, Arrange, and Page, each shown once something is contributed. */
export const EDITOR_MENU_TITLES: readonly MenuTitle[] = [
  { key: 'file', title: 'File', access: 'f', always: true },
  { key: 'edit', title: 'Edit', access: 'e', always: true },
  { key: 'view', title: 'View', access: 'v' },
  { key: 'format', title: 'Format', access: 'o' },
  { key: 'arrange', title: 'Arrange', access: 'a' },
  { key: 'page', title: 'Page', access: 'p' },
];

/** A run of menu items from `{ key: actionId }`. A bare id lists every variant its action has. */
export function menuRun(ids: Readonly<Record<string, string>>): PrefGroup {
  return pref.group('', Object.fromEntries(Object.entries(ids).map(([key, id]) => [key, pref.action(id)])));
}

/** A menu title over `runs`. */
export function menu(title: string, runs: MenuRuns, access?: string): PrefGroup {
  return pref.group(title, runs, { as: 'menu', ...(access !== undefined ? { access } : {}) });
}

/** The menu bar `MenuBar` draws: a menu per title in `titles` order, from what `contributions` files under each.
 *  A contribution whose key no title names is left out. Throws on a title whose key is an array index (`'2026'`), which
 *  an object lists ahead of every other key, so the bar could not keep `titles` order. */
export function editorMenuBar(
  contributions: MenuContributions,
  titles: readonly MenuTitle[] = EDITOR_MENU_TITLES,
): PrefGroup {
  const menus: Record<string, PrefGroup> = {};
  for (const { key, title, access, always } of titles) {
    if (isArrayIndex(key)) {
      throw new Error(`editorMenuBar: the menu title key "${key}" is a number, which would list it ahead of the others; give it a key that is not one`);
    }
    const runs = getOwn(contributions, key);
    if (runs !== undefined || always) setOwn(menus, key, menu(title, runs ?? {}, access));
  }
  return pref.group('Menu bar', menus, { as: 'bar' });
}

const isArrayIndex = (key: string): boolean => /^(?:0|[1-9]\d*)$/.test(key) && Number(key) < 2 ** 32 - 1;
