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
  prefChildrenOf,
  prefConditionReadsItem,
  prefJudge,
  prefLeafAt,
  prefLeafLacks,
} from '@weasel-js/prefs';
import { NEVER, withEnableFunctions } from './enableFunctions';
import { setOwn } from './path';
import type { ResolvedConfig } from './types';
import { aliasTargetsOf, conditionReader } from './visible';

const ALWAYS: PrefCondition = { all: [] };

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

/** `condition` answered as far as the config goes, where `keep` says the form must still ask it or it reads an entry;
 *  else nothing, since `applyPrefConditions` has already hidden or disabled by it. */
function settled(
  condition: PrefCondition | undefined,
  field: PrefConditionField,
  holds: PrefConditionJudge,
  keep: boolean,
): PrefCondition | undefined {
  if (condition === undefined || !(keep || prefConditionReadsItem(condition))) return undefined;
  return answered(condition, field, holds);
}

/** `node` with its conditions settled, each kept answered where `keep` says so. An `activeIf` is always kept,
 *  answered: the form has no other way to be told an action is pressed. */
function settle<N extends Conditioned>(node: N, holds: PrefConditionJudge, keep = false): N {
  const { showIf, enableIf, activeIf, ...rest } = node;
  const shown = settled(showIf, 'showIf', holds, keep);
  const enabled = settled(enableIf, 'enableIf', holds, keep);
  // On any other kind an `activeIf` is its renderer's own data.
  const active =
    (node as { kind?: unknown }).kind === 'action'
      ? activeIf && answered(activeIf, 'activeIf', holds)
      : activeIf;
  return {
    ...rest,
    ...(shown && { showIf: shown }),
    ...(enabled && { enableIf: enabled }),
    ...(active !== undefined && { activeIf: active }),
  } as N;
}

/**
 * What is inside `leaf`, its fields, a list's or a map's item and a union's variants, each variant and each condition
 * settled. Inside an entry the schema's pass marks a path in a union only where every variant holding it agrees, and
 * leaves the rest to the entry's pass, so there a variant and everything in it keep their conditions, answered;
 * elsewhere what the schema's pass marked and cut says all of it. A test reading the entry is kept as it is, so an
 * `enableIf` that reads its own switch still names it.
 */
function settleInside(
  leaf: PrefLeaf,
  holds: PrefConditionJudge,
  inEntry = false,
  keep = false,
): PrefLeaf {
  if (prefLeafLacks(leaf) !== undefined) return leaf;
  const members = (held: PrefSection['members'], keep: boolean): PrefSection['members'] => {
    const out: PrefSection['members'] = {};
    for (const [key, child] of Object.entries(held)) {
      setOwn(
        out,
        key,
        isPrefLeaf(child)
          ? settleInside(settle(child, holds, keep), holds, inEntry, keep)
          : { ...settle(child, holds, keep), members: members(child.members, keep) },
      );
    }
    return out;
  };
  if (leaf.kind === 'object')
    return { ...leaf, children: members((leaf as PrefObject).children, keep) } as PrefLeaf;
  if (leaf.kind === 'union') {
    const variants: PrefUnion['variants'] = {};
    for (const [key, variant] of Object.entries((leaf as PrefUnion).variants)) {
      setOwn(variants, key, {
        ...settle(variant, holds, inEntry),
        children: members(prefChildrenOf(variant), inEntry),
      });
    }
    return { ...leaf, variants } as PrefLeaf;
  }
  const { item } = leaf as { item?: PrefLeaf };
  if ((leaf.kind === 'list' || leaf.kind === 'map') && item !== undefined) {
    return {
      ...leaf,
      item: settleInside(settle(item, holds, keep), holds, true, keep),
    } as PrefLeaf;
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
  const { shown, disabled } = applyPrefConditions(
    withEnableFunctions(resolved, config, holds),
    holds,
    { keepEmpty: true, ...aliasing },
  );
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
