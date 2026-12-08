import {
  applyPrefConditions,
  isPrefLeaf,
  type PrefCondition,
  type PrefConditionField,
  type PrefConditionJudge,
  type PrefGroup,
  type PrefLeaf,
  type PrefObject,
  type PrefSection,
  type PrefUnion,
  prefConditionReadsItem,
  prefJudge,
  prefLeafAt,
} from '@weasel-js/prefs';
import { setOwn } from './path';
import type { ResolvedConfig } from './types';
import { aliasTargetsOf, conditionReader } from './visible';

const ALWAYS: PrefCondition = { all: [] };
const NEVER: PrefCondition = { any: [] };

type Conditioned = { showIf?: PrefCondition; enableIf?: PrefCondition; activeIf?: PrefCondition };

/**
 * A resolved schema's conditions answered against its config, for a form drawn
 * over a tree whose paths are not the config's, where a condition naming a
 * config path would read nothing.
 */
export interface ConfigVerdict {
  /** The config path of every leaf, group and field an `enableIf` disables,
   *  as a function or as a condition, named as `applyPrefConditions` names them. */
  disabled: ReadonlySet<string>;
  /** The row at a config path as the form should get it: no condition of its
   *  own, no field a `showIf` hides, and inside it only the conditions that
   *  read a list's or a map's entry, with every other test in them answered. */
  rowAt: (path: string, leaf: PrefLeaf) => PrefLeaf;
}

/** `resolved.group` with each `enableIf` function that fails folded into the node's condition, so one walk answers
 *  both. A node its `showIf` hides is left as it is, with no `enableIf` function under it asked, as the panel draws
 *  nothing there to ask for: such a function may read config only a shown node's switch puts there. */
function withFunctions(
  resolved: ResolvedConfig,
  config: Record<string, unknown>,
  holds: PrefConditionJudge,
): PrefGroup {
  const fns = resolved.enableIf;
  if (!fns || fns.size === 0) return resolved.group;
  const shown = (node: Conditioned, path: string): boolean =>
    (node.showIf === undefined || holds(node.showIf, 'showIf')) &&
    (resolved.showIf.get(path)?.(config) ?? true);
  const fold = <N extends PrefLeaf | PrefGroup>(node: N, path: string): N => {
    if (path !== '' && !shown(node, path)) return node;
    const fn = fns.get(path);
    // Kept beside the node's own, so a leaf that condition reads still switches the group.
    const own: N =
      fn && !fn(config)
        ? { ...node, enableIf: node.enableIf ? { all: [node.enableIf, NEVER] } : NEVER }
        : node;
    if (isPrefLeaf(own)) return own;
    const children: PrefGroup['children'] = {};
    for (const [key, child] of Object.entries(own.children))
      setOwn(children, key, fold(child, path === '' ? key : `${path}.${key}`));
    return { ...own, children };
  };
  return fold(resolved.group, '');
}

/** `condition` with every test but those reading an entry, which only the form has, answered. */
function answered(
  condition: PrefCondition,
  field: PrefConditionField,
  holds: PrefConditionJudge,
): PrefCondition {
  const fold = (c: PrefCondition): PrefCondition => {
    if (c.all !== undefined) return { all: c.all.map(fold) };
    if (c.any !== undefined) return { any: c.any.map(fold) };
    if (c.not !== undefined) return { not: fold(c.not) };
    if (c.from === 'item') return c;
    return holds(c, field) ? ALWAYS : NEVER;
  };
  return fold(condition);
}

/** `condition` where it reads an entry, answered as far as the config goes; else nothing, since
 *  `applyPrefConditions` has already hidden or disabled by it. */
function settled(
  condition: PrefCondition | undefined,
  field: PrefConditionField,
  holds: PrefConditionJudge,
): PrefCondition | undefined {
  if (condition === undefined || !prefConditionReadsItem(condition)) return undefined;
  return answered(condition, field, holds);
}

/** `node` with its conditions settled. An `activeIf` is always kept, answered: the form has no other way to be
 *  told an action is pressed. */
function settle<N extends Conditioned>(node: N, holds: PrefConditionJudge): N {
  const { showIf, enableIf, activeIf, ...rest } = node;
  const shown = settled(showIf, 'showIf', holds);
  const enabled = settled(enableIf, 'enableIf', holds);
  const active = activeIf && answered(activeIf, 'activeIf', holds);
  return {
    ...rest,
    ...(shown && { showIf: shown }),
    ...(enabled && { enableIf: enabled }),
    ...(active && { activeIf: active }),
  } as N;
}

/** What is inside `leaf`, its fields, a list's or a map's item and a union's variants, with each condition settled. */
function settleInside(leaf: PrefLeaf, holds: PrefConditionJudge): PrefLeaf {
  const members = (held: PrefSection['members']): PrefSection['members'] => {
    const out: PrefSection['members'] = {};
    for (const [key, child] of Object.entries(held)) {
      setOwn(
        out,
        key,
        isPrefLeaf(child)
          ? settleInside(settle(child, holds), holds)
          : { ...settle(child, holds), members: members(child.members) },
      );
    }
    return out;
  };
  if (leaf.kind === 'object')
    return { ...leaf, children: members((leaf as PrefObject).children) } as PrefLeaf;
  if (leaf.kind === 'union') {
    const variants: PrefUnion['variants'] = {};
    for (const [key, variant] of Object.entries((leaf as PrefUnion).variants)) {
      setOwn(variants, key, { ...variant, children: members(variant.children) });
    }
    return { ...leaf, variants } as PrefLeaf;
  }
  const { item } = leaf as { item?: PrefLeaf };
  if ((leaf.kind === 'list' || leaf.kind === 'map') && item !== undefined) {
    return { ...leaf, item: settleInside(settle(item, holds), holds) } as PrefLeaf;
  }
  return leaf;
}

/** Answer every condition of `resolved` against `config`, data and function alike, reading a path only
 *  `resolved.over` holds as the panel does. */
export function configVerdict(
  resolved: ResolvedConfig,
  config: Record<string, unknown>,
): ConfigVerdict {
  const { over } = resolved;
  const holds = prefJudge(resolved.group, conditionReader(resolved, config, over), undefined, over);
  // An alias is judged as the leaf it shows, in `over` where the panel's aliases point there, as the panel judges it.
  const aliasing =
    over === undefined
      ? {}
      : { aliasOver: over, aliasHolds: aliasTargetsOf(resolved, config, over).holds };
  const { shown, disabled } = applyPrefConditions(withFunctions(resolved, config, holds), holds, {
    keepEmpty: true,
    ...aliasing,
  });
  return {
    disabled,
    rowAt: (path, leaf) => {
      const drawn = shown === null ? undefined : prefLeafAt(shown, path);
      const {
        showIf: _shown,
        enableIf: _enabled,
        ...own
      } = drawn?.kind === leaf.kind ? drawn : leaf;
      return settleInside(settle(own as PrefLeaf & Conditioned, holds), holds);
    },
  };
}

/** Strip a group's own conditions, already answered against the config. */
export function bareGroup(group: PrefGroup): PrefGroup {
  const { showIf: _shown, enableIf: _enabled, ...rest } = group;
  return rest;
}
