import { getOwn } from '@weasel-js/registry';

/** The first of `keys` that `renderers` names as an own entry: a leaf's path before its kind. */
export function rendererOf<R>(renderers: Readonly<Record<string, R | undefined>> | undefined, ...keys: string[]): R | undefined {
  if (renderers === undefined) return undefined;
  for (const key of keys) {
    const found = getOwn(renderers, key);
    if (found !== undefined) return found;
  }
  return undefined;
}

/** The paths a leaf can be named by: where its value lives, and for one an alias shows, the alias's own path. */
export interface LeafPlace {
  path: string;
  rowPath?: string;
}

/** What `renderers` draws the leaf of `kind` at `place` with: by the path of the alias showing it, then by its own
 *  path, then by its kind. */
export function leafRendererOf<R>(renderers: Readonly<Record<string, R | undefined>> | undefined, { path, rowPath }: LeafPlace, kind: string): R | undefined {
  return rowPath === undefined ? rendererOf(renderers, path, kind) : rendererOf(renderers, rowPath, path, kind);
}
