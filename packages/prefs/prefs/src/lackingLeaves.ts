// The built-in leaves of a schema that lack a field their kind needs: what a
// store warns of.

import {
  isPrefLeaf, prefChildrenOf, prefLeafLacks, prefVariantsOf, type PrefGroup, type PrefLeaf, type PrefObject, type PrefSection, type PrefUnion,
} from '@weasel-js/prefs-schema';

/** A leaf that lacks the field `lacks`, and where it sits: a key per step from the root, a variant's and `item` among them. */
export interface LackingLeaf {
  at: string;
  kind: string;
  lacks: string;
}

/** Every leaf anywhere in `schema`, a field, a variant, or an item among them, that `prefLeafLacks` names a field of. */
export function lackingLeaves(schema: PrefGroup): LackingLeaf[] {
  const out: LackingLeaf[] = [];
  const each = (held: Record<string, PrefLeaf | PrefGroup | PrefSection>, at: string): void => {
    for (const [key, node] of Object.entries(held)) {
      const here = at === '' ? key : `${at}.${key}`;
      if (isPrefLeaf(node)) leaf(node, here);
      else if ('members' in node) each(node.members, at);
      else each(node.children, here);
    }
  };
  const leaf = (node: PrefLeaf, at: string): void => {
    const lacks = prefLeafLacks(node);
    if (lacks !== undefined) out.push({ at, kind: node.kind, lacks });
    else if (node.kind === 'object') each(prefChildrenOf(node as PrefObject), at);
    else if (node.kind === 'union') each(prefVariantsOf(node as PrefUnion), at);
    else if (node.kind === 'list' || node.kind === 'map') {
      const { item } = node as { item?: PrefLeaf };
      if (item !== undefined) leaf(item, `${at}.item`);
    }
  };
  each(schema.children, '');
  return out;
}
