import type { MenuEntry, MenuItemEntry, MenuSubmenuEntry } from '@weasel-js/menu';
import { isPrefLeaf, type PrefGroup, type PrefLeaf, pref } from '@weasel-js/prefs';
import type { PrefIcon } from '@weasel-js/prefs-schema';
import { setOwn } from '@weasel-js/registry';
import { mergedMenuSchema, mergeMenuDefs } from '@weasel-js/routing';
import { SHORTCUT_SHEET_ID } from '@weasel-js/ui/components/ShortcutSheet';
import { MARKS_COMMAND, takesMarks } from '../annotations/records/labMarks';
import { headerMenuEntries, labMenuEntryCommandId } from '../chrome/headerMenuEntries';
import { type LabChromeContext, type LabContribution, labItemCommandId } from '../chrome/labTypes';
import { groupsOf } from '../chrome/regions/groupsOf';
import type { InstrumentList } from '../instrument/types';
import { MODES } from './labModes';

type Children = Record<string, PrefLeaf | PrefGroup>;

/** The menus a lab declares for its menu bar, with the values behind them. */
export interface LabMenus {
  /** A bar of groups drawn `as: 'menu'`, each a title on the lab's menu bar. Action leaves name
   *  commands registered in the lab, as `useCommand` from `<Lab>`'s children registers them. */
  schema: PrefGroup;
  /** Values behind the schema's boolean and enum leaves, by dotted path. */
  values?: Readonly<Record<string, unknown>>;
  onChange?: (path: string, value: unknown) => void;
}

/** What {@link labMenuBar} builds the bar from. */
export interface LabMenuBarInput {
  instruments: InstrumentList;
  addTrial: boolean;
  zoom: boolean;
  /** The lab's chrome contributions; its header items become rows in the Lab menu. */
  header: readonly LabContribution[];
  declared?: PrefGroup;
  /** End the Lab menu with the shortcut sheet's row. */
  shortcuts?: boolean;
  /** What a header menu whose entries are a function of the lab reads them with. Without it, such a menu has
   *  no rows in the Lab menu. */
  ctx?: LabChromeContext;
}

const isMenu = (node: PrefLeaf | PrefGroup | undefined): node is PrefGroup =>
  node !== undefined && !isPrefLeaf(node) && node.as === 'menu';

function addRows(instruments: InstrumentList): PrefLeaf | PrefGroup {
  const [only] = instruments;
  if (only && instruments.length === 1) return pref.action(`lab.add.${only.name}`);
  const rows: Children = {};
  instruments.forEach((i, n) => {
    rows[`t${n}`] = pref.action(`lab.add.${i.name}`);
  });
  return pref.group('Add trial', rows, { as: 'menu' });
}

function rowAppearance({ icon, access }: MenuItemEntry | MenuSubmenuEntry) {
  return {
    ...(icon === undefined ? {} : { icon: icon as PrefIcon }),
    ...(access === undefined ? {} : { access }),
  };
}

function actionRow(id: string, row: MenuItemEntry): PrefLeaf {
  const { label, keepOpen, radio, current } = row;
  return pref.action(id, {
    label,
    ...rowAppearance(row),
    ...(keepOpen === undefined ? {} : { keepOpen }),
    ...(radio === undefined ? {} : { radio }),
    ...(current === undefined ? {} : { current }),
  });
}

/** A header menu's rows as a schema: each row that runs something names the command `LabCommands` registers
 *  for it, a submenu is a menu of its own, and a separator starts a new section. */
function menuRows(id: string, entries: readonly MenuEntry[], keys: readonly string[]): Children {
  let at: Children = {};
  const sections = [at];
  for (const e of entries) {
    if (e.kind === 'separator') {
      at = {};
      sections.push(at);
    } else if (e.kind === 'item')
      setOwn(at, e.key, actionRow(labMenuEntryCommandId(id, [...keys, e.key]), e));
    else if (e.kind === 'submenu') {
      const rows = menuRows(id, e.entries, [...keys, e.key]);
      if (Object.keys(rows).length > 0)
        setOwn(at, e.key, pref.group(e.label, rows, { as: 'menu', ...rowAppearance(e) }));
    }
  }
  const filled = sections.filter((rows) => Object.keys(rows).length > 0);
  if (filled.length <= 1) return filled[0] ?? {};
  return Object.fromEntries(filled.map((rows, n) => [`~part${n}`, pref.group('', rows)]));
}

/** One section per run the header draws, in the header's order: a group, or an ungrouped item. */
function itemSections(contributions: readonly LabContribution[], ctx?: LabChromeContext): Children {
  const header = contributions.filter(
    (c): c is LabContribution & { region: 'header' } => c.region === 'header',
  );
  const sections: Children = {};
  groupsOf(header).forEach((g, n) => {
    const rows: Children = {};
    for (const c of g.entries) {
      if (!c.item) continue;
      if (c.item.kind !== 'menu') {
        rows[`c-${c.id}`] = pref.action(labItemCommandId(c.id));
        continue;
      }
      const entries = ctx ? headerMenuEntries(c.item, ctx) : c.item.entries;
      if (typeof entries === 'function') continue;
      const menu = menuRows(c.id, entries, []);
      if (Object.keys(menu).length > 0)
        rows[`c-${c.id}`] = pref.group(c.item.label, menu, { as: 'menu' });
    }
    if (Object.keys(rows).length > 0) sections[`~s${n}`] = pref.group('', rows);
  });
  return sections;
}

function labMenu({ instruments, addTrial, header, shortcuts, ctx }: LabMenuBarInput): PrefGroup {
  const children: Children = addTrial ? { '~add': addRows(instruments) } : {};
  const help: Children = shortcuts
    ? { '~help': pref.group('', { shortcuts: pref.action(SHORTCUT_SHEET_ID) }) }
    : {};
  return pref.group('Lab', { ...children, ...itemSections(header, ctx), ...help }, { as: 'menu' });
}

function viewMenu(zoom: boolean, marks: boolean): PrefGroup {
  const theme = pref.group(
    'Theme',
    Object.fromEntries(MODES.map(({ mode }) => [mode, pref.action(`lab.mode.${mode}`)])),
    { as: 'menu' },
  );
  const zoomSection: Children = zoom
    ? { '~zoom': pref.group('', { zoom: pref.action('lab.zoom') }) }
    : {};
  const marksSection: Children = marks
    ? { '~marks': pref.group('', { marks: pref.action(MARKS_COMMAND) }) }
    : {};
  return pref.group('View', { ...zoomSection, ...marksSection, '~theme': theme }, { as: 'menu' });
}

/** `builtIn` with each child the declared menu also names moved to a key of its own. A built-in row holds no value,
 *  so the declared row keeps its key, and with it the path its value is read and written at. */
function yielding(builtIn: PrefGroup, declared: PrefGroup): PrefGroup {
  const children: Children = {};
  for (const [key, node] of Object.entries(builtIn.children)) {
    let own = key;
    for (let n = 1; Object.hasOwn(declared.children, own) || Object.hasOwn(children, own); n++)
      own = `${key}~lk${n}`;
    Object.defineProperty(children, own, {
      value: node,
      enumerable: true,
      writable: true,
      configurable: true,
    });
  }
  return { ...builtIn, children };
}

function merged(
  id: string,
  builtIn: PrefGroup,
  declared: PrefLeaf | PrefGroup | undefined,
): PrefGroup {
  if (declared === undefined) return builtIn;
  if (!isMenu(declared)) {
    throw new Error(
      `[labkit] '${id}' in a lab's menus is a built-in menu: declare a group as: 'menu' to add to it, or use another key`,
    );
  }
  const defs = [yielding(builtIn, declared), declared].map((menu) => ({
    def: { id, menu },
    owner: null,
  }));
  const [one] = mergeMenuDefs(defs, null);
  if (!one) throw new Error(`[labkit] merging the '${id}' menu left no menu`);
  // The declared menu's own conditions hold over the whole merged menu, built-in rows included, as the declared
  // root's hold over the whole bar: the merge keeps only the built-in part's, which has none.
  const { showIf, enableIf } = declared;
  return {
    ...mergedMenuSchema(one),
    ...(showIf ? { showIf } : {}),
    ...(enableIf ? { enableIf } : {}),
  };
}

/**
 * The lab's menu bar as a schema: Lab (add trial and the header's item contributions), then the
 * menus the lab declares, then View (zoom, Marks in a lab whose instruments take marks, and color mode). A declared menu keyed `lab` or `view`
 * adds its rows to the built-in one, after a separator. The built-in menus' own rows are keyed with a leading
 * `~`, so every declared row keeps the path the menus' `values` and `onChange` know it by.
 */
export function labMenuBar(input: LabMenuBarInput): PrefGroup {
  const { lab, view, ...rest } = input.declared?.children ?? {};
  const children = {
    lab: merged('lab', labMenu(input), lab),
    ...rest,
    view: merged('view', viewMenu(input.zoom, takesMarks(input.instruments)), view),
  };
  // The declared root's own options, its conditions among them, hold over the whole bar.
  return input.declared ? { ...input.declared, children } : pref.group('', children);
}
