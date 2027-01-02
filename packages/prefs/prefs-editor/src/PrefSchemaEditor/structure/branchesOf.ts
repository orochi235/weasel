import { foldablePaths, isUnder, type SchemaRoot } from '@weasel-js/prefs/edit';

/** The rows of `schema` that fold among the nodes at `paths` and what they hold: what an edit that makes those nodes
 *  opens, since every row starts open. */
export const branchesOf = (schema: SchemaRoot, paths: readonly string[]): string[] =>
  foldablePaths(schema).filter((row) => paths.some((path) => row === path || isUnder(row, path)));
