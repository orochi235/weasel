import { nodeAt, type SchemaNode, type SchemaRoot } from '@weasel-js/prefs/edit';

/**
 * The nodes a drag of the tree paths `paths` carries in `schema` as it is now, or `null` where one of them is gone: a
 * host may replace the schema under a drag, which then has nothing to land.
 */
export function heldNodes(schema: SchemaRoot, paths: readonly string[]): SchemaNode[] | null {
  const nodes = paths.flatMap((path) => nodeAt(schema, path) ?? []);
  return nodes.length === paths.length ? nodes : null;
}
