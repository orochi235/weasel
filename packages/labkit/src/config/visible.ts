import {
  applyPrefConditions,
  applyPrefEntryConditions,
  createAliasTargets,
  isPrefLeaf,
  type PrefAction,
  type PrefAlias,
  type PrefAliasTargets,
  type PrefEntryApplied,
  type PrefGroup,
  type PrefLeaf,
  type PrefObject,
  type PrefSection,
  type PrefStatus,
  type PrefUnion,
  prefAliasTarget,
  prefConditionInGroup,
  prefJudge,
  prefLeafAt,
  prefNodeAt,
  prefReader,
  prefStatusAt,
  prefStatusUnder,
  ROOT_PREF_STATUS,
  resolvePrefGroupConditions,
} from '@weasel-js/prefs';
import type { ConfigAsker } from './asker';
import { withEnableFunctions } from './enableFunctions';
import { schemaLeafAt } from './leaves';
import { ownAt, schemaNodeAt, setOwn } from './path';
import type { ConfigEntry, ResolvedConfig } from './types';

/** The schema a panel's aliases point into: `over` where given, else the one the panel's schema is drawn over, else
 *  the panel's own. */
const aliasSchemaOf = (
  resolved: ResolvedConfig,
  over: PrefGroup | PrefSection | undefined,
): PrefGroup | PrefSection => over ?? resolved.over ?? resolved.group;

/**
 * The schema a panel's aliases point into, as its conditions leave it:
 * `over`, else the schema's own `over`, else the panel's own. Each is read as
 * a form over it reads `config`: a value it does not hold, `over`'s every
 * value included, as its leaf's default. Every reader of where an alias lands
 * asks here, the panel's status, its pressed state and the row it draws alike,
 * so they agree.
 */
export function aliasTargetsOf(
  resolved: ResolvedConfig,
  config: Record<string, unknown>,
  over?: PrefGroup | PrefSection,
): PrefAliasTargets {
  const of = aliasSchemaOf(resolved, over);
  const read = prefReader(of, config);
  return createAliasTargets(of, (entry) => prefJudge(of, read, entry), { showHidden: true });
}

/** Where the alias `alias` lands through `targets`, the conditioned tree its row is drawn from: the final target's
 *  path and leaf, `'hidden'` where the chain reaches a leaf only through a node a condition hides, so the row
 *  draws nothing there, or `undefined` for an alias of nothing, a wiring fault. */
function aliasLanding(
  alias: PrefAlias,
  targets: PrefAliasTargets,
  of: PrefGroup | PrefSection,
): { path: string; leaf: PrefLeaf } | 'hidden' | undefined {
  const target = targets.shown(alias);
  if (target) return target;
  return prefAliasTarget(alias, (at) => prefLeafAt(of, at)) ? 'hidden' : undefined;
}

/**
 * Reads a value a condition of a panel's own schema names, as a form over
 * that schema reads `config`: where `config` holds nothing, the default of the
 * leaf there, a field of an object or an entry of a list included, and for a
 * path only `over` holds, that leaf's.
 */
export function conditionReader(
  resolved: ResolvedConfig,
  config: Record<string, unknown>,
  over: PrefGroup | PrefSection | undefined,
): (at: string) => unknown {
  return prefReader(resolved.group, config, over);
}

/**
 * Whether the node at a dotted path is shown and enabled, with every group
 * above it counted. The schema's own conditions and the `enableIf` functions
 * folded into them are `prefStatusAt`'s to answer; the `showIf` functions are
 * asked here, for the node and for each group on the way to it. An alias is
 * judged where it lands ({@link aliasTargetsOf}): hidden where its chain runs
 * through a node a condition hides, as its row then draws nothing. A path only
 * `over` holds, the target an alias expands to, answers as that schema has it.
 */
function statusAt(
  resolved: ResolvedConfig,
  path: string,
  config: Record<string, unknown>,
  overGiven?: PrefGroup | PrefSection,
): PrefStatus {
  const over = overGiven ?? resolved.over;
  const targets = aliasTargetsOf(resolved, config, over);
  if (over !== undefined && heldOnlyBy(resolved.group, over, path))
    return prefStatusAt(over, path, targets.holds);
  const leaf = prefLeafAt(resolved.group, path);
  const landing =
    leaf?.kind === 'alias'
      ? aliasLanding(leaf as PrefAlias, targets, aliasSchemaOf(resolved, over))
      : undefined;
  if (landing === 'hidden') return { shown: false, enabled: false };
  // The functions are keyed by the panel's own paths, so they say nothing of a target in `over`.
  const asked = landing && over === undefined ? [path, landing.path] : [path];
  const judge = prefJudge(resolved.group, conditionReader(resolved, config, over), undefined, over);
  const group = withEnableFunctions(resolved, config, judge, asked);
  const status = prefStatusAt(group, path, judge, {
    aliasOver: over ?? group,
    aliasHolds: targets.holds,
  });
  let { shown } = status;
  for (const at of asked) {
    const steps = at.split('.');
    for (let i = 1; shown && i <= steps.length; i += 1)
      shown = resolved.showIf.get(steps.slice(0, i).join('.'))?.(config, resolved.asker) ?? true;
  }
  return { shown, enabled: status.enabled };
}

/** Whether `path` names a leaf of `over` and no node of `group`, the panel's own schema. */
function heldOnlyBy(group: PrefGroup, over: PrefGroup | PrefSection, path: string): boolean {
  return schemaNodeAt(group, path) === undefined && schemaLeafAt(over, path) !== undefined;
}

/**
 * Whether the row at a dotted path should be drawn right now: its `showIf`
 * holds, as a condition or a function, and so does that of every group above
 * it. `hidden` is the node's own static flag. Both are presentational — a
 * hidden leaf keeps its value and the instrument still reads it. `over` is
 * the schema the panel's aliases point into, where that is not its own:
 * `resolved.over` where none is given, as for every helper here.
 */
export function isRowVisible(
  resolved: ResolvedConfig,
  path: string,
  config: Record<string, unknown>,
  showHidden = false,
  over?: PrefGroup | PrefSection,
): boolean {
  const node = schemaNodeAt(resolved.group, path);
  if (node && 'hidden' in node && node.hidden === true && !showHidden) return false;
  return statusAt(resolved, path, config, over).shown;
}

/**
 * Whether the row at a dotted path takes input right now: its `enableIf`
 * holds, and so does that of every group above it. `over` is the schema
 * the panel's aliases point into, where that is not its own.
 */
export function isRowEnabled(
  resolved: ResolvedConfig,
  path: string,
  config: Record<string, unknown>,
  over?: PrefGroup | PrefSection,
): boolean {
  return statusAt(resolved, path, config, over).enabled;
}

/**
 * Whether the action at a dotted path is drawn pressed: it has an `activeIf`,
 * and that holds. `over` is the schema the panel is drawn over, which the
 * condition may read a setting of. An alias at the path is pressed as the
 * action it lands on is ({@link aliasTargetsOf}), in the schema that holds it,
 * and so is a path only `over` holds.
 */
export function isRowActive(
  resolved: ResolvedConfig,
  path: string,
  config: Record<string, unknown>,
  overGiven?: PrefGroup | PrefSection,
): boolean {
  const over = overGiven ?? resolved.over;
  const group = resolvePrefGroupConditions(resolved.group);
  const own = prefLeafAt(group, path);
  let at = path;
  if (own === undefined || own.kind === 'alias') {
    const targets = aliasTargetsOf(resolved, config, over);
    if (own !== undefined) {
      const landing = aliasLanding(own as PrefAlias, targets, aliasSchemaOf(resolved, over));
      if (landing === undefined || landing === 'hidden') return false;
      at = landing.path;
    }
    if (over !== undefined) return targets.activeAt(at);
  }
  const leaf = prefLeafAt(group, at);
  const { activeIf } = (leaf ?? {}) as Partial<PrefAction>;
  if (leaf?.kind !== 'action' || activeIf === undefined) return false;
  return prefJudge(
    resolved.group,
    conditionReader(resolved, config, over),
    undefined,
    over,
  )(activeIf, 'activeIf');
}

/**
 * A leaf whose value is made of others', as its dialog draws it: `leaf`
 * without the fields a `showIf` hides, in an object, a union's variants, and a
 * list's or a map's item, and `disabledAt`, which says whether an `enableIf`
 * disables the field at a path under it. `entryAt` answers the conditions
 * that read an entry of a list or a map (`from: 'item'`), for the entry it is
 * given. The functions beside the tree place rows only, so the data
 * conditions are all there is to ask inside a leaf. `over` is the schema the
 * panel is drawn over, which a condition may read a setting of. With
 * `external`, the leaf is one of `over` an alias points into, whose own
 * conditions are applied to it, judged against that schema's values.
 *
 * Either way the open dialog keeps its leaf drawn while the draft turns off a
 * `showIf` on it or a group above it, and applies every condition inside it.
 */
export function conditionedLeaf(
  resolved: ResolvedConfig,
  path: string,
  leaf: PrefLeaf,
  config: Record<string, unknown>,
  overGiven?: PrefGroup | PrefSection,
  external = false,
): {
  leaf: PrefLeaf;
  disabledAt: (at: string) => boolean;
  entryAt: (item: PrefLeaf, at: string, value: unknown) => PrefEntryApplied;
} {
  const over = overGiven ?? resolved.over;
  if (external) return externalConditionedLeaf(over ?? resolved.group, path, leaf, config);
  const read = conditionReader(resolved, config, over);
  const judge = prefJudge(resolved.group, read, undefined, over);
  // The same conditions the row's status reads, an `enableIf` function's included, judged against the draft.
  const group = withEnableFunctions(
    resolved,
    config,
    judge,
    [path],
    withRowShown(resolved.group, path),
  );
  const { shown, disabled } = applyPrefConditions(group, judge, { keepEmpty: true });
  const drawn = shown === null ? undefined : schemaLeafAt(shown, path);
  return {
    leaf: underOwnName(drawn, leaf),
    disabledAt: (at) => disabled.has(at),
    entryAt: (item, at, value) =>
      applyPrefEntryConditions(item, at, prefJudge(resolved.group, read, { item, value }, over), {
        aliasOver: group,
        aliasHolds: judge,
      }),
  };
}

/** `leaf`, at `path` of `of`, the schema an alias points into, with that schema's conditions applied to `config`
 *  as it is now: the draft, while a dialog edits one. Read as a form over `of` reads it. */
function externalConditionedLeaf(
  of: PrefGroup | PrefSection,
  path: string,
  leaf: PrefLeaf,
  config: Record<string, unknown>,
) {
  const read = prefReader(of, config);
  const targets = createAliasTargets(
    withRowShown(of, path),
    (entry) => prefJudge(of, read, entry),
    {
      showHidden: true,
    },
  );
  return {
    leaf: underOwnName(targets.leafAt(path), leaf),
    disabledAt: targets.disabledAt,
    entryAt: targets.entryAt,
  };
}

/** The leaf the conditions leave, `drawn`, under the name and description of `leaf`, the one the row draws: an
 *  alias draws its target under its own name. `leaf` itself where the conditions left nothing of its kind. */
function underOwnName(drawn: PrefLeaf | undefined, leaf: PrefLeaf): PrefLeaf {
  return drawn?.kind === leaf.kind
    ? { ...drawn, name: leaf.name, description: leaf.description }
    : leaf;
}

/** `root` with no `showIf` on the node at `path` or anything above it, a group, a section, or the leaf a field
 *  sits in: an open dialog keeps its own leaf drawn while its draft turns off the condition its row is shown by,
 *  and applies every condition inside it. A section's key is no step of a path, a group's is, and a field's key in
 *  an object leaf may be dotted. */
function withRowShown(root: PrefGroup, path: string): PrefGroup;
function withRowShown(root: PrefGroup | PrefSection, path: string): PrefGroup | PrefSection;
function withRowShown(root: PrefGroup | PrefSection, path: string): PrefGroup | PrefSection {
  if ('members' in root) {
    const { showIf: _showIf, ...node } = root;
    return { ...node, members: withinMembers(root.members, path) };
  }
  const [key, ...rest] = path.split('.');
  const { showIf: _showIf, ...node } = root;
  if (key === undefined || !Object.hasOwn(root.children, key)) return node;
  const child = ownAt(root.children, key) as PrefLeaf | PrefGroup;
  let next: PrefLeaf | PrefGroup = child;
  if (isPrefLeaf(child)) next = withFieldShown(child, rest.join('.'));
  else if (rest.length > 0) next = withRowShown(child, rest.join('.'));
  const children = { ...root.children };
  setOwn(children, key, next);
  return { ...node, children };
}

/** `members`, a section's or an object leaf's, each keyed by its whole path from there, with no `showIf` on the
 *  way to `path`: on the leaf whose key it is or lies under, and on each section holding that leaf. */
function withinMembers(members: PrefSection['members'], path: string): PrefSection['members'] {
  let out: PrefSection['members'] | undefined;
  for (const [key, child] of Object.entries(members)) {
    let next: PrefLeaf | PrefSection = child;
    if (isPrefLeaf(child)) {
      if (key === path) next = withFieldShown(child, '');
      else if (path.startsWith(`${key}.`)) next = withFieldShown(child, path.slice(key.length + 1));
    } else if (holdsUnder(child.members, path)) {
      next = withRowShown(child, path) as PrefSection;
    }
    if (next === child) continue;
    out ??= { ...members };
    setOwn(out, key, next);
  }
  return out ?? members;
}

/** Whether a leaf among `members`, through any sections, is the one at `path` or one it lies inside. */
function holdsUnder(members: PrefSection['members'], path: string): boolean {
  return Object.entries(members).some(([key, child]) =>
    isPrefLeaf(child)
      ? key === path || path.startsWith(`${key}.`)
      : holdsUnder(child.members, path),
  );
}

/** `leaf` with no `showIf` of its own, and none on the way to its field at `rest`, through an object's fields and
 *  each variant of a union. */
function withFieldShown(leaf: PrefLeaf, rest: string): PrefLeaf {
  const bare = withoutShowIf(leaf);
  if (rest === '') return bare;
  if (leaf.kind === 'object') {
    const { children } = leaf as PrefObject;
    return children ? ({ ...bare, children: withinMembers(children, rest) } as PrefLeaf) : bare;
  }
  if (leaf.kind === 'union') {
    const { variants } = leaf as PrefUnion;
    if (!variants) return bare;
    const next: Record<string, PrefObject> = {};
    for (const [key, variant] of Object.entries(variants)) {
      const { children } = variant;
      setOwn(
        next,
        key,
        children ? { ...variant, children: withinMembers(children, rest) } : variant,
      );
    }
    return { ...bare, variants: next } as PrefLeaf;
  }
  return bare;
}

const withoutShowIf = (leaf: PrefLeaf): PrefLeaf => {
  const { showIf: _showIf, ...rest } = leaf;
  return rest as PrefLeaf;
};

/**
 * Whether a node met on a walk of a schema's own shape is drawn by its own
 * `showIf`, as a condition or a function. It answers for the node alone: a
 * walk that skips what is under a node not shown counts the nesting. `schema`
 * is that schema resolved, which a condition reads each leaf's `encoding` from.
 * `over` is the schema it was drawn over, whose defaults a condition reads where
 * `config` holds nothing. `path` is the node's own dotted path, which a test
 * reading from its group (`from: 'group'`) is read against, as the panel reads it.
 * `asker` is the trial asking, which a function is handed.
 */
export function isConfigNodeShown(
  entry: ConfigEntry,
  config: Record<string, unknown>,
  schema: PrefGroup | PrefSection,
  over?: PrefGroup | PrefSection,
  path = '',
  asker?: ConfigAsker,
): boolean {
  const judge = prefJudge(schema, prefReader(schema, config, over), undefined, over);
  // The condition the resolved schema settled, a config rule's included; the builder's own where no path names a node.
  const node =
    path === ''
      ? undefined
      : 'members' in schema
        ? prefNodeAt(schema, path)
        : schemaNodeAt(schema, path);
  const { showIf } = node === undefined ? entry.annotations : node;
  // A group's own tests read from the group itself, a leaf's from the group it sits in.
  const group = 'children' in entry ? path : path.slice(0, Math.max(0, path.lastIndexOf('.')));
  const own = showIf === undefined ? {} : { showIf: prefConditionInGroup(showIf, group) };
  if (!prefStatusUnder(ROOT_PREF_STATUS, own, judge).shown) return false;
  return entry.options.showIf?.(config, asker) ?? true;
}
