import {
  isPrefLeaf, isPrefSection, prefChildrenOf, prefVariantsOf, type PrefLeaf, type PrefList, type PrefMap, type PrefObject, type PrefSection, type PrefUnion,
} from '../index';
import { sectionLeavesUnchecked } from '@weasel-js/prefs-schema/internal';
import { childrenOf, type SchemaNode } from './schemaTree';

/** The keys two leaves under one section root, or inside one object, share anywhere in `node`: what no form can be drawn
 *  over, since each such key is one path. */
export function sharedLeafKeys(node: SchemaNode): ReadonlySet<string> {
  const out = new Set<string>();
  const scope = (members: PrefSection['members']): void => {
    const seen = new Set<string>();
    for (const [key, leaf] of sectionLeavesUnchecked(members)) {
      if (seen.has(key)) out.add(key);
      seen.add(key);
      inside(leaf);
    }
  };
  const inside = (leaf: PrefLeaf): void => {
    if (leaf.kind === 'object') scope(prefChildrenOf(leaf as PrefObject));
    else if (leaf.kind === 'union') Object.values(prefVariantsOf(leaf as PrefUnion)).forEach(inside);
    else if (leaf.kind === 'list' || leaf.kind === 'map') {
      const { item } = leaf as Partial<PrefList | PrefMap>;
      if (item !== undefined) inside(item);
    }
  };
  const walk = (at: SchemaNode): void => {
    if (isPrefLeaf(at)) inside(at);
    else if (isPrefSection(at)) scope(at.members);
    else Object.values(childrenOf(at) ?? {}).forEach(walk);
  };
  walk(node);
  return out;
}
