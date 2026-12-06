import {
  isPrefLeaf,
  isPrefSection,
  prefHoldsValue,
  prefSchemaHolding,
  prefSectionLeaves,
  prefTagLeafOf,
  type PrefConditionFrom,
  type PrefGroup,
  type PrefLeaf,
  type PrefList,
  type PrefMap,
  type PrefObject,
  type PrefSection,
  type PrefTest,
  type PrefUnion,
} from '../index';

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

/**
 * The fields a condition may read inside `leaf`: an `object` leaf's, and a union's tag and each field every variant
 * declares with one kind, described by the first variant's.
 */
function fieldsOf(leaf: PrefLeaf): Array<[key: string, field: PrefLeaf]> {
  if (leaf.kind === 'object') return prefSectionLeaves((leaf as PrefObject).children);
  if (leaf.kind !== 'union') return [];
  const [first, ...others] = Object.values((leaf as PrefUnion).variants).map((v) => prefSectionLeaves(v.children));
  const shared = (first ?? []).filter(([key, field]) => others.every((fields) => fields.some(([k, f]) => k === key && f.kind === field.kind)));
  return [[(leaf as PrefUnion).tag, prefTagLeafOf(leaf as PrefUnion)], ...shared];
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
  const add = (path: string, leaf: PrefLeaf, mark: Pick<ConditionLeaf, 'from' | 'over'>): void => {
    if (!prefHoldsValue(leaf)) return;
    if (path !== '' && !(mark.over && prefSchemaHolding(schema, path, over) === schema)) out.push({ path, leaf, ...mark });
    for (const [key, field] of fieldsOf(leaf)) add(path === '' ? key : `${path}.${key}`, field, mark);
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
    if (isPrefSection(of)) for (const [key, leaf] of prefSectionLeaves(of.members)) add(key, leaf, mark);
    else walk(of, '');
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
