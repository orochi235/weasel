/**
 * Every key live in an actions scope, as a shortcut sheet lists it: the tool
 * keys by tool set, the command keys by action group, and the keys held to
 * keep something on. Read from the bindings in force, so a rebound key reads
 * rebound and an unbound one is gone.
 */
import type { IconSpec } from '@weasel-js/icons';
import type { GestureSpec, KeyHeldSpec, ShortcutInput } from '@weasel-js/gestures';
import { getOwn } from '@weasel-js/registry';
import type { Action } from '../interactions/actions/action';
import { actionBindings } from '../interactions/actions/binding';
import { NO_OVERRIDES, overriddenBindings, type ResolvedBindingOverrides } from '../interactions/actions/bindingOverrides';
import { actionItemTitle, variantItemKey, type ActionItem } from '../interactions/actions/actionItems';
import { bindingShortcuts, boundParams, boundVariant, keySpecShortcuts } from '../interactions/actions/actionShortcuts';
import type { BindingOptions } from '../interactions/actions/bindingOpts';
import { TOOL_OFFHAND_ID } from '../interactions/actions/toolOffhand';
import { TOOL_ACTIVATE_ID, toolShortcutsOf } from './toolShortcuts';
import { groupTitleFor, toolIdsOf, type ToolSet } from './toolSet';
import type { AnyTool } from './types';

/** One line of a sheet: what it is, and the keys that reach it. */
export interface ShortcutRow {
  /** A tool's id, an action entry's key (`ActionItem.key`), or `<action>:<toolId>` for a held tool. */
  id: string;
  label: string;
  icon?: IconSpec;
  /** Every key bound to it, first the one a chip shows. Empty for a tool with none. */
  shortcuts: readonly ShortcutInput[];
}

/** A titled run of rows. */
export interface ShortcutGroup {
  /** The tool set's id, or the action group. */
  id: string;
  label: string;
  rows: readonly ShortcutRow[];
}

/** {@link describeShortcuts}'s result. */
export interface ShortcutsDescription {
  /** One group per tool set, then `other` for registered tools in none. Every tool is listed, keyed or not. */
  tools: readonly ShortcutGroup[];
  /** The actions a pressed key runs, by `Action.group` in first-registered order, ungrouped last as `other`. */
  commands: readonly ShortcutGroup[];
  /** What a key held down keeps on: a tool held on its key, or an action bound to `keyHeld`. */
  held: readonly ShortcutRow[];
}

/** What a sheet reads of a tool: its name and glyph, and the keys it binds to actions while live. */
export type ShortcutTool = Pick<AnyTool, 'presentation'> & Partial<Pick<AnyTool, 'bindings'>>;

/** Options for {@link describeShortcuts}. */
export interface DescribeShortcutsOptions {
  /** The tools registered, by id: what names and draws each tool's row, and the keys each binds to an action in
   *  `actions` while live. Absent, there are no tool rows, and a held tool reads as its id. */
  tools?: Readonly<Record<string, ShortcutTool>>;
  /** The sets the tool rows are grouped by, in order. A tool in two is listed in the first; sets sharing an id are
   *  one group, headed by the first label given. Tools in none follow under "Other tools", with the id `other`, which
   *  no set may take. */
  toolSets?: readonly ToolSet[];
  /** The binding overrides in force (an actions registry's `bindingOverrides()`), applied to the keys `tools` bind as
   *  they are when routed. The actions' own come from `list()` already overridden. */
  overrides?: ResolvedBindingOverrides;
}

const NONE: readonly ShortcutInput[] = Object.freeze([]);
const OTHER = 'other';


function toolRow(id: string, tool: ShortcutTool, keys: readonly ShortcutInput[] | undefined): ShortcutRow {
  const icon = tool.presentation?.icon;
  return { id, label: tool.presentation?.label ?? id, ...(icon ? { icon } : {}), shortcuts: keys ?? NONE };
}

function describeTools(
  actions: readonly Action[], tools: Readonly<Record<string, ShortcutTool>>, sets: readonly ToolSet[],
  toolBound: ReadonlyMap<string, readonly KeyBinding[]>,
): ShortcutGroup[] {
  const shown = Object.keys(tools).filter((id) => !tools[id]!.presentation?.hide);
  const keys = toolShortcutsOf(actions, shown, toolBound.get(TOOL_ACTIVATE_ID));
  const placed = new Set<string>();
  const groups = new Map<string, { label: string; rows: ShortcutRow[] }>();
  const take = (groupId: string, label: string, ids: readonly string[]): void => {
    const group = groups.get(groupId) ?? { label, rows: [] };
    groups.set(groupId, group);
    for (const id of ids) {
      if (placed.has(id) || !shown.includes(id)) continue;
      placed.add(id);
      group.rows.push(toolRow(id, getOwn(tools, id)!, getOwn(keys, id)));
    }
  };
  for (const set of sets) {
    if (set.id === OTHER) throw new Error(`describeShortcuts: a tool set may not be named "${OTHER}", the group of tools in no set`);
    take(set.id, set.label ?? groupTitleFor(set.id), toolIdsOf([set]));
  }
  take(OTHER, sets.length === 0 ? 'Tools' : 'Other tools', shown);
  return [...groups].filter(([, g]) => g.rows.length > 0).map(([id, g]) => ({ id, ...g }));
}

type KeyBinding = { spec: GestureSpec; opts?: BindingOptions<object> };

/** The rows `bindings` of `kind` give `action`: one per variant, whatever the action's timing, then the action itself
 *  for the bindings that pick no variant (every one, when it has none). A binding is listed under the variant it picks
 *  (`boundVariant`), the first whose params it carries, as the keymap shows it. */
function rowsOf(action: Action, bindings: readonly KeyBinding[], kind: 'key' | 'keyHeld'): ShortcutRow[] {
  const rows: ShortcutRow[] = [];
  const shown = bindings.filter((b) => b.spec.kind === kind && keySpecShortcuts(b.spec).length > 0);
  const picked = shown.map((b) => boundVariant(action, b.opts));
  const own = bindingShortcuts(action, shown.filter((_, i) => picked[i] === undefined), undefined, kind);
  if (own.length > 0) rows.push(entryRow({ key: action.id, action, label: action.label, icon: action.icon, tags: [] }, own));
  for (const v of action.variants ?? []) {
    const keys = bindingShortcuts(action, shown.filter((_, i) => picked[i] === v), undefined, kind);
    if (keys.length > 0) rows.push(entryRow({ key: variantItemKey(action.id, v.key), action, label: v.label, icon: v.icon ?? action.icon, tags: [] }, keys));
  }
  return rows;
}

function entryRow(item: ActionItem, shortcuts: readonly ShortcutInput[]): ShortcutRow {
  return { id: item.key, label: actionItemTitle(item), ...(item.icon ? { icon: item.icon } : {}), shortcuts };
}

/** A binding that holds a tool engaged while its key is down. */
export interface HeldToolBinding {
  spec: KeyHeldSpec;
  opts?: BindingOptions<object>;
}

/** The held-key bindings that engage each tool, by the id of the tool each one's params name, whatever its own id:
 *  those of `offhand` (the `tool.offhand` action), then those of `extra`, such as the ones tools declare for it. */
export function heldToolBindings(
  offhand: Action, extra: readonly { spec: GestureSpec; opts?: BindingOptions<object> }[] = [],
): ReadonlyMap<string, readonly HeldToolBinding[]> {
  const out = new Map<string, HeldToolBinding[]>();
  for (const { spec, opts } of [...actionBindings(offhand), ...extra]) {
    if (spec.kind !== 'keyHeld') continue;
    const { toolId } = boundParams(offhand, opts);
    if (typeof toolId !== 'string') continue;
    const held = out.get(toolId) ?? [];
    out.set(toolId, held);
    held.push({ spec, ...(opts ? { opts } : {}) });
  }
  return out;
}

/** A row per tool `offhand` holds on a key, its own or one `extra` binds to it, named for the tool. */
function heldTools(offhand: Action, tools: Readonly<Record<string, ShortcutTool>>, extra: readonly KeyBinding[]): ShortcutRow[] {
  const rows: ShortcutRow[] = [];
  for (const [toolId, bindings] of heldToolBindings(offhand, extra)) {
    const shortcuts = bindingShortcuts(offhand, bindings);
    if (shortcuts.length === 0) continue;
    const tool = getOwn(tools, toolId);
    rows.push({ ...(tool ? toolRow(toolId, tool, shortcuts) : { label: toolId, shortcuts }), id: variantItemKey(offhand.id, toolId) });
  }
  return rows;
}

/** The bindings `tools` declare, each under its override, by the id of the action each names. */
function toolBindingsByAction(
  tools: Readonly<Record<string, ShortcutTool>>, overrides: ResolvedBindingOverrides,
): Map<string, NonNullable<ShortcutTool['bindings']>> {
  const out = new Map<string, NonNullable<ShortcutTool['bindings']>>();
  for (const [id, tool] of Object.entries(tools)) {
    for (const b of overriddenBindings(tool.bindings ?? [], id, overrides)) out.set(b.actionId, [...(out.get(b.actionId) ?? []), b]);
  }
  return out;
}

/**
 * The keys `actions` bind (an actions registry's `list()`), and those `opts.tools` bind to them, as a shortcut sheet
 * lists them. A key with a required
 * Ctrl or Meta has no chip form (`keySpecShortcut`) and is left out, and a pointer gesture is never listed.
 */
export function describeShortcuts(actions: readonly Action[], opts: DescribeShortcutsOptions = {}): ShortcutsDescription {
  const tools = opts.tools ?? {};
  const toolBound = toolBindingsByAction(tools, opts.overrides ?? NO_OVERRIDES);
  const commands = new Map<string, ShortcutRow[]>();
  const held: ShortcutRow[] = [];
  for (const action of actions) {
    if (action.id === TOOL_ACTIVATE_ID) continue;
    if (action.id === TOOL_OFFHAND_ID) {
      held.push(...heldTools(action, tools, toolBound.get(action.id) ?? []));
      continue;
    }
    const bindings = [...actionBindings(action), ...(toolBound.get(action.id) ?? [])];
    const pressed = rowsOf(action, bindings, 'key');
    if (pressed.length > 0) {
      const group = action.group ?? OTHER;
      commands.set(group, [...(commands.get(group) ?? []), ...pressed]);
    }
    held.push(...rowsOf(action, bindings, 'keyHeld'));
  }
  const other = commands.get(OTHER);
  commands.delete(OTHER);
  if (other) commands.set(OTHER, other);
  return {
    tools: opts.tools ? describeTools(actions, tools, opts.toolSets ?? [], toolBound) : [],
    commands: [...commands].map(([id, rows]) => ({ id, label: id === OTHER ? 'Other' : groupTitleFor(id), rows })),
    held,
  };
}
