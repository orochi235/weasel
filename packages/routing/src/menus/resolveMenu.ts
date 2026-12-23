import type { MenuEntry } from '@weasel-js/menu';
import {
  isBuiltinPref, isPrefLeaf, isPrefSection, ROOT_PREF_STATUS, prefAliasedLeaf, prefAliasTarget, prefConditionHolds, prefLeafAt,
  prefOwnerAt, prefStatusIn, prefStatusUnder, prefSwitchOf, prefValueAt, resolveOrder, resolvePrefGroupConditions,
  type PrefConditionJudge, type PrefOwner,
  type PrefAction, type PrefActions, type PrefBoolean, type PrefColor, type PrefConditionReader, type PrefEnum, type PrefGroup,
  type PrefField, type PrefGroupAs, type PrefLeaf, type PrefList, type PrefMap, type PrefNumber, type PrefObject,
  type PrefPaint, type PrefSection, type PrefString, type PrefUnion,
} from '@weasel-js/prefs-schema';
import type { Action } from '../interactions/actions/action';
import type { ActionDeps } from '../interactions/actions/invoker';
import type { UiOngoingControl } from '../interactions/dispatcher/dispatcherApi';
import { actionItems, type ActionItem } from '../interactions/actions/actionItems';
import { actionItemShortcuts, type ActionShortcut } from '../interactions/actions/actionShortcuts';
import { checkActive, checkEnabled, type ActionEnabledResult } from '../interactions/actions/actionEnabled';
import { actionSettingsParams, readActionSettings } from '../interactions/actions/actionSettings';
import { createWarnOnce, isDev } from '@weasel-js/registry';
import { sep, tidy, withReason } from './separators';
import { booleanRows, colorRows, enumRows, numberRows, stringRows } from './valueRows';
import { partSeparators } from './pickMenu';
import type { MenuDef, MergedMenuDef } from './types';
import {
  fieldRows, listRows, mapRows, objectRows, paintRows, unionRows, type MenuAccess, type MenuDraw,
} from './compoundRows';
import type { Point } from '@weasel-js/geom';

/** What resolving reads: the registered actions, each one's deps, how to run
 *  one, and the values behind the schema's value leaves. */
export interface MenuSources {
  actions(): readonly Action[];
  depsFor(action: Action): ActionDeps | undefined;
  /** Whether `action`'s `eligible` rule lets it run now. A row it refuses is disabled. Absent, every action may. */
  eligible?(action: Action): boolean;
  trigger(id: string, params?: Record<string, unknown>): boolean;
  /** Opens an ongoing action as the registry's `begin` does, which `trigger` never runs: a change in such an action's
   *  settings submenu opens it here and commits at once. Absent, that change goes to `trigger`. */
  begin?(id: string, params?: Record<string, unknown>): UiOngoingControl | null;
  /** The value at a leaf's dotted path. Booleans, enums, and numbers are left
   *  out of a menu without both this and `onChange`; colors, strings, objects,
   *  lists, maps, unions, fields and paints without this; and `showIf`/`enableIf`
   *  are checked only with it. */
  values?(path: string): unknown;
  onChange?(path: string, value: unknown): void;
  /** Told after a change in an action's settings submenu, which runs the action rather than `onChange`. What draws the
   *  menu resolves it again after either, since a value written can add or take away rows. */
  valuesChanged?(): void;
  /** The schema an `alias` leaf's `of` is read in. Default: the menu's own. */
  over?: PrefGroup | PrefSection;
  /** The rows of an app-defined leaf, which a menu otherwise leaves out. `values` and `onChange` read and write
   *  where the leaf sits, inside an object or a list entry as at the top. */
  customRows?(leaf: PrefLeaf, at: MenuCustomAt): readonly MenuEntry[];
}

/** Where {@link MenuSources.customRows} draws a leaf: the row key, the value's path, and how to reach it. */
export interface MenuCustomAt extends MenuAccess {
  key: string;
  path: string;
  disabled: boolean;
}

type Ctx = {
  src: MenuSources;
  byId: Map<string, Action>;
  /** The schemas drawn, each a contribution to the menu; an alias or a `field` in one may name a leaf of another. */
  roots: readonly PrefGroup[];
  read?: PrefConditionReader;
  at?: Point;
  params?: Record<string, unknown>;
  /** The path of the list or map entry the rows sit in, which a condition reading `from: 'item'` names its paths under. */
  entry?: string;
  /** The entry's item as the owner of the fields it draws, so its `enableIf` spares a field it reads. */
  itemOwner?: PrefOwner;
  /** The leaf drawn now as the owner of its fields, by its path: its own `enableIf` spares the field it reads, and
   *  where it is spared only on the way to an outer owner's switch, everything else in it stays disabled. */
  leafOwner?: { path: string; owner: PrefOwner };
};

type Children = Record<string, PrefLeaf | PrefGroup | PrefSection>;

const SUBMENU_AS: ReadonlySet<PrefGroupAs | undefined> = new Set(['menu', 'page', 'tab', 'panel']);
const noop = () => {};
const withAccess = (access?: string): { access?: string } => (access ? { access } : {});

/** What an `action` leaf says of its row over the registered action's own. */
type ActionOwn = Pick<PrefAction, 'access' | 'shortcut' | 'icon' | 'activeIf' | 'grade'>;

/** What a row shows of `it` besides its label and state: the leaf's words, `own`, where it has them, over the
 *  registered action's. */
function shownOf(it: ActionItem, own: ActionOwn) {
  const icon = own.icon ?? it.icon;
  const grade = own.grade ?? it.grade;
  const shortcut = own.shortcut ?? shortcutOf(it);
  return {
    ...withAccess(own.access),
    ...(icon ? { icon } : {}),
    ...(it.description ? { description: it.description } : {}),
    ...(grade ? { grade } : {}),
    ...(shortcut ? { shortcut } : {}),
  };
}

function itemOf(ctx: Ctx, it: ActionItem, key: string, label: string, off: boolean, own: ActionOwn = {}): MenuEntry {
  const deps = ctx.src.depsFor(it.action);
  const params = { ...ctx.params, ...it.params, ...(ctx.at ? { world: ctx.at } : {}) };
  const { enabled, reason }: ActionEnabledResult = ctx.src.eligible?.(it.action) === false
    ? { enabled: false }
    : checkEnabled(it.action, deps, ctx.at, params);
  const why = !off && reason !== undefined ? { disabledReason: reason } : {};
  if (it.action.settings) return settingsOf(ctx, it, params, key, label, off || !enabled, why, own);
  return {
    kind: 'item',
    key,
    label,
    ...shownOf(it, own),
    disabled: off || !enabled,
    ...why,
    checked: own.activeIf !== undefined && ctx.read
      ? prefConditionHolds(own.activeIf, ctx.read)
      : checkActive(it.action, deps, params),
    run: () => { ctx.src.trigger(it.action.id, params); },
  };
}

const shortcutOf = (it: ActionItem): string | ActionShortcut | undefined => {
  const shown = actionItemShortcuts(it);
  return typeof shown === 'string' ? shown : shown[0];
};

/** An action carrying settings as a submenu of its form's rows, read when the
 *  menu resolves; each change runs the action with the params it makes, an ongoing one as one whole edit. */
function settingsOf(
  ctx: Ctx, it: ActionItem, base: Record<string, unknown>, key: string, label: string, off: boolean,
  why: { disabledReason?: string }, own: ActionOwn,
): MenuEntry {
  const settings = it.action.settings!;
  const ongoing = it.action.invoker?.timing === 'ongoing';
  const read = () => readActionSettings(it.action, ctx.src.depsFor(it.action));
  const state = off ? null : read();
  // Read again after each change, so a later edit to a compound value builds on the earlier one.
  let now = state;
  let mixed = new Set(now?.mixed ?? []);
  const values = (path: string): unknown => (mixed.has(path) ? undefined : prefValueAt(now?.values, path));
  const onChange = (path: string, value: unknown): void => {
    const params = actionSettingsParams(settings, path, value, base);
    if (!params) return;
    // One opened and committed at once is one run and one undo step.
    if (ongoing && ctx.src.begin) ctx.src.begin(it.action.id, params)?.end('commit');
    else ctx.src.trigger(it.action.id, params);
    now = read();
    mixed = new Set(now?.mixed ?? []);
    ctx.src.valuesChanged?.();
  };
  const form: Ctx = {
    ...ctx,
    src: { ...ctx.src, values, onChange, over: settings.schema },
    roots: [settings.schema],
    read: (path, from) => (from === 'item' ? undefined : values(path)),
  };
  const entries = state ? rootRows(form, settings.schema) : [];
  return {
    kind: 'submenu',
    key,
    label,
    ...shownOf(it, own),
    ...(entries.length === 0 ? { disabled: true, ...why } : {}),
    entries,
  };
}

/** The items a registry key names: an action's (one per variant), or the one
 *  variant `id:variant` picks. */
function itemsNamed(ctx: Ctx, name: string): ActionItem[] {
  const action = ctx.byId.get(name);
  const variant = variantNamed(ctx, name);
  if (!action) return variant;
  if (variant.length) {
    warnCollision(`weasel: menu row "${name}" names both an action and a variant of "${variant[0]!.action.id}"; the action wins. Rename one.`, name);
  }
  return actionItems(action);
}

const warnCollision = createWarnOnce();

/** The variant `name` picks as `id:variant`, trying each colon, since an action id may hold one itself. */
function variantNamed(ctx: Ctx, name: string): ActionItem[] {
  for (let colon = name.indexOf(':'); colon > 0; colon = name.indexOf(':', colon + 1)) {
    const owner = ctx.byId.get(name.slice(0, colon));
    const hit = owner ? actionItems(owner).filter((it) => it.key === name) : [];
    if (hit.length) return hit;
  }
  return [];
}

function actionRows(ctx: Ctx, leaf: PrefAction, key: string, off: boolean): MenuEntry[] {
  const own = leaf.label || leaf.name;
  if (leaf.action === undefined) {
    // A menu holds no code, so it can be saved as data: a leaf with only `run` is a dead row.
    if (!own) return [];
    if (isDev()) console.warn(`weasel: menu row "${key}" names no registered action, so it does nothing`);
    return [{ kind: 'item', key, label: own, disabled: true, run: noop }];
  }
  const items = itemsNamed(ctx, leaf.action);
  if (items.length === 1) return [itemOf(ctx, items[0]!, key, own || items[0]!.label, off, leaf)];
  // What the leaf says of one row, its icon, shortcut, and letter, is each variant's own to say; the rest holds for all.
  const { access: _access, icon: _icon, shortcut: _shortcut, ...all } = leaf;
  return items.map((it) => itemOf(ctx, it, `${key}/${it.key}`, it.label, off, all));
}

/** The items of an `actions` leaf's group, in registry order but for the keys its `order` names, which lead. */
function groupItems(ctx: Ctx, leaf: PrefActions): ActionItem[] {
  const items = ctx.src.actions().filter((a) => a.group === leaf.group).flatMap(actionItems);
  return resolveOrder(items, leaf.order, 'end', (it) => it.key);
}

/** `key` names the row; `path` is where its value lives, which differs from
 *  `key` only for a leaf reached through an alias. */
function leafRows(ctx: Ctx, leaf: PrefLeaf, key: string, path: string, off: boolean): MenuEntry[] {
  const rows = rowsOf(ctx, leaf, key, path, off);
  return off ? withReason(rows, leaf.disabledReason) : rows;
}

function rowsOf(ctx: Ctx, leaf: PrefLeaf, key: string, path: string, off: boolean): MenuEntry[] {
  switch (leaf.kind) {
    case 'action': return actionRows(ctx, leaf as PrefAction, key, off);
    case 'actions': return groupItems(ctx, leaf as PrefActions).map((it) => itemOf(ctx, it, `${key}/${it.key}`, it.label, off));
    case 'boolean': return booleanRows(ctx.src, leaf as PrefBoolean, key, path, off);
    case 'enum': return enumRows(ctx.src, leaf as PrefEnum, key, path, off);
    case 'number': return numberRows(ctx.src, leaf as PrefNumber, key, path, off);
    case 'color': return colorRows(ctx.src, leaf as PrefColor, key, path, off);
    case 'string': return stringRows(ctx.src, leaf as PrefString, key, path, off);
    case 'object': return compound(ctx, (draw) => objectRows(draw, leaf as PrefObject, key, path, off));
    case 'list': return compound(ctx, (draw) => listRows(draw, leaf as PrefList, key, path, off));
    case 'map': return compound(ctx, (draw) => mapRows(draw, leaf as PrefMap, key, path, off));
    case 'union': return compound(ctx, (draw) => unionRows(draw, leaf as PrefUnion, key, path, off));
    case 'field': return compound(ctx, (draw) => fieldRows(draw, leaf as PrefField, key, path, off));
    case 'paint': return compound(ctx, (draw) => paintRows(draw, leaf as PrefPaint, key, path, off));
    case 'separator': return [sep(key)];
    case 'label':
      return [{ kind: 'item', key, label: leaf.name, ...withAccess(leaf.access), disabled: true, run: noop }];
    case 'alias': {
      const alias = leaf as Parameters<typeof prefAliasTarget>[0];
      const overs = ctx.src.over ? [ctx.src.over] : ctx.roots;
      const holding = (p: string) => overs.find((over) => prefLeafAt(over, p) !== undefined);
      const target = prefAliasTarget(alias, (p) => {
        const over = holding(p);
        return over && prefLeafAt(over, p);
      });
      // The target's own conditions, and those of the groups it sits in, hold its alias too.
      const owner = target && prefOwnerAt(holding(target.path)!, target.path, holdsIn(ctx));
      if (!target || !owner!.status.shown) return [];
      const { leafOwner: _alias, ...rest } = ctx;
      // Its fields are the target's, so the target's switch stays live, but for an alias itself disabled, which disables them all.
      const inner: Ctx = off ? rest : { ...rest, leafOwner: { path: target.path, owner: owner! } };
      return leafRows(inner, prefAliasedLeaf(alias, target.leaf), key, target.path, off || !owner!.status.enabled);
    }
    default: {
      const { values, onChange, customRows } = ctx.src;
      if (isBuiltinPref(leaf) || !customRows || !values) return [];
      return [...customRows(leaf, { key, path, disabled: off, values, ...(onChange ? { onChange } : {}) })];
    }
  }
}

/** `ctx` reading and writing through `access`, inside the list or map entry at `entry`. */
function through(ctx: Ctx, access: MenuAccess, entry = ctx.entry): Ctx {
  const { values, onChange } = access;
  const { onChange: _outer, ...src } = ctx.src;
  const { leafOwner: _drawn, ...rest } = ctx;
  return {
    ...rest,
    src: { ...src, values, ...(onChange ? { onChange } : {}) },
    entry,
    read: (p, from) => (from === 'item' ? (entry === undefined ? undefined : values(`${entry}.${p}`)) : values(p)),
  };
}

/** A compound leaf's rows, drawn in `ctx`; none where nothing reads its value. */
function compound(ctx: Ctx, rows: (draw: MenuDraw) => MenuEntry[]): MenuEntry[] {
  return ctx.src.values ? rows(drawIn(ctx, ctx.src.values)) : [];
}

/** What a compound leaf drawn in `ctx` draws its parts with. */
function drawIn(ctx: Ctx, values: (path: string) => unknown): MenuDraw {
  const { onChange } = ctx.src;
  return {
    roots: ctx.src.over && !isPrefSection(ctx.src.over) ? [ctx.src.over] : ctx.roots,
    access: { values, ...(onChange ? { onChange } : {}) },
    leaf: (leaf, key, access, off, entry) => {
      const inner = through(ctx, access, entry);
      if (entry === undefined) return leafRows(inner, leaf, key, key, off);
      // An item is drawn with its entry, so of its conditions only its `enableIf` is asked.
      const above = { ...ROOT_PREF_STATUS, enabled: !off };
      const node = { enableIf: leaf.enableIf };
      const status = prefStatusUnder(above, node, holdsIn(inner));
      return leafRows({ ...inner, itemOwner: { node, status, above, entry } }, leaf, key, key, !status.enabled);
    },
    fields: (fields, prefix, access, off) => {
      const { itemOwner, ...inner } = through(ctx, access);
      const status = { ...ROOT_PREF_STATUS, enabled: !off };
      const drawn = ctx.leafOwner?.path === prefix ? ctx.leafOwner.owner : undefined;
      const owner = drawn?.status.enabled === !off
        ? drawn
        : itemOwner?.status.enabled === !off
          ? itemOwner
          : { node: {}, status, above: status, ...(inner.entry ? { entry: inner.entry } : {}) };
      return tidy(groupRows(inner, fields, prefix, owner));
    },
  };
}

const withSwitch = (switchOf: PrefOwner | undefined): { switchOf?: PrefOwner } => (switchOf ? { switchOf } : {});

/** Whether a condition holds where `ctx` reads; every one does where nothing is read. */
const holdsIn = ({ read }: Ctx): PrefConditionJudge => (condition) => read === undefined || prefConditionHolds(condition, read);

/** The rows of `schema` at the top of a menu or a settings submenu, under the schema's own conditions. */
function rootRows(ctx: Ctx, schema: PrefGroup): MenuEntry[] {
  const root = resolvePrefGroupConditions(schema);
  const status = prefStatusUnder(ROOT_PREF_STATUS, root, holdsIn(ctx));
  if (!status.shown) return [];
  return tidy(groupRows(ctx, root.children, '', { node: root, status, above: ROOT_PREF_STATUS }));
}

/** `prefix` is the path the children's values sit under, and `rowPrefix` the key their rows sit under, which differ
 *  inside a section: its key names its rows but adds nothing to their paths. */
function groupRows(ctx: Ctx, children: Children, prefix: string, owner: PrefOwner, rowPrefix = prefix): MenuEntry[] {
  const holds = holdsIn(ctx);
  const out: MenuEntry[] = [];
  for (const [k, node] of Object.entries(children)) {
    const key = rowPrefix ? `${rowPrefix}.${k}` : k;
    const valueKey = prefix ? `${prefix}.${k}` : k;
    const path = !isPrefLeaf(node) && isPrefSection(node) ? prefix : valueKey;
    const sits = isPrefLeaf(node) ? prefStatusIn(owner, path, holds) : owner.status;
    const status = prefStatusUnder(sits, node, holds);
    if (!status.shown) continue;
    const disabled = !status.enabled;
    const inner: PrefOwner = { node, status, above: sits, ...(owner.entry ? { entry: owner.entry } : {}) };
    if (isPrefLeaf(node)) {
      const owns: PrefOwner = { ...inner, ...withSwitch(prefSwitchOf(owner, path)) };
      out.push(...leafRows({ ...ctx, leafOwner: { path, owner: owns } }, node, path, path, disabled));
      continue;
    }
    const kids: Children = isPrefSection(node) ? node.members : node.children;
    if (SUBMENU_AS.has(node.as)) {
      const entries = tidy(groupRows(ctx, kids, path, inner, key));
      if (entries.length) {
        out.push({ kind: 'submenu', key, label: node.name, ...(node.icon ? { icon: node.icon } : {}), ...withAccess(node.access), entries });
      }
    } else {
      out.push(sep(`${key}/<`), ...groupRows(ctx, kids, path, inner, key), sep(`${key}/>`));
    }
  }
  return out;
}

/**
 * Draw a prefs schema as menu entries. Action leaves become items from the
 * registry (one per variant for a parametric action), an `actions` leaf one
 * item per action in its group, a boolean a checked item, an enum radio
 * rows, and a number, a string and a color a row edited in place (all through `src.values`/`src.onChange`);
 * a color shows read-only, and a string as a disabled row, when it is a readout
 * or nothing writes it. A group drawn `as` a
 * `menu`, `page`, `tab`, or `panel` is a submenu, and any other group's rows
 * sit inline between separators, and so does a section, whose key adds nothing to its rows' paths. An object, a
 * list, a map, a union, and a field reference are each a submenu (see `compoundRows`), and a paint a color row while
 * it is solid or none; an app-defined leaf is drawn by `src.customRows`, and left out without it.
 * `at` is the world point the menu was opened at and reaches `enabled` and
 * every action's params; `params` go to every action, under its own.
 */
export function resolveSchemaMenu(
  schema: PrefGroup,
  src: MenuSources,
  at?: Point,
  params?: Record<string, unknown>,
): MenuEntry[] {
  return partsRows([schema], src, at, params);
}

/** Turn a menu into model entries; see {@link resolveSchemaMenu}. A merged menu's contributions are each drawn under
 *  their own root's conditions, with a separator between those that show anything. */
export function resolveMenu(
  def: MenuDef | MergedMenuDef,
  src: MenuSources,
  at?: Point,
  params?: Record<string, unknown>,
): MenuEntry[] {
  return partsRows('parts' in def ? def.parts : [def.menu], src, at, params);
}

function partsRows(roots: readonly PrefGroup[], src: MenuSources, at?: Point, params?: Record<string, unknown>): MenuEntry[] {
  const values = src.values;
  const ctx: Ctx = {
    src,
    byId: new Map(src.actions().map((a) => [a.id, a])),
    roots,
    read: values ? (path, from) => (from === 'item' ? undefined : values(path)) : undefined,
    at,
    params,
  };
  const seps = partSeparators(roots);
  return tidy(roots.flatMap((root, i) => (i === 0 ? rootRows(ctx, root) : [sep(seps[i - 1]!), ...rootRows(ctx, root)])));
}
