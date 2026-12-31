import { useLatest } from '@weasel-js/react';
import { useCallback, useRef } from 'react';
import type { ImportOf, Imports } from './storyFileLoads';

type Module = Promise<Record<string, unknown>>;

/**
 * Hands out each file's import, one per file in `imports`, made by `importerOf`'s importer. A file with none is added
 * to `missing`. An import that rejected is made again on the next request, a retry recorded against the import it
 * replaced; one that fulfils calls `retried` with the file and the entry whose request made it.
 *
 * `stands` says whether an import a request read still answers it though the file's import is now another: a rejected
 * one does while its retry is pending or has rejected too, so the request settles with the failure. Once the retry
 * fulfils it no longer does, and `retried` sends what read the failure back to load.
 */
export function useRetriedImports(
  imports: Imports,
  importerOf: (file: string) => (() => Promise<Record<string, unknown>>) | undefined,
  missing: Set<string>,
  retried: (file: string, by: string | undefined) => void,
): { importOf: ImportOf; stands: (read: Module, now: Module | undefined) => boolean } {
  const rejected = useRef(new WeakSet<Module>());
  // Each retry, to the rejected import it replaced; and the imports that fulfilled.
  const retries = useRef(new WeakMap<Module, Module>());
  const fulfilled = useRef(new WeakSet<Module>());
  const live = useLatest({ importerOf, retried });

  const importOf = useCallback<ImportOf>((file, by) => {
    let loading = imports.get(file);
    if (!loading || rejected.current.has(loading)) {
      const replaced = loading;
      const importer = live.current.importerOf(file);
      if (!importer) missing.add(file);
      // An importer that throws before returning its promise rejects it, as one whose promise rejects does.
      const next: Module = importer
        ? new Promise<Record<string, unknown>>((resolve) => resolve(importer()))
        : Promise.reject(new Error(`No importer for ${file}`));
      next.then(
        () => {
          fulfilled.current.add(next);
          if (replaced && imports.get(file) === next) live.current.retried(file, by);
        },
        () => rejected.current.add(next),
      );
      if (replaced) retries.current.set(next, replaced);
      imports.set(file, next);
      loading = next;
    }
    return loading;
  }, [imports, missing, live]);

  const stands = useCallback((read: Module, now: Module | undefined): boolean => {
    if (read === now) return true;
    if (!now || !rejected.current.has(read) || fulfilled.current.has(now)) return false;
    for (let was = retries.current.get(now); was; was = retries.current.get(was)) if (was === read) return true;
    return false;
  }, []);

  return { importOf, stands };
}
