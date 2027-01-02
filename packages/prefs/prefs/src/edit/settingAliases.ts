import { setOwn } from '@weasel-js/registry';
import { isPrefLeaf, prefHoldsValue, type PrefGroup } from '../index';
import { validKey } from './schemaKeys';
import { aliasesIn, aliasTargetIn } from './aliases';
import { aliasOf, canAlias, childrenOf, joinPath, keyOf, nodeAt, uniqueKey, type ChildMap, type SchemaNode, type SchemaRoot } from './schemaEdit';

/** Whether the node at tree path `path` of the dialog `over` is a setting a layout may alias. */
export function isAliasable(over: SchemaRoot, path: string): boolean {
  const node = nodeAt(over, path);
  return node !== undefined && isPrefLeaf(node) && prefHoldsValue(node) && canAlias(over, path);
}

/** The tree path of every setting under `path` in `over` a layout may alias, in the dialog's order. */
function settingsUnder(over: SchemaRoot, path: string): string[] {
  const node = nodeAt(over, path);
  if (!node) return [];
  if (isPrefLeaf(node)) return isAliasable(over, path) ? [path] : [];
  return Object.keys(childrenOf(node) ?? {}).flatMap((key) => settingsUnder(over, joinPath(path, key)));
}

/** The key a layout's alias of the setting at `path` starts from: a dialog's key may be a dotted value path, a layout's may not. */
const layoutKey = (path: string): string => validKey(keyOf(path).replaceAll('.', '_'));

/**
 * What a layout takes for the node at tree path `path` of its dialog `over`, and the key it starts under: an alias
 * to a setting, and for a group a heading under its name over an alias to each setting it holds at any depth.
 * `undefined` where there is no setting to alias.
 */
export function aliasesTo(over: SchemaRoot, path: string): { key: string; node: SchemaNode } | undefined {
  const node = nodeAt(over, path);
  if (!node) return undefined;
  if (isPrefLeaf(node)) return isAliasable(over, path) ? { key: layoutKey(path), node: aliasOf(over, path) } : undefined;
  const settings = settingsUnder(over, path);
  if (settings.length === 0) return undefined;
  const children: ChildMap = {};
  for (const at of settings) setOwn(children, uniqueKey(children, layoutKey(at)), aliasOf(over, at));
  return { key: layoutKey(path), node: { name: node.name, as: 'section', children } as PrefGroup };
}

/** The value path of every setting of `over` that an alias in `layout` names. */
export function aliasedPaths(layout: SchemaRoot, over: SchemaRoot): Set<string> {
  return new Set(aliasesIn(layout).flatMap(([, alias]) => aliasTargetIn(over, alias)?.path ?? []));
}
