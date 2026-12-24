import {
  isPrefLeaf,
  isPrefSection,
  prefHoldsValue,
  prefLeafLacks,
  prefSchemaHolding,
  prefTagLeafOf,
  type PrefConditionFrom,
  type PrefEnum,
  type PrefGroup,
  type PrefLeaf,
  type PrefList,
  type PrefMap,
  type PrefObject,
  type PrefSection,
  type PrefTest,
  type PrefUnion,
} from '../index';
import { sectionLeavesUnchecked } from '@weasel-js/prefs-schema/internal';

/** A leaf a condition may read, with the path its value is read at: from the schema root, or with `from`, from the
 *  entry the condition's node is drawn in or the group it is declared in. */
export interface ConditionLeaf {
  path: string;
  leaf: PrefLeaf;
  from?: PrefConditionFrom;
  /** The leaf is one of the schema the condition's is drawn over, and not of its own. */
  over?: true;
}

/** What tells one {@link ConditionLeaf} from another: a field of the entry and a root pref may share a path. */
export const leafKey = ({ path, from }: { path: string; from?: PrefConditionFrom }): string => (from === undefined ? path : `${from}\n${path}`);

/** The one of `leaves` that `test` reads. */
export function conditionLeafOf(leaves: readonly ConditionLeaf[], test: PrefTest): ConditionLeaf | undefined {
  return leaves.find((l) => l.path === test.path && l.from === test.from);
}

/** Value paths under an object or union, with condition choices shared by every variant. */
function fieldsOf(leaf: PrefLeaf): Map<string, PrefLeaf> {
  if (prefLeafLacks(leaf) !== undefined) return new Map();
  if (leaf.kind === 'object') {
    const fields = sectionLeavesUnchecked((leaf as PrefObject).children);
    const out = new Map(fields);
    for (const [key, field] of fields) {
      for (const [part, nested] of fieldsOf(field)) {
        const path = `${key}.${part}`;
        const owner = fields.some(([other]) => other.length > key.length && (other === path || path.startsWith(`${other}.`)));
        if (!owner) out.set(path, nested);
      }
    }
    return out;
  }
  if (leaf.kind !== 'union') return new Map();
  const union = leaf as PrefUnion;
  const [first, ...others] = Object.values(union.variants).map(fieldsOf);
  const out = new Map([[union.tag, prefTagLeafOf(union)] as [string, PrefLeaf]]);
  for (const [path, field] of first ?? []) {
    if (out.has(path)) continue;
    const variants = [field, ...others.map((other) => other.get(path))];
    if (!variants.every((variant) => variant?.kind === field.kind)) continue;
    if (field.kind !== 'enum' || variants.some((variant) => prefLeafLacks(variant!) !== undefined)) out.set(path, field);
    else {
      const options = new Map<string, PrefEnum['options'][number]>();
      for (const variant of variants as PrefEnum[]) {
        for (const option of variant.options) if (!options.has(option.value)) options.set(option.value, option);
      }
      out.set(path, { ...field, options: [...options.values()] } as PrefEnum);
    }
  }
  return out;
}

/**
 * Every leaf of `schema` that holds a value, the fields a condition reads inside one among them, in schema order. With
 * `entryOf`, the list or map whose entry the condition's node is drawn in, the fields of that entry come first,
 * each read from the entry. With `over`, the schema `schema` is drawn over, that schema's leaves come last, less
 * each at a path a leaf of `schema` holds, which a condition reads there. With `group`, the value path of the group
 * the condition's node is declared in, the leaves inside that group, of either schema, come after the entry's, each
 * read from the group.
 */
export function conditionLeaves(schema: PrefGroup | PrefSection, entryOf?: PrefList | PrefMap, over?: PrefGroup | PrefSection, group?: string): ConditionLeaf[] {
  const out: ConditionLeaf[] = [];
  // The first of leaves sharing a key, which `keyClashes` marks: a list of choices holds each once.
  const offered = new Set<string>();
  const offer = (path: string, leaf: PrefLeaf, mark: Pick<ConditionLeaf, 'from' | 'over'>): void => {
    const key = leafKey({ path, from: mark.from });
    if (offered.has(key)) return;
    if (path !== '' && prefHoldsValue(leaf) && !(mark.over && prefSchemaHolding(schema, path, over) === schema)) {
      offered.add(key);
      out.push({ path, leaf, ...mark });
    }
  };
  const add = (path: string, leaf: PrefLeaf, mark: Pick<ConditionLeaf, 'from' | 'over'>): void => {
    if (!prefHoldsValue(leaf)) return;
    offer(path, leaf, mark);
    for (const [key, field] of fieldsOf(leaf)) offer(path === '' ? key : `${path}.${key}`, field, mark);
  };
  // The entry itself is what the node sits in, and no row reads it whole.
  if (entryOf?.item) add('', entryOf.item, { from: 'item' });
  const all = (of: PrefGroup | PrefSection, mark: Pick<ConditionLeaf, 'over'>): void => {
    const walk = (group: PrefGroup, prefix: string): void => {
      for (const [key, child] of Object.entries(group.children)) {
        const path = prefix === '' ? key : `${prefix}.${key}`;
        if (isPrefLeaf(child)) add(path, child, mark);
        else walk(child, path);
      }
    };
    if (isPrefSection(of)) {
      const fields = sectionLeavesUnchecked(of.members);
      for (const [key, leaf] of fields) {
        offer(key, leaf, mark);
        for (const [part, nested] of fieldsOf(leaf)) {
          const path = `${key}.${part}`;
          if (!fields.some(([other]) => other.length > key.length && (other === path || path.startsWith(`${other}.`)))) {
            offer(path, nested, mark);
          }
        }
      }
    } else walk(of, '');
  };
  const own = out.length;
  all(schema, {});
  if (over) all(over, { over: true });
  if (group !== undefined) {
    const prefix = group === '' ? '' : `${group}.`;
    const inGroup = out.slice(own).filter((l) => l.path.startsWith(prefix))
      .map((l): ConditionLeaf => ({ path: l.path.slice(prefix.length), leaf: l.leaf, from: 'group', ...(l.over ? { over: true } : {}) }));
    out.splice(own, 0, ...inGroup);
  }
  return out;
}
