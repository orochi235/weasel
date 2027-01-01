import { prefRootConditionReader } from '@weasel-js/prefs-kernel/internal';
import type { MenuEntry } from '@weasel-js/menu';
import {
  isBuiltinPref, isPrefLeaf, isPrefSection, ROOT_PREF_STATUS, prefAliasedLeaf, prefAliasTarget, prefConditionHolds, prefLeafAt, prefLeafLacks,
  prefLeafPathsIn, prefOwnerAt, prefSectionOwner, prefStatusIn, prefStatusUnder, prefSwitchOf, prefValueAt, resolveOrder, resolvePrefGroupConditions,
  type PrefOwner, type PrefStatus,
  type PrefAction, type PrefActions, type PrefBoolean, type PrefColor, type PrefEnum, type PrefGroup,
  type PrefField, type PrefGroupAs, type PrefLeaf, type PrefList, type PrefMap, type PrefNumber, type PrefObject,
  type PrefPaint, type PrefQuantity, type PrefSection, type PrefString, type PrefUnion,
} from '@weasel-js/prefs-schema';
import { actionItems, type ActionItem } from '../interactions/actions/actionItems';
import { actionItemShortcuts, type ActionShortcut } from '../interactions/actions/actionShortcuts';
import { ActionDisabledReason, type Action } from '../interactions/actions/action';
import { checkActive, warnThrew, type ActionEnabledResult } from '../interactions/actions/actionEnabled';
import { eligibleViewFor, enabledFor, withRunParams } from '../interactions/actions/runGates';
import { actionSettingsParams, readActionSettings } from '../interactions/actions/actionSettings';
import { isDev } from '@weasel-js/registry';
import { itemsNamed } from './itemsNamed';
import { sep, tidy, withReason } from './separators';
import { booleanRows, colorRows, enumRows, numberRows, quantityRows, stringRows } from './valueRows';
import { partSeparators } from './pickMenu';
import type { MenuDef, MergedMenuDef } from './types';
import {
  fieldRows, listRows, mapRows, objectRows, paintRows, submenu, unionRows, type MenuDraw,
} from './compoundRows';
import { holdsIn, through, type Ctx, type MenuSources } from './menuContext';
import type { Point } from '@weasel-js/geom';

export type { MenuCustomAt, MenuSources } from './menuContext';

type Children = Record<string, PrefLeaf | PrefGroup | PrefSection>;

const SUBMENU_AS: ReadonlySet<PrefGroupAs | undefined> = new Set(['menu', 'page', 'tab', 'panel']);
const noop = () => {};
const withAccess = (access?: string): { access?: string } => (access ? { access } : {});

/** What an `action` leaf says of its row over the registered action's own. */
type ActionOwn = Pick<PrefAction, 'access' | 'shortcut' | 'icon' | 'activeIf' | 'grade' | 'keepOpen' | 'radio' | 'current'>;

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

function menuRunState(src: MenuSources, action: Action, params: Record<string, unknown>, deps: ReturnType<MenuSources['depsFor']>): ActionEnabledResult {
  const state = src.runState?.(action, params);
  if (state) return state;
  try {
    return withRunParams(action, params, (resolved) => src.eligible?.(action, eligibleViewFor(action, resolved)) === false
      ? { enabled: false }
      : enabledFor(action, deps, resolved));
  } catch (err) {
    warnThrew('enabled', action, err, 'disabled');
    return { enabled: false, reason: ActionDisabledReason.PredicateThrew };
  }
}

function itemOf(ctx: Ctx, it: ActionItem, key: string, label: string, off: boolean, own: ActionOwn = {}): MenuEntry {
  const deps = ctx.src.depsFor(it.action);
  const params = { ...ctx.params, ...it.params, ...(ctx.at ? { world: ctx.at } : {}) };
  const { enabled, reason } = menuRunState(ctx.src, it.action, params, deps);
  const why = !off && reason !== undefined ? { disabledReason: reason } : {};
  if (it.action.settings) return settingsOf(ctx, it, params, key, label, off || !enabled, why, own);
  return {
    kind: 'item',
    key,
    label,
    ...shownOf(it, own),
    disabled: off || !enabled,
    ...why,
    ...(own.keepOpen === undefined ? {} : { keepOpen: own.keepOpen }),
    ...(own.radio === undefined ? {} : { radio: own.radio }),
    ...(own.current === undefined ? {} : { current: own.current }),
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
  const state = off || ctx.forms.has(it.action.id) ? null : read();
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
    entry: undefined,
    inside: new Set(),
    forms: new Set([...ctx.forms, it.action.id]),
    src: { ...ctx.src, values, mixedAt: (path) => mixed.has(path), onChange, over: settings.schema },
    roots: [settings.schema],
    read: prefRootConditionReader((path, from) => (from === 'item' ? undefined : values(path))),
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

function actionRows(ctx: Ctx, leaf: PrefAction, key: string, off: boolean): MenuEntry[] {
  const own = leaf.label || leaf.name;
  if (leaf.action === undefined) {
    // A menu holds no code, so it can be saved as data: a leaf with only `run` is a dead row.
    if (!own) return [];
    if (isDev()) console.warn(`weasel: menu row "${key}" names no registered action, so it does nothing`);
    return [{ kind: 'item', key, label: own, disabled: true, run: noop }];
  }
  const items = itemsNamed(ctx.byId, leaf.action);
  if (items.length === 1) return [itemOf(ctx, items[0]!, key, own || items[0]!.label, off, leaf)];
  // What the leaf says of one row, its icon, shortcut, and letter, is each variant's own to say; the rest holds for all.
  const { access: _access, icon: _icon, shortcut: _shortcut, ...all } = leaf;
  return items.map((it) => itemOf(ctx, it, `${key}/${it.key}`, it.label, off, all));
}

/** What tells `it`'s row from every other action's: its action's id, a `/` in it escaped, then its variant's part. Its
 *  `key` does not, where an action is registered under another's variant key. */
function itemRowKey({ key, action }: ActionItem): string {
  const id = action.id.replace(/[~/]/g, (c) => (c === '/' ? '~1' : '~0'));
  return key === action.id ? id : `${id}/${key.slice(action.id.length + 1)}`;
}

/** The items of an `actions` leaf's group, in registry order but for the keys its `order` names, which lead. */
function groupItems(ctx: Ctx, leaf: PrefActions): ActionItem[] {
  const items = ctx.src.actions().filter((a) => a.group === leaf.group).flatMap(actionItems);
  return resolveOrder(items, leaf.order, 'end', (it) => it.key);
}

/** The schemas an alias or a `field` leaf names a leaf of. */
const schemasOf = ({ src, roots }: Ctx): readonly (PrefGroup | PrefSection)[] => (src.over ? [src.over] : roots);

/** `key` names the row; `path` is where its value lives, which differs from
 *  `key` only for a leaf reached through an alias. `owner` is the leaf, as the owner of what it holds. */
function leafRows(ctx: Ctx, leaf: PrefLeaf, key: string, path: string, owner: PrefOwner): MenuEntry[] {
  const off = ctx.readout === true || !owner.status.enabled || ctx.src.disabledAt?.(key) === true || ctx.src.disabledAt?.(path) === true;
  const rows = rowsOf(ctx, leaf, key, path, owner, off);
  return off ? withReason(rows, leaf.disabledReason) : rows;
}

function rowsOf(ctx: Ctx, leaf: PrefLeaf, key: string, path: string, owner: PrefOwner, off: boolean): MenuEntry[] {
  const compound = (rows: (draw: MenuDraw) => MenuEntry[]) => (ctx.src.values ? rows(drawIn({ ...ctx, inside: new Set([...ctx.inside, path]) }, ctx.src.values, leaf, path, owner)) : []);
  const lacks = prefLeafLacks(leaf);
  if (lacks !== undefined) {
    if (isDev()) console.warn(`weasel: menu row "${key}" is a leaf of kind "${leaf.kind}" with no "${lacks}", so it does nothing`);
    return [{ kind: 'item', key, label: leaf.name, disabled: true, run: noop }];
  }
  switch (leaf.kind) {
    case 'action': return actionRows(ctx, leaf as PrefAction, key, off);
    case 'actions': return groupItems(ctx, leaf as PrefActions).map((it) => itemOf(ctx, it, `${key}/${itemRowKey(it)}`, it.label, off));
    case 'boolean': return booleanRows(ctx.src, leaf as PrefBoolean, key, path, off);
    case 'enum': {
      const rows = enumRows(ctx.src, leaf as PrefEnum, key, path, off);
      // Radio rows carry no name, so an entry's sit in a submenu that says which entry they set.
      return key === ctx.entry && !(leaf as PrefEnum).readout ? submenu(key, leaf, rows) : rows;
    }
    case 'number': return numberRows(ctx.src, leaf as PrefNumber, key, path, off);
    case 'quantity': return quantityRows(ctx.src, leaf as PrefQuantity, key, path, off);
    case 'color': return colorRows(ctx.src, leaf as PrefColor, key, path, off);
    case 'string': return stringRows(ctx.src, leaf as PrefString, key, path, off);
    case 'object': return ctx.src.mixedAt?.(path) ? [] : compound((draw) => objectRows(draw, leaf as PrefObject, key, path));
    case 'list': return ctx.src.mixedAt?.(path) ? [] : compound((draw) => listRows(draw, leaf as PrefList, key, path));
    case 'map': return ctx.src.mixedAt?.(path) ? [] : compound((draw) => mapRows(draw, leaf as PrefMap, key, path));
    case 'union': return ctx.src.mixedAt?.(path) ? [] : compound((draw) => unionRows(draw, leaf as PrefUnion, key, path));
    case 'field': return compound((draw) => fieldRows(draw, leaf as PrefField, key, path));
    case 'paint': return compound((draw) => paintRows(draw, leaf as PrefPaint, key, path));
    case 'separator': return [sep(key)];
    case 'label':
      return [{ kind: 'item', key, label: leaf.name, ...withAccess(leaf.access), disabled: true, run: noop }];
    case 'alias': {
      const alias = leaf as Parameters<typeof prefAliasTarget>[0];
      const overs = schemasOf(ctx);
      const holding = (p: string) => overs.find((over) => prefLeafAt(over, p) !== undefined);
      const target = prefAliasTarget(alias, (p) => {
        const over = holding(p);
        return over && prefLeafAt(over, p);
      });
      // One that leads back to a leaf it sits in shows nothing, as a loop of aliases does.
      if (target && ctx.inside.has(target.path)) return [];
      // The target's own conditions, and those of the groups it sits in, hold its alias too.
      const shown = target && prefOwnerAt(holding(target.path)!, target.path, holdsIn(ctx));
      if (!target || !shown!.status.shown) return [];
      // The target's switch stays live, but for an alias itself disabled, which disables all of it.
      return leafRows(ctx, prefAliasedLeaf(alias, target.leaf), key, target.path, off ? DISABLED_OWNER : shown!);
    }
    default: {
      const { values, onChange, customRows } = ctx.src;
      if (isBuiltinPref(leaf) || !customRows || !values) return [];
      return [...customRows(leaf, { key, path, disabled: off, values, ...(onChange ? { onChange } : {}) })];
    }
  }
}

/** What the compound `leaf` at `path` draws its parts with, `owner` being that leaf. */
function drawIn(ctx: Ctx, values: (path: string) => unknown, leaf: PrefLeaf, path: string, owner: PrefOwner): MenuDraw {
  const { onChange } = ctx.src;
  const within = (readout: unknown): Ctx => (readout === true ? { ...ctx, readout: true } : ctx);
  const inLeaf = within((leaf as { readout?: boolean }).readout);
  const off = inLeaf.readout === true || !owner.status.enabled || ctx.src.disabledAt?.(path) === true;
  return {
    roots: schemasOf(ctx),
    access: { values, ...(onChange ? { onChange } : {}) },
    off,
    ownOff: off || owner.switchOf !== undefined,
    fieldOff: (at) => inLeaf.readout === true || ctx.src.disabledAt?.(at) === true || !prefStatusIn(owner, at, holdsIn(ctx)).enabled,
    entry: (item, at, access) => {
      const inner = through(inLeaf, access, at);
      const sits = prefStatusIn(owner, at, holdsIn(ctx));
      // An item is drawn with its entry, so of its conditions only its `enableIf` is asked.
      const node = { enableIf: item.enableIf };
      const status = prefStatusUnder(sits, node, holdsIn(inner));
      return leafRows(inner, item, at, at, { node, status, above: sits, entry: at, ...withSwitch(prefSwitchOf(owner, at)) });
    },
    fields: (fields, access, variant) => {
      const inner = through(variant?.readout ? within(true) : inLeaf, access);
      const holder = variant ? prefSectionOwner(owner, variant, prefLeafPathsIn(fields, path), holdsIn(inner)) : owner;
      return tidy(groupRows(inner, fields, path, holder));
    },
  };
}

const DISABLED: PrefStatus = { ...ROOT_PREF_STATUS, enabled: false };
/** The owner of what is disabled whole, with no switch to spare. */
const DISABLED_OWNER: PrefOwner = { node: {}, status: DISABLED, above: DISABLED };

const withSwitch = (switchOf: PrefOwner | undefined): { switchOf?: PrefOwner } => (switchOf ? { switchOf } : {});
const withEntry = ({ entry }: PrefOwner): { entry?: string } => (entry === undefined ? {} : { entry });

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
    if (isPrefLeaf(node)) {
      const sits = prefStatusIn(owner, valueKey, holds);
      const status = prefStatusUnder(sits, node, holds);
      if (!status.shown) continue;
      const owns: PrefOwner = { node, status, above: sits, ...withEntry(owner), ...withSwitch(prefSwitchOf(owner, valueKey)) };
      out.push(...leafRows(ctx, node, valueKey, valueKey, owns));
      continue;
    }
    const section = isPrefSection(node);
    const path = section ? prefix : valueKey;
    const kids: Children = section ? node.members : node.children;
    const inner: PrefOwner = section
      ? prefSectionOwner(owner, node, prefLeafPathsIn(node.members, prefix), holds)
      : { node, status: prefStatusUnder(owner.status, node, holds), above: owner.status, ...withEntry(owner) };
    if (!inner.status.shown) continue;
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
    inside: new Set(),
    forms: new Set(),
  };
  const seps = partSeparators(roots);
  return tidy(roots.flatMap((root, i) => (i === 0 ? rootRows(ctx, root) : [sep(seps[i - 1]!), ...rootRows(ctx, root)])));
}
