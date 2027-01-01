import type { PrefLeaf } from '@weasel-js/prefs';
import { setOwn } from './path';
import type { ConfigRule, ConfigRuleContext, LeafPatch } from './types';

/** `cellSize` -> `Cell size`. Splits camelCase without shattering acronyms. */
export function titleCase(key: string): string {
  const words = key
    .replace(/[_-]+/g, ' ')
    .split(/(?<=[\p{Ll}\p{Nd}])(?=\p{Lu})|(?<=\p{Lu})(?=\p{Lu}\p{Ll})/u)
    .join(' ')
    .trim()
    .toLowerCase();
  return words.length === 0 ? words : words[0].toUpperCase() + words.slice(1);
}

/** An `f.value` leaf takes its kind from the shape of its default. */
const kindFromValue: ConfigRule = (ctx) => {
  const t = typeof ctx.default;
  if (t === 'boolean' || t === 'number' || t === 'string') return { kind: t };
  const d = ctx.default;
  if (Array.isArray(d) && entryKind(d) !== undefined) return { kind: 'list' };
  return null;
};

/** The primitive every entry of `list` is; a string for an empty one. */
function entryKind(list: readonly unknown[]): 'string' | 'number' | 'boolean' | undefined {
  const kind = list.length === 0 ? 'string' : typeof list[0];
  if (kind !== 'string' && kind !== 'number' && kind !== 'boolean') return undefined;
  return list.every((v) => typeof v === kind) ? kind : undefined;
}

const ITEM_DEFAULT = { string: '', number: 0, boolean: false };

/** A list not told what it holds holds what its default does. */
const listItemFromDefault: ConfigRule = (ctx) => {
  if (ctx.leaf.kind !== 'list' || ctx.leaf.item || !Array.isArray(ctx.default)) return null;
  const kind = entryKind(ctx.default) ?? 'string';
  return { item: { kind, name: '', description: '', default: ITEM_DEFAULT[kind] } as PrefLeaf };
};

const labelFromKey: ConfigRule = (ctx) => ({ name: titleCase(ctx.key) });

/** A number bounded on both sides is a slider; one bound or none is an input. */
const sliderWhenBounded: ConfigRule = (ctx) => {
  if (ctx.leaf.kind !== 'number') return null;
  const bounded = ctx.leaf.min !== undefined && ctx.leaf.max !== undefined;
  return bounded ? { control: 'slider' } : null;
};

/** `PrefBase.description` is required, so every leaf must end up with one. */
const descriptionDefault: ConfigRule = () => ({ description: '' });

/**
 * labkit's own inference, expressed in the same vocabulary a consumer
 * extends. Runs after the consumer's rules, so a lab always wins.
 *
 * If one of these ever needs something a `ConfigRule` cannot express, the
 * seam is too weak — that is the point of writing them this way.
 */
export const builtinRules: readonly ConfigRule[] = [
  kindFromValue,
  listItemFromDefault,
  labelFromKey,
  sliderWhenBounded,
  descriptionDefault,
];

/**
 * Fold a rule chain into one leaf patch. Gap-filling: a property already
 * settled is never overwritten, so the accumulator seeded with the author's
 * annotations beats every rule, and earlier rules beat later ones.
 */
export function applyRules(
  seed: LeafPatch,
  ctx: Omit<ConfigRuleContext, 'leaf'>,
  rules: readonly ConfigRule[],
): LeafPatch {
  return applyRulesBelow(seed, ctx, rules, NO_SUPPLIERS);
}

const NO_SUPPLIERS: ReadonlySet<ConfigRule> = new Set();

/** {@link applyRules} inside items that `suppliers` gave: their `item`s are ignored there. An item is told its list's
 *  path, so a rule keyed on that path would otherwise supply an item for its own item without end; dropping one
 *  supplier per level of nesting always ends, and leaves the rest of the chain (and the rule's other fields) alone. */
function applyRulesBelow(
  seed: LeafPatch,
  ctx: Omit<ConfigRuleContext, 'leaf'>,
  rules: readonly ConfigRule[],
  suppliers: ReadonlySet<ConfigRule>,
): LeafPatch {
  const acc: LeafPatch = { ...seed };
  for (const rule of rules) {
    const patch = rule({ ...ctx, leaf: acc });
    if (patch === null) continue;
    for (const [k, v] of Object.entries(patch)) {
      if (v === undefined || acc[k as keyof LeafPatch] !== undefined) continue;
      if (k !== 'item') {
        setOwn(acc as Record<string, unknown>, k, v);
      } else if (!suppliers.has(rule)) {
        setOwn(
          acc as Record<string, unknown>,
          k,
          ruledItem(v, ctx, rules, new Set([...suppliers, rule])),
        );
      }
    }
  }
  return acc;
}

/** An item a rule supplied, put through the chain as an item the author built is: the leaf a list holds answers to
 *  the lab's rules wherever it came from. */
function ruledItem(
  item: unknown,
  ctx: Omit<ConfigRuleContext, 'leaf'>,
  rules: readonly ConfigRule[],
  suppliers: ReadonlySet<ConfigRule>,
): unknown {
  if (typeof item !== 'object' || item === null) return item;
  const { default: def } = item as { default?: unknown };
  return {
    ...applyRulesBelow(
      item as LeafPatch,
      { key: '', path: ctx.path, default: def },
      rules,
      suppliers,
    ),
    default: def,
  };
}
