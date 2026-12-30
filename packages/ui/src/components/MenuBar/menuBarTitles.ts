import { getOwn, setOwn } from '@weasel-js/registry';
import { applyPrefConditions, isPrefLeaf, prefJudge, prefLeaves, type PrefGroup } from '@weasel-js/prefs';
import { accessLetter } from '@weasel-js/menu';
import { useDisabled } from '../Disabled';
import { barReader } from '../PrefsBar/barValues';

/** One stretch of a menu bar: a menu group's title, or a run of anything else, drawn as a bar. */
export type MenuBarPart =
  | { kind: 'menu'; key: string; name: string; access?: string; group: PrefGroup }
  | { kind: 'other'; key: string; schema: PrefGroup };

/** A menu bar schema's top-level children in order: each `as: 'menu'` group a title, and each consecutive run of
 *  anything else one `other`, holding those children under their own keys so their paths stay the bar's. Throws when
 *  two titles declare one access letter, compared as the keys are. */
export function menuBarTitles(schema: PrefGroup): MenuBarPart[] {
  const titles: MenuBarPart[] = [];
  const letters = new Map<string, string>();
  let run: PrefGroup['children'] | null = null;
  for (const [key, child] of Object.entries(schema.children)) {
    if (!isPrefLeaf(child) && child.as === 'menu') {
      const letter = accessLetter(child.access);
      if (letter !== undefined) {
        const holder = letters.get(letter);
        if (holder !== undefined) {
          throw new Error(`weasel: MenuBar titles "${holder}" and "${child.name}" both declare the access letter "${letter}". Give each title a letter of its own.`);
        }
        letters.set(letter, child.name);
      }
      run = null;
      titles.push({ kind: 'menu', key, name: child.name, ...(child.access ? { access: child.access } : {}), group: child });
      continue;
    }
    if (!run) {
      run = {};
      titles.push({ kind: 'other', key, schema: { name: '', children: run } });
    }
    setOwn(run, key, child);
  }
  return titles;
}

/** The titles and runs a menu bar draws as its conditions leave it, read as `Bar` reads them: a title whose
 *  `showIf` fails is left out, and the keys of those whose `enableIf` fails are in `disabled`. Each run keeps its
 *  place and key from the whole schema, so hiding an entry or a title between runs never re-keys one. */
export function shownMenuBar(
  schema: PrefGroup, read: (path: string) => unknown, over?: PrefGroup,
): { titles: MenuBarPart[]; disabled: ReadonlySet<string> } {
  const parts = menuBarTitles(schema);
  const { shown, disabled } = applyPrefConditions(schema, prefJudge(schema, read, undefined, over), { keepEmpty: true });
  if (!shown) return { titles: [], disabled };
  const titles: MenuBarPart[] = [];
  for (const part of parts) {
    if (part.kind === 'menu') {
      const group = getOwn(shown.children, part.key);
      if (group && !isPrefLeaf(group)) titles.push({ ...part, group });
      continue;
    }
    const children: PrefGroup['children'] = {};
    for (const key of Object.keys(part.schema.children)) {
      const child = getOwn(shown.children, key);
      if (child) setOwn(children, key, child);
    }
    if (Object.keys(children).length > 0) titles.push({ ...part, schema: { name: '', children } });
  }
  return { titles, disabled };
}

export function useShownMenuBar(schema: PrefGroup, read: (path: string) => unknown, over?: PrefGroup) {
  const off = useDisabled().disabled;
  const { titles, disabled } = shownMenuBar(schema, read, over);
  return { titles, disabled: off ? menuKeys(titles) : disabled };
}

function menuKeys(titles: readonly MenuBarPart[]): ReadonlySet<string> {
  return new Set(titles.flatMap((part) => part.kind === 'menu' ? [part.key] : []));
}

/** Which titles the bar draws and disables, including the surrounding Disabled scope. */
export function useMenuBarTitleStates(
  schema: PrefGroup, values?: Readonly<Record<string, unknown>>, over?: PrefGroup,
): { shown: ReadonlySet<string>; disabled: ReadonlySet<string> } {
  const { titles, disabled } = useShownMenuBar(schema, barReader(schema, values, over), over);
  return { shown: menuKeys(titles), disabled };
}

/** Which menu titles a `MenuBar` over `schema`, `values` and `over` draws, by key, and which of those it draws
 *  disabled: its conditions read as the bar reads them, so a control elsewhere that the menus also hold can tell
 *  whether the menus really offer it. A Disabled scope around the bar, which disables every title, is not read. */
export function menuBarTitleStates(
  schema: PrefGroup, values?: Readonly<Record<string, unknown>>, over?: PrefGroup,
): { shown: ReadonlySet<string>; disabled: ReadonlySet<string> } {
  const { titles, disabled } = shownMenuBar(schema, barReader(schema, values, over), over);
  return { shown: menuKeys(titles), disabled };
}

/** `values` with each leaf of the bar's `schema` outside `run` filled in as the bar reads it, so a run drawn as a bar
 *  of its own judges its conditions as the whole bar does, though its reads fall back to `run` and `over` alone. */
export function runValues(
  schema: PrefGroup, run: PrefGroup, values: Readonly<Record<string, unknown>> | undefined, read: (path: string) => unknown,
): Readonly<Record<string, unknown>> {
  const filled: Record<string, unknown> = { ...values };
  for (const path of prefLeaves(schema).keys()) {
    const top = path.split('.', 1)[0]!;
    if (!Object.hasOwn(run.children, top) && !Object.hasOwn(filled, path)) setOwn(filled, path, read(path));
  }
  return filled;
}

