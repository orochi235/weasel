import type { PrefLeaf } from '@weasel-js/prefs';
import { ownAt } from './path';
import type { DialogSpec, LeafRenderer, ResolvedConfig } from './types';

/** The entry `map` holds for `key`, by path or by kind: not one every object inherits, so a leaf keyed
 *  `toString` is not drawn by `Object.prototype.toString`. */
export function entryAt<T extends LeafRenderer | DialogSpec>(
  map: Readonly<Record<string, T>> | undefined,
  key: string,
): T | undefined {
  return map === undefined ? undefined : (ownAt(map, key) as T | undefined);
}

/** Looks up a schema-owned editor only for a leaf belonging to that schema. */
export function schemaEditorAt<T extends LeafRenderer | DialogSpec>(
  map: Readonly<Record<string, T>>,
  path: string,
  external: boolean,
): T | undefined {
  return external ? undefined : entryAt(map, path);
}

/** Whether the lab or the instrument draws the control of the leaf at `path` itself: by path, in a dialog, or by kind. */
export function drawsOwn(
  resolved: ResolvedConfig,
  renderers: Record<string, LeafRenderer> | undefined,
  path: string,
  leaf: PrefLeaf,
  external = false,
): boolean {
  return (
    (entryAt(renderers, path) ??
      schemaEditorAt(resolved.renderers, path, external) ??
      schemaEditorAt(resolved.dialogs, path, external) ??
      entryAt(renderers, leaf.kind)) !== undefined
  );
}
