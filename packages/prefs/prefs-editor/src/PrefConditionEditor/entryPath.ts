import { isPrefLeaf, isPrefSection, PREF_ENTRY, type PrefGroup, type PrefLeaf, type PrefList, type PrefMap, type PrefSection } from '@weasel-js/prefs';
import { ownChildrenOf, type ChildMap, type SchemaNode } from '@weasel-js/prefs/edit';

const under = (at: string, key: string): string => (at === '' ? key : `${at}.${key}`);

/** The value path of `list`'s entry in `schema`, as an excluded path names it (`'phases.*'`, `'phases.*.steps.*'`):
 *  no section's key, and `*` for each entry step. `undefined` where `schema` does not hold that very list or map. */
export function entryPathOf(schema: PrefGroup | PrefSection, list: PrefList | PrefMap): string | undefined {
  const go = (node: SchemaNode, at: string): string | undefined => {
    if (node === list) return under(at, PREF_ENTRY);
    const held = node as { item?: PrefLeaf; variants?: Record<string, PrefLeaf>; children?: ChildMap };
    if (isPrefLeaf(node) && (node.kind === 'list' || node.kind === 'map') && held.item) {
      const found = go(held.item, under(at, PREF_ENTRY));
      if (found !== undefined) return found;
    }
    // A variant's fields are read at the union's own path.
    if (isPrefLeaf(node) && node.kind === 'union' && held.variants) {
      for (const variant of Object.values(held.variants)) {
        const found = go(variant, at);
        if (found !== undefined) return found;
      }
    }
    const kids = ownChildrenOf(node) ?? (isPrefLeaf(node) && node.kind === 'object' ? held.children : undefined);
    for (const [key, kid] of Object.entries(kids ?? {})) {
      const found = go(kid, isPrefSection(kid) ? at : under(at, key));
      if (found !== undefined) return found;
    }
    return undefined;
  };
  return go(schema, '');
}
